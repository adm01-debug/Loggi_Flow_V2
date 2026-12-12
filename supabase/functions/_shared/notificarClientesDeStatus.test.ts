import { assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";
import {
  montarCorpoMudancaStatus,
  notificarClientesDeStatus,
} from "./notificarClientesDeStatus.ts";

Deno.test("montarCorpo: entrega usa entrega_id e manda only campos preenchidos", () => {
  assertEquals(
    montarCorpoMudancaStatus({
      entity: "entrega",
      id: "e1",
      newStatus: "entregue",
    }),
    { action: "notify_status_change", data: { entity: "entrega", entrega_id: "e1", new_status: "entregue" } },
  );
});

Deno.test("montarCorpo: coleta usa coleta_id e os campos opcionais", () => {
  assertEquals(
    montarCorpoMudancaStatus({
      entity: "coleta",
      id: "c1",
      newStatus: "agendada",
      oldStatus: "pendente",
      numeroColeta: "123",
    }),
    {
      action: "notify_status_change",
      data: {
        entity: "coleta",
        coleta_id: "c1",
        new_status: "agendada",
        old_status: "pendente",
        numero_coleta: "123",
      },
    },
  );
});

Deno.test("notificar: sem secret nao chama a edge e devolve sem_secret", async () => {
  let chamou = false;
  const resultado = await notificarClientesDeStatus(
    "https://x.example",
    { entity: "entrega", id: "e1", newStatus: "entregue" },
    {
      secret: "",
      fetchImpl: (() => {
        chamou = true;
        return Promise.resolve(new Response("{}", { status: 200 }));
      }) as typeof fetch,
    },
  );
  assertEquals(resultado, "sem_secret");
  assertEquals(chamou, false);
});

Deno.test("notificar: manda x-internal-secret e o corpo do contrato", async () => {
  let recebido: { url: string; headers: Headers; body: unknown } | null = null;
  const resultado = await notificarClientesDeStatus(
    "https://proj.supabase.co",
    {
      entity: "entrega",
      id: "e1",
      newStatus: "entregue",
      oldStatus: "em_transito",
      numeroEntrega: "NE-1",
      codigoRastreamento: "RT-1",
    },
    {
      secret: "s3cr3t",
      fetchImpl: ((url: string, init: RequestInit) => {
        recebido = {
          url: String(url),
          headers: new Headers(init.headers),
          body: JSON.parse(String(init.body)),
        };
        return Promise.resolve(new Response("{}", { status: 200 }));
      }) as typeof fetch,
    },
  );
  assertEquals(resultado, "enviado");
  assertEquals(
    recebido!.url,
    "https://proj.supabase.co/functions/v1/webhook-status",
  );
  assertEquals(recebido!.headers.get("x-internal-secret"), "s3cr3t");
  assertEquals(recebido!.body, {
    action: "notify_status_change",
    data: {
      entity: "entrega",
      entrega_id: "e1",
      new_status: "entregue",
      old_status: "em_transito",
      numero_entrega: "NE-1",
      codigo_rastreamento: "RT-1",
    },
  });
});

Deno.test("notificar: resposta nao-2xx e erro de rede devolvem falhou", async () => {
  const semSucesso = await notificarClientesDeStatus(
    "https://proj.supabase.co",
    { entity: "entrega", id: "e1", newStatus: "entregue" },
    {
      secret: "s",
      fetchImpl: (() =>
        Promise.resolve(new Response("{}", { status: 500 }))) as typeof fetch,
    },
  );
  assertEquals(semSucesso, "falhou");

  const erroRede = await notificarClientesDeStatus(
    "https://proj.supabase.co",
    { entity: "entrega", id: "e1", newStatus: "entregue" },
    {
      secret: "s",
      fetchImpl: (() =>
        Promise.reject(new Error("ECONNRESET"))) as typeof fetch,
    },
  );
  assertEquals(erroRede, "falhou");
});
