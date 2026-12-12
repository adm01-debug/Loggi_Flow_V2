import {
  assertEquals,
  assertExists,
} from "https://deno.land/std@0.224.0/assert/mod.ts";
import {
  cotarEmParalelo,
  escolherMelhor,
  mesclarFontes,
  motivosDeRestricao,
  normalizarPesos,
  pontuarOpcoes,
  type CandidatoDoFrete,
} from "./motorMulticanal.ts";

function candidato(
  over: Partial<CandidatoDoFrete> & { nome: string },
): CandidatoDoFrete {
  return {
    carrierId: over.nome,
    custo: 100,
    prazoDias: 5,
    fonte: "real",
    ...over,
  };
}

Deno.test("normalizarPesos divide pela soma", () => {
  const pesos = normalizarPesos({ custo: 1, prazo: 1, desempenho: 2 });
  assertEquals(pesos.custo, 0.25);
  assertEquals(pesos.prazo, 0.25);
  assertEquals(pesos.desempenho, 0.5);
});

Deno.test("normalizarPesos cai no padrao quando tudo e zero", () => {
  assertEquals(normalizarPesos({ custo: 0, prazo: 0, desempenho: 0 }), {
    custo: 0.5,
    prazo: 0.3,
    desempenho: 0.2,
  });
});

Deno.test("normalizarPesos ignora valor negativo", () => {
  const pesos = normalizarPesos({ custo: -1, prazo: 1, desempenho: 1 });
  assertEquals(pesos.custo, 0);
  assertEquals(pesos.prazo, 0.5);
});

Deno.test("restricao barra peso acima do limite", () => {
  const motivos = motivosDeRestricao(
    candidato({ nome: "A", restricoes: { pesoMaxKg: 30 } }),
    { pesoKg: 45 },
  );
  assertEquals(motivos, ["peso 45 kg acima do limite 30 kg"]);
});

Deno.test("restricao barra valor de NF acima do limite", () => {
  const motivos = motivosDeRestricao(
    candidato({ nome: "A", restricoes: { valorNfMax: 5000 } }),
    { pesoKg: 10, valorNf: 6200 },
  );
  assertEquals(motivos.length, 1);
  assertExists(motivos[0].match(/acima do limite/));
});

Deno.test("restricao barra PF quando a transportadora so atende PJ", () => {
  const motivos = motivosDeRestricao(
    candidato({ nome: "A", restricoes: { aceitaPF: false } }),
    { pesoKg: 5, tipoDestinatario: "PF" },
  );
  assertEquals(motivos, ["nao atende destinatario pessoa fisica"]);
});

Deno.test("restricao barra estado sem cobertura", () => {
  const motivos = motivosDeRestricao(
    candidato({ nome: "A", restricoes: { estadosAtendidos: ["SP", "go "] } }),
    { pesoKg: 5, estadoDestino: "rj" },
  );
  assertEquals(motivos, ["sem cobertura em rj"]);
});

Deno.test("restricao respeita prazo aceito pelo cliente", () => {
  const motivos = motivosDeRestricao(
    candidato({ nome: "A", prazoDias: 9 }),
    { pesoKg: 5, prazoMaxDias: 4 },
  );
  assertEquals(motivos.length, 1);
  assertExists(motivos[0].match(/aceito pelo cliente \(4\)/));
});

Deno.test("restricao barra carga fragil nao aceita", () => {
  const motivos = motivosDeRestricao(
    candidato({ nome: "A", restricoes: { aceitaFragil: false } }),
    { pesoKg: 5, fragil: true },
  );
  assertEquals(motivos, ["nao aceita carga fragil"]);
});

Deno.test("restricao vazia quando atende tudo", () => {
  const motivos = motivosDeRestricao(
    candidato({
      nome: "A",
      restricoes: { pesoMaxKg: 50, aceitaPF: true, estadosAtendidos: ["SP"] },
    }),
    { pesoKg: 10, tipoDestinatario: "PF", estadoDestino: "sp" },
  );
  assertEquals(motivos, []);
});

