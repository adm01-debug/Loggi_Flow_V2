/**
 * Contrato das chamadas da Rodonaves contra o OpenAPI versionado (etapa 012).
 *
 * O gateway escreve na mao o path e as chaves de query; nada impedia mandar um
 * campo que a RTE nao conhece (foi o caso do `CepOrigem` na cotacao). Aqui o
 * codigo-fonte e comparado com o spec versionado — sem chamada real, roda no CI.
 *
 * Gateways sem spec versionado estao listados em `SEM_SPEC`: adicionar o JSON
 * em `docs/integracoes/rodonaves/` passa a validar automaticamente. `payments`
 * so responde `/api/healthcheck` (nao passa por apiGet/apiMutate) e `dne` nao
 * tem chamada no gateway, por isso ficam fora da lista.
 */
import { readFileSync, existsSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const EDGE = "supabase/functions/rodonaves-api/index.ts";
const PASTA_SPECS = "docs/integracoes/rodonaves";
const SPEC_TRACKING = "docs/rodonaves_tracking_openapi_v1.27.3.json";

/** Gateways cujo OpenAPI ainda nao esta versionado no repo. */
const SEM_SPEC = [
  "quotation",
  "pickup",
  "customer",
  "selfattendance",
  "unittocity",
] as const;

const GATEWAY_POR_CONSTANTE: Readonly<Record<string, string>> = {
  TRACKING_GATEWAY: "tracking",
  QUOTATION_GATEWAY: "quotation",
  PICKUP_GATEWAY: "pickup",
  CUSTOMER_GATEWAY: "customer",
  SELFATTENDANCE_GATEWAY: "selfattendance",
  UNITTOCITY_GATEWAY: "unittocity",
  PAYMENTS_GATEWAY: "payments",
  DNE_GATEWAY: "dne",
};

interface ParametroSpec {
  name: string;
  in: string;
  required?: boolean;
}

interface OperacaoSpec {
  parameters?: ParametroSpec[];
  requestBody?: {
    content?: Record<string, { schema?: { $ref?: string } }>;
  };
  responses?: Record<string, unknown>;
}

interface Spec {
  info?: { title?: string };
  paths: Record<string, Record<string, OperacaoSpec>>;
  components?: { schemas?: Record<string, { properties?: Record<string, unknown> }> };
}

interface Chamada {
  readonly gateway: string;
  readonly metodo: string;
  readonly path: string;
  readonly chaves: readonly string[];
  readonly corpo: readonly string[] | null;
}

/** Texto do objeto balanceado que comeca em `src[inicio] === "{"`. */
function objetoBalanceado(src: string, inicio: number): string | null {
  if (src[inicio] !== "{") return null;
  let profundidade = 0;
  for (let i = inicio; i < src.length; i += 1) {
    const c = src[i];
    if (c === "{") profundidade += 1;
    else if (c === "}") {
      profundidade -= 1;
      if (profundidade === 0) return src.slice(inicio, i + 1);
    }
  }
  return null;
}

function abriuGrupo(c: string): boolean {
  return c === "{" || c === "(" || c === "[";
}

function fechouGrupo(c: string): boolean {
  return c === "}" || c === ")" || c === "]";
}

function chaveDoTrecho(trecho: string): string | null {
  return /^\{?\s*(\w+)\s*:/.exec(trecho.trim())?.[1] ?? null;
}

/** Chaves de nivel 1 de um objeto literal JS (`{ A: 1, B: f() }`). */
function chavesNivel1(objeto: string): string[] {
  const chaves: string[] = [];
  let atual = "";
  let profundidade = 0;
  let aspas: string | null = null;

  const fecharTrecho = () => {
    const chave = chaveDoTrecho(atual);
    if (chave) chaves.push(chave);
    atual = "";
  };

  for (let i = 0; i < objeto.length; i += 1) {
    const c = objeto[i];
    if (aspas !== null) {
      atual += c;
      if (c === aspas && objeto[i - 1] !== "\\") aspas = null;
      continue;
    }
    if (c === '"' || c === "'" || c === "`") {
      aspas = c;
      atual += c;
      continue;
    }
    if (abriuGrupo(c)) profundidade += 1;
    else if (fechouGrupo(c)) profundidade -= 1;
    else if (c === "," && profundidade === 1) {
      fecharTrecho();
      continue;
    }
    atual += c;
  }
  fecharTrecho();
  return chaves;
}

/** Le um argumento literal de objeto a partir do indice (pula espacos/virgula). */
function argumentoObjeto(src: string, indice: number): readonly string[] | null {
  let i = indice;
  while (i < src.length && /[\s,]/.test(src[i])) i += 1;
  if (src[i] !== "{") return null;
  const objeto = objetoBalanceado(src, i);
  return objeto ? chavesNivel1(objeto) : null;
}

function extrairChamadas(src: string): Chamada[] {
  const chamadas: Chamada[] = [];

  const getRegex = /apiGet\(\s*([A-Z_]+_GATEWAY)\s*,\s*"([^"]+)"/g;
  for (let m = getRegex.exec(src); m; m = getRegex.exec(src)) {
    const fimDoPath = getRegex.lastIndex;
    const gateway = GATEWAY_POR_CONSTANTE[m[1]];
    chamadas.push({
      gateway,
      metodo: "GET",
      path: m[2],
      chaves: argumentoObjeto(src, fimDoPath) ?? [],
      corpo: null,
    });
  }

  const mutateRegex =
    /apiMutate\(\s*([A-Z_]+_GATEWAY)\s*,\s*"([A-Z]+)"\s*,\s*"([^"]+)"/g;
  for (let m = mutateRegex.exec(src); m; m = mutateRegex.exec(src)) {
    let i = mutateRegex.lastIndex;
    while (i < src.length && /\s/.test(src[i])) i += 1;
    if (src[i] !== ",") continue;
    i += 1;
    while (i < src.length && /\s/.test(src[i])) i += 1;
    const corpo =
      src[i] === "{" ? chavesNivel1(objetoBalanceado(src, i) ?? "{}") : null;
    chamadas.push({
      gateway: GATEWAY_POR_CONSTANTE[m[1]],
      metodo: m[2],
      path: m[3],
      chaves: [],
      corpo,
    });
  }

  return chamadas;
}

