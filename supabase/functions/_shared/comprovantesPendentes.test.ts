import {
  assertEquals,
} from "https://deno.land/std@0.224.0/assert/mod.ts";
import {
  classificarSemComprovante,
  descricaoDaPendencia,
  diasDesdeAData,
  JANELA_TENTATIVA_DIAS,
  nomeDoCliente,
  situacaoDoComprovante,
} from "./comprovantesPendentes.ts";

const HOJE = new Date("2026-12-12T12:00:00Z");

function entregaEm(dias: number, extra: Record<string, unknown> = {}) {
  const data = new Date(HOJE.getTime() - dias * 86_400_000).toISOString();
  return {
    id: `e${dias}`,
    numero_entrega: `NE${dias}`,
    nf_remessa: `NF${dias}`,
    data_entrega_efetiva: data,
    ...extra,
  };
}

Deno.test("diasDesdeAData: conta dias inteiros e protege data invalida", () => {
  assertEquals(diasDesdeAData(entregaEm(3).data_entrega_efetiva, HOJE), 3);
  assertEquals(diasDesdeAData(null, HOJE), null);
  assertEquals(diasDesdeAData("nao e data", HOJE), null);
});

Deno.test("situacaoDoComprovante: dentro da janela tenta, depois vira pendencia", () => {
  assertEquals(situacaoDoComprovante(entregaEm(0).data_entrega_efetiva, HOJE), "tentar");
  assertEquals(
    situacaoDoComprovante(entregaEm(JANELA_TENTATIVA_DIAS).data_entrega_efetiva, HOJE),
    "tentar",
  );
  assertEquals(
    situacaoDoComprovante(entregaEm(JANELA_TENTATIVA_DIAS + 1).data_entrega_efetiva, HOJE),
    "pendente",
  );
});

Deno.test("situacaoDoComprovante: data ausente nao vira pendencia", () => {
  assertEquals(situacaoDoComprovante(null, HOJE), "tentar");
});

Deno.test("classificarSemComprovante separa fila e pendencia", () => {
  const lista = [entregaEm(1), entregaEm(9), entregaEm(2), entregaEm(30)];
  const { tentar, pendentes } = classificarSemComprovante(lista, HOJE);
  assertEquals(tentar.length, 2);
  assertEquals(pendentes.length, 2);
  assertEquals(pendentes[0].id, "e9");
});

Deno.test("nomeDoCliente aceita objeto e lista do join", () => {
  assertEquals(nomeDoCliente(entregaEm(1, { clientes: { razao_social: "ACME" } })), "ACME");
  assertEquals(nomeDoCliente(entregaEm(1, { clientes: [{ razao_social: "ACME" }] })), "ACME");
  assertEquals(nomeDoCliente(entregaEm(1, { clientes: null })), null);
});

Deno.test("descricaoDaPendencia diz quantos dias o envio esta sem prova", () => {
  assertEquals(
    descricaoDaPendencia(entregaEm(12), HOJE),
    "NF12: entregue ha 12 dias sem comprovante",
  );
  assertEquals(
    descricaoDaPendencia(
      { id: "x", numero_entrega: "NE1", nf_remessa: null, data_entrega_efetiva: null },
      HOJE,
    ),
    "NE1: sem data de entrega registrada",
  );
});
