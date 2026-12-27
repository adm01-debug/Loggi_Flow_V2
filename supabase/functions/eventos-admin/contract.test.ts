/**
 * Contrato v1 do `eventos-admin`: o schema recusa o MESMO conjunto que
 * `decidirChamada`/`decidirLeitura` ja recusavam, so que no envelope unico 422.
 *
 * O teste que importa e o diferencial: para cada corpo da tabela abaixo, se o
 * handler ACEITAVA hoje, o schema tem de aceitar tambem. E o que impede a
 * ligacao de apertar o contrato e quebrar a tela `/admin/barramento-eventos` —
 * os modos de falha possiveis eram teto inventado, `z.number()` seco onde o
 * handler coage com `Number()` e `.strict()` onde o handler ignora a chave.
 */
// Primeiro import de proposito: seta o ambiente antes do handler subir.
import "../_shared/harnessContrato/envDeTeste.ts";
import {
  assert,
  assertEquals,
} from "https://deno.land/std@0.224.0/assert/mod.ts";
import { v1 } from "./contract.ts";
import {
  decidirChamada,
  decidirLeitura,
  leituraAceita,
} from "../_shared/eventosAdmin.ts";
import { handler } from "./index.ts";
import { invoke } from "../_shared/harnessContrato/invoke.ts";
import {
  restaurarFetch,
  stubarFetch,
} from "../_shared/harnessContrato/stubFetch.ts";

const UUID_OK = "3f1c9b7e-2a4d-4c8e-9f10-5b6d7e8a9c01";

/** O que o handler faz hoje com o corpo, antes de qualquer schema. */
function aceitoPeloHandler(corpo: Record<string, unknown>): boolean {
  return leituraAceita(corpo.acao)
    ? decidirLeitura(corpo).ok
    : decidirChamada(corpo).ok;
}

/** Menor corpo valido de cada um dos onze ramos. */
const MENORES: Record<string, unknown>[] = [
  { acao: "fila" },
  { acao: "entregas" },
  { acao: "entradas" },
  { acao: "falhas" },
  { acao: "destinos" },
  { acao: "rotas" },
  { acao: "reenfileirar", evento_id: UUID_OK, destino: "erp" },
  {
    acao: "reenviar_janela",
    destino: "erp",
    de: "2026-12-01T00:00:00Z",
    ate: "2026-12-02T00:00:00Z",
  },
  { acao: "reprocessar_entrada", evento_id: UUID_OK },
  { acao: "reprocessar_inbox" },
  { acao: "testar_rota", destino: "erp" },
];

for (const corpo of MENORES) {
  Deno.test(
    `menor corpo valido de ${corpo.acao} nao e recusado pelo schema`,
    () => {
      const r = v1.safeParse(corpo);
      assert(
        r.success,
        `${JSON.stringify(corpo)} recusado: ${
          r.success ? "" : JSON.stringify(r.error.issues)
        }`,
      );
    },
  );
}

/**
 * Corpos que exercitam cada borda das duas funcoes de decisao. Nenhuma entrada
 * aqui declara expectativa: a expectativa E o handler.
 */