function carregarSpecs(): Map<string, Spec> {
  const specs = new Map<string, Spec>();
  const arquivos: string[] = [];
  if (existsSync(PASTA_SPECS)) {
    for (const nome of readdirSync(PASTA_SPECS)) {
      if (nome.endsWith(".json")) arquivos.push(join(PASTA_SPECS, nome));
    }
  }
  if (existsSync(SPEC_TRACKING)) arquivos.push(SPEC_TRACKING);

  for (const arquivo of arquivos) {
    const spec = JSON.parse(readFileSync(join(process.cwd(), arquivo), "utf8")) as Spec;
    const titulo = spec.info?.title ?? "";
    const gateway = titulo.split(".").pop()?.toLowerCase() ?? arquivo;
    specs.set(gateway, spec);
  }
  return specs;
}

function schemaDeCorpo(
  spec: Spec,
  operacao: OperacaoSpec,
): Record<string, unknown> | null {
  const ref = operacao.requestBody?.content?.["application/json"]?.schema?.$ref;
  if (!ref) return null;
  const nome = ref.split("/").pop() ?? "";
  return spec.components?.schemas?.[nome]?.properties ?? null;
}

const src = readFileSync(join(process.cwd(), EDGE), "utf8");
const chamadas = extrairChamadas(src);
const specs = carregarSpecs();

describe("extracao das chamadas", () => {
  it("encontra as chamadas do gateway", () => {
    expect(chamadas.length).toBeGreaterThan(30);
    expect(chamadas.some((c) => c.path === "/api/v1/tracking")).toBe(true);
  });

  it("le as chaves de query enviadas", () => {
    const tracking = chamadas.find((c) => c.path === "/api/v1/tracking");
    expect(tracking?.chaves).toEqual([
      "TaxIdRegistration",
      "InvoiceNumber",
      "InvoiceKey",
      "ProtocolNumber",
      "CTeNumber",
      "IsCustomerPortal",
    ]);
  });
});

