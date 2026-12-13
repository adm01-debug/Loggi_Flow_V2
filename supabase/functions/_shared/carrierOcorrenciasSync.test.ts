import { assert, assertEquals } from "jsr:@std/assert";
import { planejarOcorrencias } from "./carrierOcorrenciasSync.ts";
import { MARCA_FECHAMENTO } from "./ocorrenciasAutomaticas.ts";

const AGORA = new Date("2026-12-13T15:00:00Z");

function base(over: Partial<Parameters<typeof planejarOcorrencias>[0]> = {}) {
  return {
    entregaId: "entrega-1",
    clienteId: "cliente-1",
    fase: null as Parameters<typeof planejarOcorrencias>[0]["fase"],
    faseAnterior: null as Parameters<typeof planejarOcorrencias>[0]["faseAnterior"],
    descricaoDoEvento: null as string | null,
    transportadora: "Braspress",
    valorNf: 100,
    abertas: [],
    agora: AGORA,
    ...over,
  };
}

Deno.test("093: excecao sem ocorrencia aberta abre uma", () => {
  const plano = planejarOcorrencias(
    base({ fase: "ocorrencia", descricaoDoEvento: "Destinatário ausente" }),
  );
  assertEquals(plano.abrir?.tipo_ocorrencia, "ausente");
  assertEquals(plano.abrir?.entrega_id, "entrega-1");
  assertEquals(plano.fechar.length, 0);
  assert(plano.motivo.includes("ausente"));
});

Deno.test("093: a mesma ocorrencia nao abre duas vezes", () => {
  const plano = planejarOcorrencias(
    base({
      fase: "ocorrencia",
      descricaoDoEvento: "Destinatário ausente",
      abertas: [{ id: "o1", tipo_ocorrencia: "ausente", acao_tomada: null }],
    }),
  );
  assertEquals(plano.abrir, null);
  assertEquals(plano.reversa, null);
  assertEquals(plano.fechar.length, 0);
  assert(plano.motivo.includes("Ja existe"));
});

Deno.test("093: tipo diferente abre ocorrencia nova", () => {
  const plano = planejarOcorrencias(
    base({
      fase: "ocorrencia",
      descricaoDoEvento: "Embalagem avariada",
      abertas: [{ id: "o1", tipo_ocorrencia: "ausente", acao_tomada: null }],
    }),
  );
  assertEquals(plano.abrir?.tipo_ocorrencia, "avaria");
});

Deno.test("094: frete que volta a andar fecha as abertas preservando o texto", () => {
  const plano = planejarOcorrencias(
    base({
      fase: "em_rota",
      faseAnterior: "ocorrencia",
      abertas: [
        { id: "o1", tipo_ocorrencia: "ausente", acao_tomada: "Operador ligou" },
        { id: "o2", tipo_ocorrencia: "outros", acao_tomada: null },
      ],
    }),
  );
  assertEquals(plano.abrir, null);
  assertEquals(plano.fechar.length, 2);
  assertEquals(plano.fechar[0].id, "o1");
  assert(plano.fechar[0].acao_tomada.startsWith(MARCA_FECHAMENTO));
  assert(plano.fechar[0].acao_tomada.includes("Antes: Operador ligou"));
  assertEquals(plano.fechar[1].acao_tomada.startsWith(MARCA_FECHAMENTO), true);
  assert(!plano.fechar[1].acao_tomada.includes("Antes:"));
});

Deno.test("094: nada aberto e frete normal nao fecha nada", () => {
  const plano = planejarOcorrencias(base({ fase: "distribuicao" }));
  assertEquals(plano.fechar.length, 0);
  assertEquals(plano.abrir, null);
  assert(plano.motivo.includes("nenhuma ocorrencia aberta"));
});

Deno.test("094: fase de excecao nao fecha ocorrencia aberta", () => {
  const plano = planejarOcorrencias(
    base({
      fase: "extraviado",
      descricaoDoEvento: null,
      abertas: [{ id: "o1", tipo_ocorrencia: "ausente", acao_tomada: null }],
    }),
  );
  assertEquals(plano.fechar.length, 0);
  assertEquals(plano.abrir?.tipo_ocorrencia, "extravio");
});

Deno.test("102: recusa abre logistica reversa na mesma decisao", () => {
  const plano = planejarOcorrencias(
    base({ fase: "ocorrencia", descricaoDoEvento: "Cliente recusou a carga" }),
  );
  assertEquals(plano.abrir?.tipo_ocorrencia, "recusa");
  assertEquals(plano.reversa?.motivo, "recusa");
  assertEquals(plano.reversa?.prioridade, "alta");
  assertEquals(plano.reversa?.cliente_id, "cliente-1");
});

Deno.test("102: ausente nao abre reversa", () => {
  const plano = planejarOcorrencias(
    base({ fase: "ocorrencia", descricaoDoEvento: "Destinatário ausente" }),
  );
  assertEquals(plano.reversa, null);
});

Deno.test("093: envio sem fase nao decide nada", () => {
  const plano = planejarOcorrencias(base({ fase: null }));
  assertEquals(plano.abrir, null);
  assertEquals(plano.fechar.length, 0);
  assert(plano.motivo.includes("sem fase"));
});
