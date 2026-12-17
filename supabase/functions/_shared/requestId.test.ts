import {
  assert,
  assertEquals,
  assertNotEquals,
} from "https://deno.land/std@0.224.0/assert/mod.ts";
import {
  _reativarAmbienteParaTeste,
  comRequestId,
  gerarRequestId,
  REQUEST_ID_HEADER,
  registrarRequestId,
  requestIdAtual,
  requestIdDe,
} from "./requestId.ts";
import { getCorsHeaders } from "./cors.ts";
import { log, LogLevel } from "./logger.ts";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const req = (headers: Record<string, string> = {}) =>
  new Request("https://exemplo.test/f", { headers });

Deno.test("gerarRequestId devolve uuid distinto a cada chamada", () => {
  const a = gerarRequestId();
  assert(UUID.test(a), a);
  assertNotEquals(a, gerarRequestId());
});

Deno.test("requestIdDe reaproveita o id recebido do cliente", () => {
  const id = "11111111-2222-3333-4444-555555555555";
  assertEquals(requestIdDe(req({ [REQUEST_ID_HEADER]: id })), id);
});

Deno.test("requestIdDe gera um id quando o header não vem", () => {
  const id = requestIdDe(req());
  assert(UUID.test(id), id);
});

Deno.test(
  "requestIdDe recusa id fora do formato (JSON falso na linha de log)",
  () => {
    const sujos = [
      '{"level":"ERROR","message":"falso"}',
      "curto",
      "x".repeat(65),
    ];
    for (const sujo of sujos) {
      const id = requestIdDe(req({ [REQUEST_ID_HEADER]: sujo }));
      assertNotEquals(id, sujo);
      assert(UUID.test(id), id);
    }
  },
);

Deno.test("requestIdDe é estável para o mesmo Request", () => {
  const r = req();
  assertEquals(requestIdDe(r), requestIdDe(r));
});

Deno.test("comRequestId expõe o id da requisição em curso e não vaza", () => {
  const id = "aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee";
  const visto = comRequestId(req({ [REQUEST_ID_HEADER]: id }), () =>
    requestIdAtual(),
  );
  assertEquals(visto, id);
  assertEquals(requestIdAtual(), undefined);
});

Deno.test("comRequestId mantém o id após await", async () => {
  const id = "99999999-8888-7777-6666-555555555555";
  const visto = await comRequestId(
    req({ [REQUEST_ID_HEADER]: id }),
    async () => {
      await new Promise((r) => setTimeout(r, 1));
      return requestIdAtual();
    },
  );
  assertEquals(visto, id);
});

Deno.test("registrarRequestId nunca lança e marca o ambiente", () => {
  _reativarAmbienteParaTeste();
  const id = "cafecafe-cafe-cafe-cafe-cafecafecafe";
  const devolvido = registrarRequestId(req({ [REQUEST_ID_HEADER]: id }));
  assertEquals(devolvido, id);
  // Onde o runtime sustenta o ambiente, o logger vê o id; onde não sustenta, vê
  // `undefined`. O que NÃO pode acontecer é lançar — `getCorsHeaders` chama isto
  // e toda edge function chama `getCorsHeaders`.
  const ambiente = requestIdAtual();
  assert(ambiente === id || ambiente === undefined, String(ambiente));
});

Deno.test(
  "duas requisições concorrentes não trocam de id na linha de log",
  async () => {
    _reativarAmbienteParaTeste();
    const linhas: string[] = [];
    const infoOriginal = console.info;
    console.info = (...args: unknown[]) => void linhas.push(String(args[0]));

    // Simula o formato real: a função responde o CORS (que registra o id) e só
    // depois, passado um await, escreve o log. Com os dois handlers intercalados,
    // uma correlação errada aqui é pior que correlação nenhuma — é apontar o
    // diagnóstico de um incidente para a execução de outro usuário.
    const handler = async (id: string, atrasoMs: number) => {
      getCorsHeaders(
        req({ [REQUEST_ID_HEADER]: id, origin: "https://x.test" }),
      );
      await new Promise((r) => setTimeout(r, atrasoMs));
      log(LogLevel.INFO, `passo de ${id}`);
    };

    try {
      await Promise.all([
        handler("11111111-1111-1111-1111-111111111111", 30),
        handler("22222222-2222-2222-2222-222222222222", 5),
        handler("33333333-3333-3333-3333-333333333333", 15),
      ]);
    } finally {
      console.info = infoOriginal;
    }

    assertEquals(linhas.length, 3);
    // Guarda contra teste vazio: medido no Deno da CI, o ambiente funciona e as
    // tres linhas saem correlacionadas. Sem esta asserção, um dia em que o
    // ambiente parasse de funcionar o laço abaixo passaria sem verificar nada.
    assertEquals(
      linhas.filter(
        (l) =>
          (JSON.parse(l) as { requestId?: string }).requestId !== undefined,
      ).length,
      3,
      linhas.join("\n"),
    );
    for (const linha of linhas) {
      const { message, requestId } = JSON.parse(linha) as {
        message: string;
        requestId?: string;
      };
      const esperado = message.replace("passo de ", "");
      // Sem ambiente o campo não vem — aceitável. Vindo, tem de ser o DESTA
      // requisição, nunca o de outra.
      if (requestId !== undefined) assertEquals(requestId, esperado, linha);
    }
  },
);
