/**
 * Contrato de entrada por funcao: payload invalido e recusado com 422 no
 * envelope unico, e payload valido NAO e recusado.
 *
 * Este e o teste que faltava. O repo ja tinha o gerador de casos negativos
 * (`negativeCases.ts`) e a assercao do envelope (`expectContractError.ts`), mas
 * nenhum deles chegava a um handler: os casos negativos eram exercitados contra
 * um payload ficticio (`{ nome: "Fulano", idade: 30 }`) dentro do proprio
 * `negativeCases.test.ts`, que testa o GERADOR. Resultado: "schema Zod em todas
 * as funcoes" estava escrito no plano e nenhum `index.ts` importava o seu
 * `contract.ts`.
 *
 * Aqui cada entrada de `CONTRATOS_DE_ENTRADA` passa pelas guardas reais da
 * funcao (assinatura HMAC calculada por caso, porque o corpo muda) e so entao
 * chega na validacao. O que se mede e a recusa: status 422, `code`
 * `VALIDATION_FAILED` e `fields[].path` apontando o campo do caso.
 */
// Primeiro import de proposito: seta o ambiente antes dos handlers subirem.
import "./envDeTeste.ts";
import { assert } from "https://deno.land/std@0.224.0/assert/mod.ts";
import { assinarCorpo } from "./assinatura.ts";
import {
  CONTRATOS_DE_ENTRADA,
  SEM_CORPO,
  SEM_SCHEMA_LIGADO,
  ZOD_COM_ENVELOPE_PROPRIO,
  type ContratoDeEntrada,
} from "./contratoDeEntrada.ts";
import {
  expectContractError,
  lerErroDeContrato,
} from "./expectContractError.ts";
import { invoke, type Resposta } from "./invoke.ts";
import { gerarCasosNegativos } from "./negativeCases.ts";

/**
 * Monta a chamada com assinatura valida para ESTE corpo.
 *
 * O `fetch` e trocado so durante a chamada e devolvido no `finally`: o handler
 * grava log de contrato e falha de entrada no Supabase, e sem o corte cada caso
 * negativo esperava o timeout da rede (medido: 2m30s para 9 casos). Trocar o
 * global de forma permanente vazaria para os outros arquivos de teste, que
 * rodam no mesmo processo.
 */
async function chamar(
  contrato: ContratoDeEntrada,
  corpo: Record<string, unknown>,
): Promise<Resposta> {
  for (const [nome, valor] of Object.entries(contrato.env ?? {})) {
    Deno.env.set(nome, valor);
  }
  const texto = JSON.stringify(corpo);
  const headers: Record<string, string> = {
    "content-type": "application/json",
    ...(contrato.cabecalhos ?? {}),
  };
  if (contrato.cabecalhoAssinatura && contrato.segredoEnvVar) {
    const segredo = Deno.env.get(contrato.segredoEnvVar) ?? "";
    headers[contrato.cabecalhoAssinatura] = await assinarCorpo(texto, segredo);
  }

  const fetchOriginal = globalThis.fetch;
  // Resposta 400 pronta, nao `Promise.reject`: o postgrest-js do supabase-js
  // retenta erro de transporte 8 vezes com backoff (1s, 2s, 4s...), e cada caso
  // negativo levava 14s so esperando o retry do log de contrato — medido com
  // `fetch` instrumentado. Um 4xx ele nao retenta, entao a chamada volta na
  // hora e o teste mede o contrato, nao a rede.
  globalThis.fetch = () =>
    Promise.resolve(
      new Response('{"message":"rede desligada no teste de contrato"}', {
        status: 400,
        headers: { "content-type": "application/json" },
      }),
    );
  try {
    return await invoke(contrato.handler, { body: texto, headers });
  } finally {
    globalThis.fetch = fetchOriginal;
  }
}

