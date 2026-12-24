import { assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";
import { ipDoRequest } from "../_shared/ipCliente.ts";

const com = (headers: Record<string, string>) =>
  new Request("https://exemplo.test/get-client-ip", { headers });

Deno.test("get-client-ip: le x-real-ip antes de x-forwarded-for", () => {
  assertEquals(
    ipDoRequest(com({ "x-real-ip": "203.0.113.10", "x-forwarded-for": "198.51.100.1" })),
    "203.0.113.10",
  );
});

Deno.test("get-client-ip: primeiro IP valido do x-forwarded-for", () => {
  assertEquals(
    ipDoRequest(com({ "x-forwarded-for": "lixo, 198.51.100.7, 10.0.0.1" })),
    "198.51.100.7",
  );
});

Deno.test("get-client-ip: sem header reconhecivel devolve null", () => {
  assertEquals(ipDoRequest(com({})), null);
});
