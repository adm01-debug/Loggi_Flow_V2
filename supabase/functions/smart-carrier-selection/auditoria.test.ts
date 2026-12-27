/**
 * Auditoria da decisao de frete: o que a funcao grava em `freight_decisions`
 * precisa caber nas colunas que a tabela tem. Uma coluna a mais faz o PostgREST
 * recusar a linha inteira, e a tela de auditoria fica vazia.
 */
import "../_shared/harnessContrato/envDeTeste.ts";
import {
  assert,
  assertEquals,
} from "https://deno.land/std@0.224.0/assert/mod.ts";
import { handler } from "./index.ts";
import { invoke } from "../_shared/harnessContrato/invoke.ts";

// Colunas de public.freight_decisions (snapshot do banco na branch `contexto`).
const COLUNAS = [
  "id",
  "user_id",
  "request_params",
  "selected_carrier_id",
  "selected_carrier_name",
  "recommendations",
  "rule_applied",
  "status",
  "error_message",
  "created_at",
];

const tabela = (id: string, nome: string, precoPorKg: number) => ({
  id: `tabela-${id}`,
  transportadora_id: id,
  peso_min_kg: 0,
  peso_max_kg: 100,
  preco_por_kg: precoPorKg,
  taxa_fixa: 0,
  prazo_dias: 3,
  transportadora: { id, nome_fantasia: nome, homologada: true },
});

const json = (corpo: unknown, status = 200) =>
  new Response(JSON.stringify(corpo), {
    status,
    headers: { "content-type": "application/json" },
  });

/** Roda o handler com um PostgREST de mentira que confere as colunas. */
async function selecionar(opcoes: { recusarGravacao?: boolean } = {}) {
  const gravadas: Array<Record<string, unknown>> = [];
  const saida: string[] = [];
  const fetchOriginal = globalThis.fetch;
  const consoleOriginal = {
    log: console.log,
    warn: console.warn,
    error: console.error,
  };
  const anotar = (...args: unknown[]) => void saida.push(args.join(" "));
  console.log = console.warn = console.error = anotar;
  globalThis.fetch = async (input, init) => {
    const req = new Request(input, init);
    const caminho = new URL(req.url).pathname;
    if (caminho === "/rest/v1/tabelas_frete") {
      return json([tabela("t1", "Alfa", 2), tabela("t2", "Beta", 3)]);
    }
    if (caminho === "/rest/v1/freight_decisions") {
      const linha = (await req.json()) as Record<string, unknown>;
      const estranha = Object.keys(linha).find((c) => !COLUNAS.includes(c));
      if (estranha || opcoes.recusarGravacao) {
        const message = estranha
          ? `Could not find the '${estranha}' column of 'freight_decisions'`
          : "gravacao recusada no teste";
        return json({ code: "PGRST204", message }, 400);
      }
      gravadas.push(linha);
      return new Response(null, { status: 201 });
    }
    if (caminho === "/auth/v1/user") return json({ message: "sem sub" }, 401);
    return json([]);
  };
  try {
    const resposta = await invoke(handler, {
      body: {
        estado_destino: "SP",
        peso_kg: 10,
        regras: { transportadoras_proibidas: ["Beta"] },
      },
      headers: { authorization: "Bearer service-de-teste" },
    });
    return { resposta, gravadas, saida: saida.join("\n") };
  } finally {
    globalThis.fetch = fetchOriginal;
    Object.assign(console, consoleOriginal);
  }
}

Deno.test(
  "smart-carrier-selection: a decisao e gravada com as descartadas",
  async () => {
    const { resposta, gravadas } = await selecionar();
    assertEquals(resposta.status, 200);
    assertEquals(gravadas.length, 1);
    assertEquals(gravadas[0].selected_carrier_name, "Alfa");
    const regra = gravadas[0].rule_applied as {
      price_weight: number;
      descartadas: Array<{ nome: string; motivo: string }>;
    };
    assertEquals(regra.price_weight, 0.5);
    assertEquals(
      regra.descartadas.map((d) => d.nome),
      ["Beta"],
    );
    assert(regra.descartadas[0].motivo.includes("proibida"));
  },
);

Deno.test(
  "smart-carrier-selection: falha ao gravar a decisao vai para o log",
  async () => {
    const { resposta, saida } = await selecionar({ recusarGravacao: true });
    assertEquals(resposta.status, 200);
    assert(saida.includes("gravacao recusada no teste"), saida);
  },
);