for (const contrato of CONTRATOS_DE_ENTRADA) {
  Deno.test(
    `${contrato.nome}: payload valido nao e recusado pelo schema`,
    async () => {
      const res = await chamar(contrato, contrato.payloadValido);
      if (res.status !== 422) return; // seguiu adiante: o schema aceitou
      const erro = lerErroDeContrato(res);
      assert(
        erro.code !== "VALIDATION_FAILED",
        `${contrato.nome} recusou o proprio payload minimo: ${JSON.stringify(erro.fields)}`,
      );
    },
  );

  const casos = gerarCasosNegativos(contrato.payloadValido, contrato.campos);
  for (const caso of casos) {
    if (caso.titulo === "campo desconhecido" && !contrato.recusaCampoExtra) {
      continue; // schema `passthrough` por decisao do contrato do parceiro
    }
    Deno.test(
      `${contrato.nome}: ${caso.titulo} vira 422 com o campo no envelope`,
      async () => {
        const res = await chamar(
          contrato,
          caso.aplicar(contrato.payloadValido),
        );
        expectContractError(res, {
          code: "VALIDATION_FAILED",
          fields: caso.path ? [caso.path] : undefined,
          exigeFields: true,
        });
      },
    );
  }

  // Discriminador: ausente, tipo trocado e vazio tambem precisam virar 422, so
  // que o envelope cita `pathNoErro` (o campo que o schema usa para dizer "nao
  // reconheco este corpo"), nao o nome do campo que faltou.
  if (contrato.discriminador) {
    const { nome, pathNoErro } = contrato.discriminador;
    const pedidas = contrato.discriminador.variacoes ?? [
      "ausente",
      "tipo",
      "vazio",
      "null",
    ];
    const variacoes: {
      id: string;
      titulo: string;
      valor: unknown;
      remover?: boolean;
    }[] = [
      {
        id: "ausente",
        titulo: `${nome} ausente`,
        valor: undefined,
        remover: true,
      },
      { id: "tipo", titulo: `${nome} com tipo trocado`, valor: 12345 },
      { id: "vazio", titulo: `${nome} como texto vazio`, valor: "" },
      { id: "null", titulo: `${nome} como null`, valor: null },
    ];
    for (const variacao of variacoes.filter((v) =>
      pedidas.includes(v.id as never),
    )) {
      Deno.test(
        `${contrato.nome}: ${variacao.titulo} vira 422 com o campo no envelope`,
        async () => {
          const corpo = { ...contrato.payloadValido };
          if (variacao.remover) delete corpo[nome];
          else corpo[nome] = variacao.valor;
          const res = await chamar(contrato, corpo);
          expectContractError(res, {
            code: "VALIDATION_FAILED",
            fields: [pathNoErro],
            exigeFields: true,
          });
        },
      );
    }
  }
}

/**
 * Gate de cobertura: toda funcao que existe em disco esta classificada em
 * exatamente uma lista. Funcao nova nao entra em producao sem alguem dizer, por
 * escrito, se ela valida o corpo com schema ligado ao handler ou nao.
 */
Deno.test(
  "toda edge function esta classificada quanto ao contrato de entrada",
  () => {
    const emDisco: string[] = [];
    for (const entrada of Deno.readDirSync(
      new URL("../../", import.meta.url),
    )) {
      if (!entrada.isDirectory || entrada.name.startsWith("_")) continue;
      try {
        Deno.statSync(
          new URL(`../../${entrada.name}/index.ts`, import.meta.url),
        );
        emDisco.push(entrada.name);
      } catch {
        // pasta auxiliar sem index.ts nao e funcao
      }
    }

    const ligadas = CONTRATOS_DE_ENTRADA.map((c) => c.nome);
    const todas = [
      ...ligadas,
      ...SEM_SCHEMA_LIGADO,
      ...SEM_CORPO,
      ...ZOD_COM_ENVELOPE_PROPRIO,
    ];

    const semClassificacao = emDisco.filter((n) => !todas.includes(n)).sort();
    assert(
      semClassificacao.length === 0,
      `funcao sem classificacao em contratoDeEntrada.ts: ${semClassificacao.join(", ")}`,
    );

    const fantasmas = todas.filter((n) => !emDisco.includes(n)).sort();
    assert(
      fantasmas.length === 0,
      `classificacao cita funcao que nao existe: ${fantasmas.join(", ")}`,
    );

    const repetidas = todas.filter((n, i) => todas.indexOf(n) !== i).sort();
    assert(
      repetidas.length === 0,
      `funcao em mais de uma lista: ${repetidas.join(", ")}`,
    );
  },
);
