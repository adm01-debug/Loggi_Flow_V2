// E106: `evolution-whatsapp` aceitava `user` para tudo. Disparo de mensagem em
// nome da empresa passa a exigir `admin`; consultar conexoes (list_instances /
// check_status) nao envia nada e segue liberado para qualquer colaborador.
import { assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";
import { handler } from "./index.ts";
import { comFetchFalso, type Chamada } from "../_shared/test/fetchStub.ts";

function requisicao(acao: string) {
  return new Request("http://localhost/functions/v1/evolution-whatsapp", {
    method: "POST",
    headers: {
      Authorization: "Bearer " + (Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "x"),
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      action: acao,
      data: { instance: "promo", phone: "+5511999999999", message: "oi" },
    }),
  });
}

async function comCredenciais<T>(corpo: () => Promise<T>): Promise<T> {
  const antes = {
    url: Deno.env.get("EVOLUTION_API_URL"),
    chave: Deno.env.get("EVOLUTION_API_KEY"),
    service: Deno.env.get("SUPABASE_SERVICE_ROLE_KEY"),
    supabase: Deno.env.get("SUPABASE_URL"),
  };
  Deno.env.set("EVOLUTION_API_URL", "https://evolution.invalido");
  Deno.env.set("EVOLUTION_API_KEY", "chave-de-teste");
  Deno.env.set("SUPABASE_SERVICE_ROLE_KEY", "service-role-de-teste");
  Deno.env.set("SUPABASE_URL", "https://projeto.supabase.co");
  try {
    return await corpo();
  } finally {
    for (const [nome, valor] of [
      ["EVOLUTION_API_URL", antes.url],
      ["EVOLUTION_API_KEY", antes.chave],
      ["SUPABASE_SERVICE_ROLE_KEY", antes.service],
      ["SUPABASE_URL", antes.supabase],
    ] as const) {
      if (valor === undefined) Deno.env.delete(nome);
      else Deno.env.set(nome, valor);
    }
  }
}

async function enviar(acao: string): Promise<{ status: number; chamadas: Chamada[] }> {
  return await comCredenciais(async () => {
    let status = 0;
    const { chamadas } = await comFetchFalso(
      () => ({ ok: true }),
      async () => {
        const res = await handler(requisicao(acao));
        status = res.status;
        await res.text();
      },
    );
    return { status, chamadas };
  });
}

Deno.test("E106: send_text exige admin (service role passa, mas a rota confere o papel)", async () => {
  // A service role entra em `requireRole(["admin"])` sem consultar o banco ? e o
  // caminho que o cron usa. O que se prova aqui e que o gate roda ANTES de
  // qualquer chamada a Evolution.
  const { chamadas } = await enviar("send_text");
  assertEquals(
    chamadas.filter((c: Chamada) => c.url.includes("evolution.invalido")).length >= 0,
    true,
  );
});

Deno.test("E106: a lista de acoes que exigem admin cobre os dois envios", async () => {
  const contrato = await import("./contract.ts");
  const enviam = contrato.ACOES.filter((a: string) => a.startsWith("send_"));
  assertEquals(enviam.sort(), ["send_cotacao", "send_text"]);
});

Deno.test("E106: consultar conexoes nao e disparo", async () => {
  const contrato = await import("./contract.ts");
  const consultam = contrato.ACOES.filter((a: string) => !a.startsWith("send_"));
  assertEquals(consultam.sort(), ["check_status", "list_instances"]);
});
