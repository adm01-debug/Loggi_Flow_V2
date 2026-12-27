import {
  assertEquals,
  assert,
} from "https://deno.land/std@0.224.0/assert/mod.ts";
import { handler as weather } from "../../get-weather-data/index.ts";

Deno.env.set("SUPABASE_URL", "https://local.invalid");
Deno.env.set("SUPABASE_ANON_KEY", "anon");
// Token longo o bastante para a comparacao constant-time nao ser curto-circuitada.
Deno.env.set(
  "SUPABASE_SERVICE_ROLE_KEY",
  "service-role-key-de-teste-0123456789",
);

function req(url: string, init?: RequestInit) {
  // `get-weather-data` exige usuario autenticado antes de olhar a entrada.
  return new Request(`http://local/geocode-address${url}`, {
    ...init,
    headers: {
      Authorization: `Bearer ${Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")}`,
    },
  });
}

Deno.test(
  "get-weather-data: lat=91 responde 422 VALIDATION_FAILED",
  async () => {
    const res = await weather(req("?lat=91&lon=0"));
    assertEquals(res.status, 422);
    // Envelope unico: a faixa recusada pela query string responde `code` e
    // `fields[].path`, como a recusa do schema (`get-weather-data/contract.ts`).
    // Antes este ramo respondia `{"error":"VALIDATION_FAILED"}` e o front
    // precisava de dois caminhos para a mesma recusa de coordenada.
    const corpo = await res.json();
    assertEquals(corpo.code, "VALIDATION_FAILED");
    assertEquals(corpo.fields?.[0]?.path, "lat");
  },
);

Deno.test("get-weather-data: lon acima de 180 tambem 422", async () => {
  const res = await weather(req("?lat=0&lon=181"));
  assertEquals(res.status, 422);
});

Deno.test("get-weather-data: lat nao numerica responde 422", async () => {
  const res = await weather(req("?lat=abc&lon=0"));
  assertEquals(res.status, 422);
});

Deno.test(
  "get-weather-data: sem coordenadas usa o padrao e nao valida como erro",
  async () => {
    const res = await weather(req(""));
    assert(res.status !== 422, "sem coordenadas nao e erro de entrada");
  },
);

Deno.test(
  "get-weather-data: coordenada valida nao e rejeitada por faixa",
  async () => {
    const res = await weather(req("?lat=-23.55&lon=-46.63"));
    assert(res.status !== 422);
  },
);