const CORPOS: Record<string, unknown>[] = [
  ...MENORES,
  // acao fora da lista / tipo trocado / com espaco (nunca foi aparada)
  {},
  { acao: "inventada" },
  { acao: 12345 },
  { acao: "" },
  { acao: null },
  { acao: " fila " },
  { acao: ["fila"] },
  // limite: a coercao `Number()` do handler
  { acao: "reprocessar_inbox", limite: 7 },
  { acao: "reprocessar_inbox", limite: "200" },
  { acao: "reprocessar_inbox", limite: [200] },
  { acao: "reprocessar_inbox", limite: " 5 " },
  { acao: "reprocessar_inbox", limite: true },
  { acao: "reprocessar_inbox", limite: "1e2" },
  { acao: "reprocessar_inbox", limite: 500 },
  { acao: "reprocessar_inbox", limite: 501 },
  { acao: "reprocessar_inbox", limite: 0 },
  { acao: "reprocessar_inbox", limite: 1.5 },
  { acao: "reprocessar_inbox", limite: null },
  { acao: "reprocessar_inbox", limite: "abc" },
  { acao: "reprocessar_inbox", limite: [] },
  { acao: "reprocessar_inbox", limite: {} },
  { acao: "reprocessar_inbox", limite: [1, 2] },
  { acao: "entradas", limite: "30" },
  { acao: "entradas", limite: 501 },
  { acao: "falhas", limite: 100 },
  { acao: "falhas", limite: -1 },
  { acao: "entregas", limite: "300" },
  // fila, destinos e rotas ignoram `limite` — nao pode passar a recusar
  { acao: "fila", limite: 99999 },
  { acao: "fila", limite: "lixo" },
  { acao: "destinos", limite: null },
  { acao: "rotas", limite: 99999 },
  // status do painel entregas
  { acao: "entregas", status: ["erro"] },
  { acao: "entregas", status: ["pendente", "morto"] },
  { acao: "entregas", status: ["entregue"] },
  { acao: "entregas", status: [] },
  { acao: "entregas", status: ["inventado"] },
  { acao: "entregas", status: "erro" },
  { acao: "entregas", status: null },
  { acao: "entregas", status: [1] },
  // evento_id
  { acao: "reprocessar_entrada", evento_id: UUID_OK.toUpperCase() },
  { acao: "reprocessar_entrada", evento_id: "nao-e-uuid" },
  { acao: "reprocessar_entrada", evento_id: "" },
  { acao: "reprocessar_entrada", evento_id: null },
  { acao: "reprocessar_entrada", evento_id: 12345 },
  { acao: "reprocessar_entrada" },
  // destino
  { acao: "reenfileirar", evento_id: UUID_OK, destino: "erp_2-x" },
  { acao: "reenfileirar", evento_id: UUID_OK, destino: "sistema.fila" },
  { acao: "reenfileirar", evento_id: UUID_OK, destino: "ERP" },
  { acao: "reenfileirar", evento_id: UUID_OK, destino: "e" },
  { acao: "reenfileirar", evento_id: UUID_OK, destino: " erp " },
  { acao: "reenfileirar", evento_id: UUID_OK, destino: "" },
  { acao: "reenfileirar", evento_id: UUID_OK, destino: null },
  { acao: "reenfileirar", evento_id: UUID_OK },
  { acao: "reenfileirar", destino: "erp" },
  // destino tambem e o unico campo de `testar_rota`
  { acao: "testar_rota" },
  { acao: "testar_rota", destino: "ERP" },
  { acao: "testar_rota", destino: 12345 },
  // janela
  {
    acao: "reenviar_janela",
    destino: "erp",
    de: "2026-12-01",
    ate: "2026-12-02",
  },
  { acao: "reenviar_janela", destino: "erp", de: "2026-12", ate: "2026-12-02" },
  {
    acao: "reenviar_janela",
    destino: "erp",
    de: "nao-e-data!",
    ate: "2026-12-02T00:00:00Z",
  },
  {
    acao: "reenviar_janela",
    destino: "erp",
    de: null,
    ate: "2026-12-02T00:00:00Z",
  },
  { acao: "reenviar_janela", destino: "erp", ate: "2026-12-02T00:00:00Z" },
  {
    acao: "reenviar_janela",
    destino: "erp",
    de: 20261201,
    ate: "2026-12-02T00:00:00Z",
  },
  // chave extra: o handler ignora, o schema tambem (`.passthrough()`)
  { acao: "fila", campo_que_nao_existe: "valor" },
  { acao: "destinos", extra: { qualquer: true } },
  { acao: "reprocessar_entrada", evento_id: UUID_OK, sobra: [1, 2, 3] },
];

