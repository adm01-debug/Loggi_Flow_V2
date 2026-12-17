// Ficha 09-10: o interruptor de gateway de frete da tela /configuracoes-frete.
// Testes sem rede: cliente PostgREST falso, so para provar a decisao e a resolucao
// do identificador da transportadora (uuid, codigo via entrega, nome).
import { assertEquals } from "https://deno.land/std@0.208.0/assert/mod.ts";
import {
  deveRecusarEvento,
  gatewayDesligado,
  lerMapeamentosWebhook,
  resolverTransportadoraIds,
} from "./index.ts";

const UUID_RODONAVES = "0ef05671-8f81-4987-8a02-dac84e36077e";

type Resposta = { data?: unknown; error?: unknown };

/** Cliente falso: devolve a resposta configurada por tabela e anota as tabelas consultadas. */
function clienteFalso(respostas: Record<string, Resposta>) {
  const tabelas: string[] = [];
  const construtor = (tabela: string) => {
    // deno-lint-ignore no-explicit-any
    const b: any = {
      select: () => b,
      eq: () => b,
      in: () => b,
      ilike: () => b,
      is: () => b,
      order: () => b,
      limit: () => b,
      // deno-lint-ignore no-explicit-any
      then: (resolve: any) =>
        resolve(respostas[tabela] ?? { data: [], error: null }),
    };
    return b;
  };
  return {
    tabelas,
    from: (tabela: string) => {
      tabelas.push(tabela);
      return construtor(tabela);
    },
  };
}

Deno.test("gatewayDesligado: sem mapeamento o evento continua aceito", () => {
  assertEquals(gatewayDesligado([]), false);
});

Deno.test(
  "gatewayDesligado: duas linhas desligadas recusam (era PGRST116 e passava)",
  () => {
    assertEquals(
      gatewayDesligado([{ is_active: false }, { is_active: false }]),
      true,
    );
  },
);

Deno.test("gatewayDesligado: uma linha ligada basta para aceitar", () => {
  assertEquals(
    gatewayDesligado([{ is_active: false }, { is_active: true }]),
    false,
  );
});

Deno.test(
  "gatewayDesligado: is_active null conta como ligado (default da coluna e true)",
  () => {
    assertEquals(gatewayDesligado([{ is_active: null }]), false);
  },
);

Deno.test(
  "resolverTransportadoraIds: uuid resolve sem consultar o banco",
  async () => {
    const client = clienteFalso({});
    assertEquals(
      await resolverTransportadoraIds(client, UUID_RODONAVES, null, null),
      [UUID_RODONAVES],
    );
    assertEquals(client.tabelas, []);
  },
);

Deno.test(
  "resolverTransportadoraIds: codigo 'RTE' resolve pela entrega do evento",
  async () => {
    const client = clienteFalso({
      entregas: { data: [{ transportadora_id: UUID_RODONAVES }], error: null },
    });
    assertEquals(
      await resolverTransportadoraIds(client, "RTE", "RTE123456789BR", null),
      [UUID_RODONAVES],
    );
    assertEquals(client.tabelas, ["entregas"]);
  },
);

Deno.test(
  "resolverTransportadoraIds: codigo igual ao nome fantasia resolve pela transportadora",
  async () => {
    const client = clienteFalso({
      transportadoras: { data: [{ id: UUID_RODONAVES }], error: null },
    });
    assertEquals(
      await resolverTransportadoraIds(client, "rodonaves", null, null),
      [UUID_RODONAVES],
    );
    assertEquals(client.tabelas, ["transportadoras"]);
  },
);

Deno.test(
  "resolverTransportadoraIds: codigo desconhecido nao resolve nada",
  async () => {
    const client = clienteFalso({});
    assertEquals(
      await resolverTransportadoraIds(client, "XYZ", "SEM-ENTREGA", null),
      [],
    );
  },
);

Deno.test(
  "resolverTransportadoraIds: erro de consulta sobe (nao processa sem saber)",
  async () => {
    const client = clienteFalso({
      entregas: { data: null, error: { message: "boom" } },
    });
    let subiu = false;
    try {
      await resolverTransportadoraIds(client, "RTE", "RTE1", null);
    } catch (_e) {
      subiu = true;
    }
    assertEquals(subiu, true);
  },
);

