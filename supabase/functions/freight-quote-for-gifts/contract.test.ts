/**
 * Contrato de entrada do `freight-quote-for-gifts` ligado ao handler.
 *
 * Duas provas: (a) o que `validarPedido` ACEITAVA continua passando pelo schema
 * — medidas fracionarias, 500 volumes, `ready_date` ausente, chave extra; (b) o
 * que ele recusava agora sai 422 `VALIDATION_FAILED` com o campo em
 * `fields[].path`, passando pelas guardas reais (chave de servico e limite de
 * taxa vem antes).
 */
import {
  assert,
  assertEquals,
} from "https://deno.land/std@0.224.0/assert/mod.ts";
import { invoke } from "../_shared/harnessContrato/invoke.ts";
import {
  restaurarFetch,
  stubarFetch,
} from "../_shared/harnessContrato/stubFetch.ts";
import { MAX_VOLUMES } from "./contrato.ts";
import { v1 } from "./contract.ts";
import { handler } from "./index.ts";

const CHAVE = "chave-de-contrato-freight-quote";

const VOLUME = { height_cm: 10, width_cm: 10, length_cm: 10, weight_g: 500 };

/** Menor corpo que o handler aceita hoje: `ready_date` e opcional. */
const MINIMO = {
  origin_cep: "03377-000",
  destination_cep: "01000-000",
  declared_value_brl: 100,
  volumes: [VOLUME],
};

async function chamar(corpo: unknown) {
  Deno.env.set("GIFTS_FREIGHT_SERVICE_KEY", CHAVE);
  Deno.env.set("SUPABASE_URL", "https://teste.supabase.co");
  Deno.env.set("SUPABASE_SERVICE_ROLE_KEY", "service-de-teste");
  stubarFetch();
  try {
    return await invoke(handler, {
      body: corpo,
      headers: { "content-type": "application/json", "x-service-key": CHAVE },
    });
  } finally {
    restaurarFetch();
  }
}

Deno.test("o menor corpo valido nao e recusado pelo schema", async () => {
  const res = await chamar(MINIMO);
  // 502 `carrier_error`: o stub devolve lista vazia e nenhuma opcao tem preco.
  // O que importa e que NAO parou em 422 — o schema deixou passar.
  assert(res.status !== 422, `${res.status}: ${res.texto.slice(0, 200)}`);
  assertEquals(res.status, 502);
});

Deno.test("o que o handler ja aceitava continua aceito", () => {
  for (const [nome, corpo] of [
    [
      "medida fracionaria",
      { ...MINIMO, volumes: [{ ...VOLUME, height_cm: 36.5 }] },
    ],
    ["ready_date valida", { ...MINIMO, ready_date: "2026-12-03" }],
    ["chave extra no corpo", { ...MINIMO, campo_que_nao_existe: "valor" }],
    [
      "chave extra no volume",
      { ...MINIMO, volumes: [{ ...VOLUME, obs: "frágil" }] },
    ],
    [
      "volumes no teto",
      { ...MINIMO, volumes: Array(MAX_VOLUMES).fill(VOLUME) },
    ],
  ] as const) {
    assertEquals(v1.safeParse(corpo).success, true, nome);
  }
});

Deno.test("CEP com espaço em volta segue recusado, como no handler", () => {
  // `contrato.ts:132` testa o CEP CRU: aparar aqui ACEITARIA o que a producao
  // nega hoje. O schema nao apara.
  assertEquals(
    v1.safeParse({ ...MINIMO, origin_cep: " 03377-000" }).success,
    false,
  );
});

Deno.test(
  "corpo invalido vira 422 com o campo certo em fields[].path",
  async () => {
    const casos: [string, unknown, string][] = [
      [
        "origin_cep ausente",
        { ...MINIMO, origin_cep: undefined },
        "origin_cep",
      ],
      [
        "CEP sem hífen",
        { ...MINIMO, destination_cep: "01000000" },
        "destination_cep",
      ],
      [
        "valor zero",
        { ...MINIMO, declared_value_brl: 0 },
        "declared_value_brl",
      ],
      [
        "valor como texto",
        { ...MINIMO, declared_value_brl: "100" },
        "declared_value_brl",
      ],
      ["volumes vazio", { ...MINIMO, volumes: [] }, "volumes"],
      [
        "acima do teto de volumes",
        { ...MINIMO, volumes: Array(MAX_VOLUMES + 1).fill(VOLUME) },
        "volumes",
      ],
      [
        "peso fracionário",
        { ...MINIMO, volumes: [{ ...VOLUME, weight_g: 4800.5 }] },
        "volumes.0.weight_g",
      ],
      [
        "medida negativa",
        { ...MINIMO, volumes: [{ ...VOLUME, height_cm: -1 }] },
        "volumes.0.height_cm",
      ],
      ["volume nulo", { ...MINIMO, volumes: [null] }, "volumes.0"],
      [
        "data que não existe",
        { ...MINIMO, ready_date: "2026-02-30" },
        "ready_date",
      ],
      ["ready_date nulo", { ...MINIMO, ready_date: null }, "ready_date"],
      ["corpo que não é objeto", [MINIMO], "(raiz)"],
    ];
    for (const [nome, corpo, path] of casos) {
      const res = await chamar(corpo);
      assertEquals(res.status, 422, `${nome}: ${res.texto.slice(0, 200)}`);
      const erro = res.json as { code: string; fields: { path: string }[] };
      assertEquals(erro.code, "VALIDATION_FAILED", nome);
      assert(
        erro.fields.some((f) => f.path === path),
        `${nome}: fields=${JSON.stringify(erro.fields)}`,
      );
      // Um erro por campo: nada de dois objetos com o mesmo `path`.
      const doPath = erro.fields.filter((f) => f.path === path);
      assertEquals(doPath.length, 1, `${nome}: ${JSON.stringify(doPath)}`);
    }
  },
);

Deno.test(
  "sem a chave de serviço o corpo invalido ainda sai 401, não 422",
  async () => {
    Deno.env.set("GIFTS_FREIGHT_SERVICE_KEY", CHAVE);
    stubarFetch();
    try {
      const res = await invoke(handler, {
        body: { volumes: [] },
        headers: { "content-type": "application/json" },
      });
      assertEquals(res.status, 401);
    } finally {
      restaurarFetch();
    }
  },
);