Deno.test("schema nao recusa nenhum corpo que o handler aceitava", () => {
  const regressoes: string[] = [];
  for (const corpo of CORPOS) {
    if (!aceitoPeloHandler(corpo)) continue;
    const r = v1.safeParse(corpo);
    if (!r.success) {
      regressoes.push(
        `${JSON.stringify(corpo)} -> ${JSON.stringify(r.error.issues)}`,
      );
    }
  }
  assertEquals(
    regressoes,
    [],
    `o schema apertou o contrato:\n${regressoes.join("\n")}`,
  );
});

Deno.test(
  "schema cobre o que o handler recusava, sem perder nada pelo caminho",
  () => {
    // O inverso nao precisa ser exato (a ordem `de < ate` continua no handler),
    // mas serve de medida: fora `JANELA_INVERTIDA`, todo corpo recusado hoje ja e
    // recusado pelo schema.
    const soNoHandler: string[] = [];
    for (const corpo of CORPOS) {
      if (aceitoPeloHandler(corpo)) continue;
      if (v1.safeParse(corpo).success) soNoHandler.push(JSON.stringify(corpo));
    }
    assertEquals(soNoHandler, []);
  },
);

/** Janela invertida: segue sendo recusa do handler, nao do schema. */
Deno.test("janela invertida passa pelo schema e cai no handler", () => {
  const corpo = {
    acao: "reenviar_janela",
    destino: "erp",
    de: "2026-12-02T00:00:00Z",
    ate: "2026-12-01T00:00:00Z",
  };
  assert(v1.safeParse(corpo).success);
  const d = decidirChamada(corpo);
  assert(!d.ok && d.erro === "JANELA_INVERTIDA");
});

// ---------------------------------------------------------------------------
// Handler: o envelope que o cliente ve.

const CABECALHOS = {
  "content-type": "application/json",
  // `requireUser` compara o Bearer com `SUPABASE_SERVICE_ROLE_KEY` e devolve
  // `service_role`, que `requireRole` libera sem tocar a tabela de papeis
  // (`_shared/auth.ts:109`). Sem isto todo caso pararia em 401, antes do schema.
  Authorization: "Bearer service-de-teste",
};

async function chamar(corpo: unknown) {
  stubarFetch();
  try {
    return await invoke(handler, {
      body: JSON.stringify(corpo),
      headers: CABECALHOS,
    });
  } finally {
    restaurarFetch();
  }
}

Deno.test("corpo valido nao e recusado pelo schema no handler", async () => {
  const res = await chamar({
    acao: "reenfileirar",
    evento_id: UUID_OK,
    destino: "erp",
  });
  assert(res.status !== 422, `recusou o corpo minimo: ${res.texto}`);
});

Deno.test("evento_id invalido sai 422 com fields[].path", async () => {
  const res = await chamar({
    acao: "reenfileirar",
    evento_id: "nao-e-uuid",
    destino: "erp",
  });
  assertEquals(res.status, 422);
  const corpo = res.json as {
    code: string;
    fields: { path: string }[];
    version: string;
  };
  assertEquals(corpo.code, "VALIDATION_FAILED");
  assertEquals(
    corpo.fields.map((f) => f.path),
    ["evento_id"],
  );
  assertEquals(corpo.version, "v1");
});

Deno.test("acao desconhecida sai 422 apontando acao", async () => {
  const res = await chamar({ acao: "inventada" });
  assertEquals(res.status, 422);
  const corpo = res.json as { code: string; fields: { path: string }[] };
  assertEquals(corpo.code, "VALIDATION_FAILED");
  assertEquals(
    corpo.fields.map((f) => f.path),
    ["acao"],
  );
});

Deno.test("sem Authorization a recusa e 401, nao 422", async () => {
  stubarFetch();
  try {
    const res = await invoke(handler, {
      body: JSON.stringify({ acao: "reenfileirar", evento_id: "x" }),
      headers: { "content-type": "application/json" },
    });
    assertEquals(res.status, 401);
  } finally {
    restaurarFetch();
  }
});
