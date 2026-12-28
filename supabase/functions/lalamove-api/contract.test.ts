/**
 * Contrato v1 do `lalamove-api` ligado ao handler.
 *
 * O que se mede aqui: (a) o menor corpo valido de cada rota NAO e recusado pelo
 * schema e (b) corpo invalido sai 422 no envelope unico, com o `path` do campo.
 * Os casos de "continua aceito" existem porque a recusa nao pode mudar de
 * CONJUNTO, so de FORMATO.
 */
// Primeiro import de proposito: seta o ambiente antes do handler subir.
import "../_shared/harnessContrato/envDeTeste.ts";
import {
  assert,
  assertEquals,
} from "https://deno.land/std@0.224.0/assert/mod.ts";
import { invoke } from "../_shared/harnessContrato/invoke.ts";
import {
  restaurarFetch,
  stubarFetch,
} from "../_shared/harnessContrato/stubFetch.ts";
import { v1 } from "./contract.ts";
import { handler } from "./index.ts";

const COTACAO = {
  path: "/quotations",
  method: "POST",
  stops: [{ lat: -23.5614, lng: -46.6559, address: "Av. Paulista, 1000" }],
};
const CABECALHOS = { Authorization: "Bearer service-de-teste" };

Deno.test("menor corpo valido de cada rota passa no schema", () => {
  const corpos: Record<string, unknown>[] = [
    COTACAO,
    { path: "/orders", method: "POST" },
    { path: "/orders/ORD-1", method: "GET" },
    { path: "/orders/ORD-1/cancel", method: "PUT" },
  ];
  for (const corpo of corpos) {
    const r = v1.safeParse(corpo);
    assertEquals(r.success, true, JSON.stringify(corpo));
  }
});

Deno.test("o que o handler ja aceitava continua aceito", () => {
  const aceitos: Record<string, unknown>[] = [
    // Espaco em volta: `requireString`/`requireEnum` aparavam antes de comparar.
    { ...COTACAO, path: " /quotations ", method: "POST " },
    // Prefixo /v3 (parse.ts descarta) e barra no fim.
    { ...COTACAO, path: "/v3/quotations/" },
    // Coordenada como texto: o handler faz `.toString()`, nunca `Number()`.
    { ...COTACAO, stops: [{ lat: "-23.5614", lng: "-46.6559" }] },
    // `stops` vazio: `[].map()` nunca quebrou, o pedido ia para a Lalamove.
    { ...COTACAO, stops: [] },
    // `address` nao e lido como obrigatorio em lugar nenhum.
    { ...COTACAO, stops: [{ lat: 1, lng: 2 }] },
    // Criar pedido repassa o corpo cru: o `stops` de pedido traz `coordinates`,
    // nao `lat`/`lng` soltos — e nao pode ser recusado por isso.
    {
      path: "/orders",
      method: "POST",
      quotationId: "Q-1",
      sender: { stopId: "S-1", name: "Loja" },
      stops: [{ coordinates: { lat: "-23.5", lng: "-46.6" } }],
    },
    // Chave extra: o handler repassa o resto do corpo ao parceiro.
    { ...COTACAO, campo_que_nao_existe: "valor" },
  ];
  for (const corpo of aceitos) {
    const r = v1.safeParse(corpo);
    const motivo = r.success ? "" : JSON.stringify(r.error.issues);
    assertEquals(r.success, true, `${JSON.stringify(corpo)} -> ${motivo}`);
  }
});

Deno.test("campo invalido aponta o proprio campo, um erro so", () => {
  const casos: [Record<string, unknown>, string][] = [
    [{ method: "POST" }, "path"],
    [{ path: 12345, method: "POST" }, "path"],
    [{ path: "", method: "POST" }, "path"],
    [{ path: null, method: "POST" }, "path"],
    [{ path: "/quotations" }, "method"],
    [{ path: "/quotations", method: "DELETE" }, "method"],
    [{ path: "/quotations", method: "" }, "method"],
    // Recusa que vinha de `parseLalamoveRoute` (caminho fora da lista, verbo
    // errado para o caminho, id de pedido invalido): mesmo conjunto, agora no
    // campo que o envelope cita.
    [{ path: "/users", method: "GET" }, "path"],
    [{ path: "/quotations", method: "GET" }, "method"],
    [{ path: "/orders/..", method: "GET" }, "path"],
    // Cotacao sem `stops` era TypeError -> 500; agora diz o campo.
    [{ path: "/quotations", method: "POST" }, "stops"],
    [{ path: "/quotations", method: "POST", stops: { nao: "array" } }, "stops"],
    [{ path: "/quotations", method: "POST", stops: null }, "stops"],
    [{ ...COTACAO, stops: [{ lng: -46.6 }] }, "stops.0.lat"],
    [{ ...COTACAO, stops: [{ lat: -23.5, lng: null }] }, "stops.0.lng"],
    [{ ...COTACAO, stops: ["nao-objeto"] }, "stops.0"],
  ];
  for (const [corpo, path] of casos) {
    const r = v1.safeParse(corpo);
    assertEquals(r.success, false, JSON.stringify(corpo));
    if (r.success) continue;
    assertEquals(
      r.error.issues.map((i) => i.path.join(".")),
      [path],
      JSON.stringify(corpo),
    );
  }
});

Deno.test("handler: corpo invalido sai 422 no envelope unico", async () => {
  stubarFetch();
  try {
    const res = await invoke(handler, {
      headers: CABECALHOS,
      body: { ...COTACAO, stops: [{ lng: -46.6559 }] },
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
      ["stops.0.lat"],
    );
    assertEquals(corpo.version, "v1");
  } finally {
    restaurarFetch();
  }
});

Deno.test("handler: sem Authorization e 401, nao 422", async () => {
  stubarFetch();
  try {
    const res = await invoke(handler, { body: { path: 12345 } });
    assertEquals(res.status, 401);
  } finally {
    restaurarFetch();
  }
});

Deno.test(
  "handler: menor corpo valido nao e recusado pelo schema",
  async () => {
    stubarFetch();
    try {
      for (const body of [COTACAO, { path: "/orders/ORD-1", method: "GET" }]) {
        const res = await invoke(handler, { headers: CABECALHOS, body });
        assert(
          res.status !== 422,
          `${JSON.stringify(body)} -> ${res.status} ${res.texto}`,
        );
      }
    } finally {
      restaurarFetch();
    }
  },
);
