import {
  assertEquals,
  assertStringIncludes,
} from "https://deno.land/std@0.168.0/testing/asserts.ts";
import {
  assinarCorpo,
  despacharEvento,
  destinosElegiveis,
  eventoAceito,
  urlPermitida,
  type WebhookDestino,
} from "./freightWebhookDispatch.ts";

function destino(over: Partial<WebhookDestino> = {}): WebhookDestino {
  return {
    id: "w1",
    endpoint_url: "https://cliente.example.com/hook",
    event_type: "entrega.status_alterado",
    secret_key: null,
    transportadora_id: null,
    ...over,
  };
}

const evento = {
  event_type: "entrega.status_alterado",
  payload: { entrega_id: "e1", status: "despachado" },
};

Deno.test("urlPermitida recusa host privado, loopback e HTTP", () => {
  assertEquals(urlPermitida("http://cliente.example.com/hook"), null);
  assertEquals(urlPermitida("https://localhost/hook"), null);
  assertEquals(urlPermitida("https://127.0.0.1/hook"), null);
  assertEquals(urlPermitida("https://10.1.2.3/hook"), null);
  assertEquals(urlPermitida("https://192.168.0.10/hook"), null);
  assertEquals(urlPermitida("https://usuario:senha@cliente.example.com"), null);
  assertEquals(
    urlPermitida("https://cliente.example.com/hook"),
    "https://cliente.example.com/hook",
  );
});

Deno.test("eventoAceito aceita só os três eventos da tela", () => {
  assertEquals(eventoAceito("entrega.criada"), "entrega.criada");
  assertEquals(
    eventoAceito("entrega.status_alterado"),
    "entrega.status_alterado",
  );
  assertEquals(eventoAceito("cotacao.solicitada"), "cotacao.solicitada");
  assertEquals(eventoAceito("outro.evento"), null);
  assertEquals(eventoAceito(42), null);
});

Deno.test("destinosElegiveis respeita transportadora e cadastro global", () => {
  const destinos = [
    destino({ id: "global" }),
    destino({ id: "da-carrier", transportadora_id: "t1" }),
    destino({ id: "de-outra", transportadora_id: "t2" }),
    destino({ id: "outro-evento", event_type: "entrega.criada" }),
  ];
  assertEquals(
    destinosElegiveis(destinos, { ...evento, transportadora_id: "t1" }).map(
      (d) => d.id,
    ),
    ["global", "da-carrier"],
  );
  assertEquals(
    destinosElegiveis(destinos, evento).map((d) => d.id),
    ["global"],
  );
});

Deno.test("despacharEvento assina o corpo e marca sucesso", async () => {
  let recebida: Request | null = null;
  const resumo = await despacharEvento(
    [destino({ secret_key: "s3gr3d0" })],
    evento,
    {
      fetchImpl: ((input: RequestInfo | URL, init?: RequestInit) => {
        recebida = new Request(input, init);
        return Promise.resolve(new Response(null, { status: 204 }));
      }) as typeof fetch,
    },
  );

  assertEquals(resumo.enviados, 1);
  assertEquals(resumo.falhas, 0);
  assertEquals(recebida!.method, "POST");
  assertEquals(recebida!.headers.get("x-loggi-event"), evento.event_type);
  const corpo = await recebida!.text();
  assertStringIncludes(corpo, '"entrega_id":"e1"');
  const esperado = await assinarCorpo("s3gr3d0", corpo);
  assertEquals(
    recebida!.headers.get("x-loggi-signature"),
    `sha256=${esperado}`,
  );
});

Deno.test(
  "despacharEvento registra falha de HTTP e de endpoint inválido",
  async () => {
    const resumo = await despacharEvento(
      [
        destino({ id: "a" }),
        destino({ id: "b", endpoint_url: "http://localhost/x" }),
      ],
      evento,
      {
        fetchImpl: (() =>
          Promise.resolve(
            new Response("erro", { status: 500 }),
          )) as typeof fetch,
      },
    );

    assertEquals(resumo.enviados, 0);
    assertEquals(resumo.falhas, 2);
    const porId = new Map(resumo.detalhes.map((d) => [d.id, d]));
    assertEquals(porId.get("a")?.status, 500);
    assertEquals(porId.get("b")?.status, undefined);
  },
);

Deno.test("despacharEvento não lança quando o fetch explode", async () => {
  const resumo = await despacharEvento([destino()], evento, {
    fetchImpl: (() => Promise.reject(new Error("timeout"))) as typeof fetch,
  });
  assertEquals(resumo.falhas, 1);
  assertEquals(resumo.detalhes[0].erro, "timeout");
});

Deno.test("despacharEvento sem destino devolve resumo vazio", async () => {
  const resumo = await despacharEvento([], evento);
  assertEquals(resumo, { enviados: 0, falhas: 0, detalhes: [] });
});