// --- O interruptor no trafego real: a transportadora manda CODIGO, nao uuid ---------------
// `public.transportadoras` nao tem coluna de codigo e `entregas` esta vazia (medido no banco
// oficial em 2026-12-02), por isso o codigo foi para `mapping_config.codigo_externo`, no
// proprio gateway. Antes a leitura do mapeamento estava dentro de
// `if (idsTransportadora.length > 0)`: com "RTE" nada resolvia e o interruptor era pulado.

const MAPEAMENTOS = "freight_integration_mappings";

Deno.test(
  "lerMapeamentosWebhook: codigo 'RTE' le o gateway pelo codigo, sem uuid resolvido",
  async () => {
    const client = clienteFalso({
      [MAPEAMENTOS]: { data: [{ is_active: false }], error: null },
    });
    assertEquals(await lerMapeamentosWebhook(client, "RTE", []), [
      { is_active: false },
    ]);
    assertEquals(client.tabelas, [MAPEAMENTOS]);
  },
);

Deno.test(
  "lerMapeamentosWebhook: uuid nao gera consulta por codigo (so pela coluna)",
  async () => {
    const client = clienteFalso({
      [MAPEAMENTOS]: { data: [{ is_active: true }], error: null },
    });
    await lerMapeamentosWebhook(client, UUID_RODONAVES, [UUID_RODONAVES]);
    assertEquals(client.tabelas, [MAPEAMENTOS]);
  },
);

Deno.test(
  "lerMapeamentosWebhook: codigo com curinga do ilike nao vai para a consulta",
  async () => {
    const client = clienteFalso({});
    assertEquals(await lerMapeamentosWebhook(client, "R%E", []), []);
    assertEquals(await lerMapeamentosWebhook(client, "RT_", []), []);
    assertEquals(client.tabelas, []);
  },
);

Deno.test(
  "lerMapeamentosWebhook: erro de consulta sobe (nao decide sem saber)",
  async () => {
    const client = clienteFalso({
      [MAPEAMENTOS]: { data: null, error: { message: "boom" } },
    });
    let subiu = false;
    try {
      await lerMapeamentosWebhook(client, "RTE", []);
    } catch (_e) {
      subiu = true;
    }
    assertEquals(subiu, true);
  },
);

Deno.test(
  "deveRecusarEvento: gateway desligado para 'RTE' recusa mesmo sem uuid resolvido",
  async () => {
    // Cenario medido do defeito: entregas vazia, nome_fantasia != codigo, gateway desligado.
    const client = clienteFalso({
      entregas: { data: [], error: null },
      transportadoras: { data: [], error: null },
      [MAPEAMENTOS]: { data: [{ is_active: false }], error: null },
    });
    assertEquals(
      await deveRecusarEvento(client, "RTE", "RTE123456789BR", null),
      { recusar: true, alvo: "codigo=RTE" },
    );
  },
);

Deno.test("deveRecusarEvento: gateway ligado para 'RTE' aceita", async () => {
  const client = clienteFalso({
    entregas: { data: [], error: null },
    transportadoras: { data: [], error: null },
    [MAPEAMENTOS]: { data: [{ is_active: true }], error: null },
  });
  assertEquals(await deveRecusarEvento(client, "RTE", "RTE123456789BR", null), {
    recusar: false,
    alvo: "codigo=RTE",
  });
});

Deno.test(
  "deveRecusarEvento: sem gateway cadastrado o evento segue aceito como antes",
  async () => {
    const client = clienteFalso({});
    assertEquals(await deveRecusarEvento(client, "RTE", null, null), {
      recusar: false,
      alvo: "codigo=RTE",
    });
  },
);

Deno.test(
  "deveRecusarEvento: uuid com gateway desligado recusa e aponta a transportadora",
  async () => {
    const client = clienteFalso({
      [MAPEAMENTOS]: { data: [{ is_active: false }], error: null },
    });
    assertEquals(await deveRecusarEvento(client, UUID_RODONAVES, null, null), {
      recusar: true,
      alvo: `transportadora=${UUID_RODONAVES}`,
    });
  },
);
