import { assertEquals } from "https://deno.land/std@0.208.0/assert/mod.ts";
import {
  caminhoDoComprovante,
  comprovanteBloqueado,
  decodificarComprovante,
  eventoIndicaEntrega,
  nomeInformado,
} from "./comprovanteRodonaves.ts";
import { type DepsComprovante, guardarComprovanteDaEntrega } from "./comprovanteNoStorage.ts";

const jpg = "data:image/jpeg;base64," + btoa("x".repeat(64));

Deno.test("decodificarComprovante: data-url jpeg", () => {
  const r = decodificarComprovante({ data: { File: jpg } });
  assertEquals(r?.extensao, "jpg");
  assertEquals(r?.bytes.length, 64);
});

Deno.test("decodificarComprovante: png e base64 puro", () => {
  const r = decodificarComprovante({
    data: { image: "data:image/png;base64," + btoa("y".repeat(40)) },
  });
  assertEquals(r?.extensao, "png");
});

Deno.test("decodificarComprovante: URL e resposta vazia devolvem null", () => {
  assertEquals(decodificarComprovante({ data: { File: "https://s3/x.zip" } }), null);
  assertEquals(decodificarComprovante({ data: { ProtocolNumber: "1" } }), null);
  assertEquals(decodificarComprovante(null), null);
  assertEquals(decodificarComprovante({ data: "texto" }), null);
});

Deno.test("decodificarComprovante: base64 invalido nao quebra", () => {
  assertEquals(decodificarComprovante({ data: { File: "$$$nao-e-base64-$$$" } }), null);
});

Deno.test("caminhoDoComprovante usa a pasta entregas e limpa o id", () => {
  assertEquals(caminhoDoComprovante("a/b c", "jpg", 111), "entregas/abc_111.jpg");
});

Deno.test("eventoIndicaEntrega reconhece EventCode 6/1 e StepCode 1", () => {
  assertEquals(eventoIndicaEntrega({ eventCode: "6" }), true);
  assertEquals(eventoIndicaEntrega({ eventCode: 1 }), true);
  assertEquals(eventoIndicaEntrega({ stepCode: "1" }), true);
  assertEquals(eventoIndicaEntrega({ eventCode: "9", stepCode: 3 }), false);
  assertEquals(eventoIndicaEntrega({}), false);
});

Deno.test("comprovanteBloqueado e nomeInformado", () => {
  assertEquals(comprovanteBloqueado({ data: { IsDeliveryReceiptBlocked: true } }), true);
  assertEquals(comprovanteBloqueado({ data: { isDeliveryReceiptBlocked: "true" } }), true);
  assertEquals(comprovanteBloqueado({ data: {} }), false);
  assertEquals(nomeInformado({ data: { FileName: "comprovante.jpg" } }), "comprovante.jpg");
  assertEquals(nomeInformado({ data: {} }), null);
});

function deps(over: Partial<DepsComprovante> = {}): DepsComprovante {
  const ok = () => Promise.resolve({ error: null });
  return {
    buscarComprovante: () => Promise.resolve({ data: { File: jpg } }),
    upload: ok,
    urlAssinada: () => Promise.resolve("https://cdn/comprovante.jpg"),
    registrarAuditoria: ok,
    atualizarEntrega: ok,
    agora: () => 1700000000000,
    ...over,
  };
}

Deno.test("guardarComprovanteDaEntrega: salva, linka e audita", async () => {
  const auditadas: string[] = [];
  const r = await guardarComprovanteDaEntrega("e1", deps({
    registrarAuditoria: (linha) => {
      auditadas.push(linha.upload_status);
      return Promise.resolve({ error: null });
    },
  }));
  assertEquals(r.estado, "salvo");
  if (r.estado === "salvo") {
    assertEquals(r.caminho, "entregas/e1_1700000000000.jpg");
    assertEquals(r.url, "https://cdn/comprovante.jpg");
  }
  assertEquals(auditadas, ["success"]);
});

Deno.test("guardarComprovanteDaEntrega: bloqueado nao grava nada", async () => {
  let gravou = false;
  const r = await guardarComprovanteDaEntrega("e1", deps({
    buscarComprovante: () => Promise.resolve({ data: { IsDeliveryReceiptBlocked: true } }),
    upload: () => {
      gravou = true;
      return Promise.resolve({ error: null });
    },
  }));
  assertEquals(r.estado, "bloqueado");
  assertEquals(gravou, false);
});

Deno.test("guardarComprovanteDaEntrega: sem conteudo", async () => {
  const r = await guardarComprovanteDaEntrega("e1", deps({
    buscarComprovante: () => Promise.resolve({ data: { ProtocolNumber: "1" } }),
  }));
  assertEquals(r.estado, "sem_conteudo");
});

Deno.test("guardarComprovanteDaEntrega: falha do provedor vira falhou", async () => {
  const r = await guardarComprovanteDaEntrega("e1", deps({
    buscarComprovante: () => Promise.reject(new Error("403")),
  }));
  assertEquals(r.estado, "falhou");
  if (r.estado === "falhou") assertEquals(r.motivo, "403");
});

Deno.test("guardarComprovanteDaEntrega: upload com erro audita failed", async () => {
  const status: string[] = [];
  const r = await guardarComprovanteDaEntrega("e1", deps({
    upload: () => Promise.resolve({ error: new Error("bucket fora") }),
    registrarAuditoria: (linha) => {
      status.push(linha.upload_status);
      return Promise.resolve({ error: null });
    },
  }));
  assertEquals(r.estado, "falhou");
  assertEquals(status, ["failed"]);
});

Deno.test("guardarComprovanteDaEntrega: sem URL assinada nao linka", async () => {
  let atualizou = false;
  const r = await guardarComprovanteDaEntrega("e1", deps({
    urlAssinada: () => Promise.resolve(null),
    atualizarEntrega: () => {
      atualizou = true;
      return Promise.resolve({ error: null });
    },
  }));
  assertEquals(r.estado, "falhou");
  assertEquals(atualizou, false);
});
