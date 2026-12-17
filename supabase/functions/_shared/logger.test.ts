import {
  assert,
  assertEquals,
} from "https://deno.land/std@0.224.0/assert/mod.ts";
import { log, LogLevel } from "./logger.ts";
import { comRequestId, REQUEST_ID_HEADER } from "./requestId.ts";

type Linha = { level: string; message: string; requestId?: string };

function capturar(fn: () => void): Linha[] {
  const linhas: Linha[] = [];
  const original = {
    info: console.info,
    warn: console.warn,
    error: console.error,
  };
  const grava = (s: unknown) => linhas.push(JSON.parse(String(s)) as Linha);
  console.info = grava;
  console.warn = grava;
  console.error = grava;
  try {
    fn();
  } finally {
    console.info = original.info;
    console.warn = original.warn;
    console.error = original.error;
  }
  return linhas;
}

const req = (id: string) =>
  new Request("https://exemplo.test/f", {
    headers: { [REQUEST_ID_HEADER]: id },
  });

Deno.test("log anexa o request-id da requisição em curso em toda linha", () => {
  const id = "12345678-1234-1234-1234-123456789abc";
  const linhas = capturar(() =>
    comRequestId(req(id), () => {
      log.info("entrou");
      log.warn("meio");
      log.error("saiu");
    }),
  );
  assertEquals(linhas.length, 3);
  for (const linha of linhas) assertEquals(linha.requestId, id);
});

Deno.test("requestId informado pela função tem prioridade", () => {
  const linhas = capturar(() =>
    comRequestId(req("12345678-1234-1234-1234-123456789abc"), () => {
      log({
        level: LogLevel.INFO,
        message: "explícito",
        requestId: "proprio-1234",
      });
    }),
  );
  assertEquals(linhas[0].requestId, "proprio-1234");
});

Deno.test(
  "sem requisição em curso o campo continua ausente (retrocompatível)",
  () => {
    const linhas = capturar(() => log.info("avulso", { a: 1 }));
    assertEquals(linhas.length, 1);
    assertEquals(linhas[0].message, "avulso");
    assert(!("requestId" in linhas[0]));
  },
);