Deno.test("pontuarOpcoes coloca a mais barata em primeiro com custo dominante", () => {
  const resultado = pontuarOpcoes(
    [
      candidato({ nome: "cara", custo: 300, prazoDias: 2 }),
      candidato({ nome: "barata", custo: 100, prazoDias: 8 }),
    ],
    { pesoKg: 10 },
    { custo: 1, prazo: 0, desempenho: 0 },
  );
  assertEquals(resultado.opcoes[0].nome, "barata");
  assertEquals(resultado.opcoes[0].nota, 100);
  assertEquals(resultado.opcoes[1].nota, 0);
  assertExists(resultado.opcoes[0].explicacao.includes("menor custo"));
});

Deno.test("pontuarOpcoes explica a nota com os pesos usados", () => {
  const resultado = pontuarOpcoes([candidato({ nome: "A" })], { pesoKg: 1 });
  assertEquals(resultado.opcoes.length, 1);
  assertExists(
    resultado.opcoes[0].explicacao.find((linha) => linha.startsWith("nota =")),
  );
});

Deno.test("pontuarOpcoes separa quem viola restricao com motivo", () => {
  const resultado = pontuarOpcoes(
    [
      candidato({ nome: "ok" }),
      candidato({ nome: "pesada", restricoes: { pesoMaxKg: 2 } }),
    ],
    { pesoKg: 10 },
  );
  assertEquals(resultado.opcoes.map((o) => o.nome), ["ok"]);
  assertEquals(resultado.descartadas.length, 1);
  assertEquals(resultado.descartadas[0].nome, "pesada");
});

Deno.test("escolherMelhor devolve null sem opcao valida", () => {
  assertEquals(escolherMelhor({ opcoes: [], descartadas: [] }), null);
});

Deno.test("mesclarFontes usa real e nao duplica tabela do mesmo carrier", () => {
  const reais = [candidato({ nome: "A", custo: 90 })];
  const tabelas = [
    candidato({ nome: "A", custo: 120, fonte: "tabela" }),
    candidato({ nome: "B", custo: 130, fonte: "tabela" }),
  ];
  const misturado = mesclarFontes(reais, tabelas);
  assertEquals(misturado.length, 2);
  assertEquals(misturado[0].custo, 90);
});

Deno.test("mesclarFontes com falha so usa tabela de quem falhou", () => {
  const reais = [candidato({ nome: "A" })];
  const tabelas = [
    candidato({ nome: "A", fonte: "tabela" }),
    candidato({ nome: "B", fonte: "tabela" }),
    candidato({ nome: "C", fonte: "tabela" }),
  ];
  const misturado = mesclarFontes(reais, tabelas, [
    { carrierId: "B", motivo: "tempo_esgotado" },
  ]);
  assertEquals(misturado.map((c) => c.nome), ["A", "B"]);
});

Deno.test("cotarEmParalelo marca tempo_esgotado sem derrubar o resto", async () => {
  const saida = await cotarEmParalelo(
    ["rapida", "lenta"],
    async (pedido, sinal) => {
      if (pedido === "lenta") {
        await new Promise((ok, falha) => {
          const relogio = setTimeout(ok, 300);
          sinal.addEventListener("abort", () => {
            clearTimeout(relogio);
            falha(new Error("abortado"));
          });
        });
      }
      return `${pedido}-ok`;
    },
    { tempoLimiteMs: 40, concorrencia: 2 },
  );
  assertEquals(saida[0].resultado, "rapida-ok");
  assertEquals(saida[1].erro, "tempo_esgotado");
});

Deno.test("cotarEmParalelo preserva a ordem dos pedidos", async () => {
  const saida = await cotarEmParalelo(
    [1, 2, 3],
    async (pedido) => pedido * 10,
    { concorrencia: 3 },
  );
  assertEquals(
    saida.map((item) => item.resultado),
    [10, 20, 30],
  );
});