describe("gateways versionados", () => {
  it("o spec de tracking foi carregado", () => {
    expect(specs.get("tracking")?.paths["/api/v1/tracking"]).toBeDefined();
  });

  it("lista os gateways sem spec em vez de passar em silencio", () => {
    const comSpec = [...specs.keys()].sort();
    const semSpec = chamadas
      .map((c) => c.gateway)
      .filter((g) => !specs.has(g))
      .filter((g, i, arr) => arr.indexOf(g) === i)
      .sort();
    expect(comSpec).toEqual(["tracking"]);
    expect(semSpec).toEqual([...SEM_SPEC].sort());
  });
});

describe("rotas chamadas existem no spec", () => {
  it("todo path e metodo usados estao declarados", () => {
    const erros: string[] = [];
    for (const chamada of chamadas) {
      const spec = specs.get(chamada.gateway);
      if (!spec) continue;
      const operacao = spec.paths[chamada.path]?.[chamada.metodo.toLowerCase()];
      if (!operacao) {
        erros.push(`${chamada.metodo} ${chamada.path} nao existe em ${chamada.gateway}`);
      }
    }
    expect(erros).toEqual([]);
  });

  it("toda rota usada declara resposta 200", () => {
    const erros: string[] = [];
    for (const chamada of chamadas) {
      const spec = specs.get(chamada.gateway);
      if (!spec) continue;
      const operacao = spec.paths[chamada.path]?.[chamada.metodo.toLowerCase()];
      if (operacao && !operacao.responses?.["200"]) {
        erros.push(`${chamada.metodo} ${chamada.path} sem resposta 200`);
      }
    }
    expect(erros).toEqual([]);
  });
});

describe("campos enviados existem no spec", () => {
  it("toda chave de query e um parametro declarado", () => {
    const erros: string[] = [];
    let validadas = 0;
    for (const chamada of chamadas) {
      const spec = specs.get(chamada.gateway);
      if (!spec || chamada.chaves.length === 0) continue;
      const operacao = spec.paths[chamada.path]?.[chamada.metodo.toLowerCase()];
      if (!operacao) continue;
      const declarados = new Set((operacao.parameters ?? []).map((p) => p.name));
      validadas += chamada.chaves.length;
      for (const chave of chamada.chaves) {
        if (!declarados.has(chave)) {
          erros.push(`${chamada.metodo} ${chamada.path}: campo "${chave}" fora do spec`);
        }
      }
    }
    expect(erros).toEqual([]);
    expect(validadas).toBeGreaterThan(20);
  });

  it("le as chaves de corpo de um literal", () => {
    const fixture = 'apiMutate(X_GATEWAY, "POST", "/x", { A: 1, B: { C: 2 }, D: f(1, 2) })';
    const extraidas = extrairChamadas(fixture);
    expect(extraidas).toHaveLength(1);
    expect(extraidas[0].corpo).toEqual(["A", "B", "D"]);
  });

  it("trava a regressao do CepOrigem na cotacao", () => {
    // A cotacao e POST; o campo hoje nao e enviado. Se voltar, o teste de corpo
    // abaixo quebra no gateway com spec — aqui garantimos o nome antigo fora.
    expect(src).not.toContain("CepOrigem:");
  });

  it("toda chave de corpo e uma propriedade do schema", () => {
    const erros: string[] = [];
    for (const chamada of chamadas) {
      const spec = specs.get(chamada.gateway);
      if (!spec || !chamada.corpo || chamada.corpo.length === 0) continue;
      const operacao = spec.paths[chamada.path]?.[chamada.metodo.toLowerCase()];
      if (!operacao) continue;
      const propriedades = schemaDeCorpo(spec, operacao);
      if (!propriedades) continue;
      for (const chave of chamada.corpo) {
        if (!(chave in propriedades)) {
          erros.push(
            `${chamada.metodo} ${chamada.path}: corpo "${chave}" fora do schema`,
          );
        }
      }
    }
    expect(erros).toEqual([]);
  });
});
