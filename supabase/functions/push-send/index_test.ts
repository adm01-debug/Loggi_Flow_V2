// push-send manda notificação para o celular do usuário: request sem Bearer
// não pode passar, e a resposta não pode vazar as chaves VAPID.
import { assertEquals } from "jsr:@std/assert@1";
import { handler } from "./index.ts";
import { SMOKE_ANON, SMOKE_URL, smokeTest } from "../_shared/smokeTarget.ts";

const url = "https://localhost/functions/v1/push-send";

Deno.test("push-send: OPTIONS responde sem auth", async () => {
  const res = await handler(new Request(url, { method: "OPTIONS" }));
  assertEquals(res.status, 200);
  await res.text();
});

Deno.test(
  "push-send: sem Authorization devolve 401 e nao vaza VAPID",
  async () => {
    const res = await handler(
      new Request(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          user_id: "00000000-0000-0000-0000-000000000000",
        }),
      }),
    );
    assertEquals(res.status, 401);
    const body = await res.text();
    assertEquals(
      /VAPID_PRIVATE_KEY|VAPID_PUBLIC_KEY|service_role/i.test(body),
      false,
    );
  },
);

smokeTest(
  "push-send: endpoint publicado nao devolve 5xx nem vaza segredo",
  async () => {
    const res = await fetch(`${SMOKE_URL}/functions/v1/push-send`, {
      method: "POST",
      headers: { "Content-Type": "application/json", apikey: SMOKE_ANON },
      body: JSON.stringify({ __fuzz__: true }),
    });
    const body = await res.text();
    assertEquals(res.status < 500, true);
    assertEquals(/VAPID_PRIVATE_KEY|service_role/i.test(body), false);
  },
);
