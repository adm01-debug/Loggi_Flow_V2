// Etapa 106: o payload de saida do `webhook-status` valida contra o schema v1
// e a assinatura confere com o exemplo publicado em docs/api/CONTRATOS.md.
import {
  assert,
  assertEquals,
} from "https://deno.land/std@0.224.0/assert/mod.ts";
import {
  assinarPayload,
  montarPayloadStatusChange,
  PAYLOAD_VERSION,
  webhookStatusPayloadSchemaV1,
} from "../../webhook-status/payload.ts";
import { verifyWebhookHmac } from "../webhookSignature.ts";

const SEGREDO = "segredo-de-exemplo";
const OCORRIDO_EM = "2026-12-19T12:00:00.000Z";
const HEX_COM_CARIMBO =
  "638ba78384c5f6bd91391a5f643bfd0ec250668aedbda7d36cb73459010d1424";
const HEX_SO_CORPO =
  "65bfd52ab7e349a27631b2704649ce937173c0793c6a88a6b5b41ef095cde51c";

const CORPO_EXEMPLO = '{"event":"entrega.status_changed","version":"v1",' +
  '"occurred_at":"2026-12-19T12:00:00.000Z",' +
  '"timestamp":"2026-12-19T12:00:00.000Z",' +
  '"data":{"entrega_id":"e1","numero_entrega":"N-1",' +
  '"old_status":"coletada","new_status":"em_transito",' +
  '"codigo_rastreamento":"BR123"}}';

function pelaRede(payload: unknown): unknown {
  return JSON.parse(JSON.stringify(payload));
}

Deno.test("payload de entrega valida no schema v1", () => {
  const payload = montarPayloadStatusChange({
    entity: "entrega",
    entregaId: "e1",
    oldStatus: "coletada",
    newStatus: "em_transito",
    numeroEntrega: "N-1",
    codigoRastreamento: "BR123",
    occurredAt: OCORRIDO_EM,
  });
  const parsed = webhookStatusPayloadSchemaV1.parse(pelaRede(payload));
  assertEquals(parsed, payload);
  assertEquals(parsed.version, PAYLOAD_VERSION);
  assertEquals(parsed.event, "entrega.status_changed");
  assertEquals(parsed.occurred_at, parsed.timestamp);
});

Deno.test("payload de coleta valida no schema v1", () => {
  const payload = montarPayloadStatusChange({
    entity: "coleta",
    entregaId: "e1",
    coletaId: "c1",
    oldStatus: "agendada",
    newStatus: "coletada",
    numeroColeta: "C-9",
    occurredAt: OCORRIDO_EM,
  });
  const parsed = webhookStatusPayloadSchemaV1.parse(pelaRede(payload));
  assertEquals(parsed.event, "coleta.status_changed");
  if (parsed.event === "coleta.status_changed") {
    assertEquals(parsed.data.coleta_id, "c1");
    assertEquals(parsed.data.numero_coleta, "C-9");
    assertEquals(parsed.data.new_status, "coletada");
  }
});

Deno.test("opcionais ausentes somem do JSON sem quebrar o schema", () => {
  const payload = montarPayloadStatusChange({
    entity: "coleta",
    entregaId: "e1",
    newStatus: "coletada",
    occurredAt: OCORRIDO_EM,
  });
  const cru = pelaRede(payload) as { data: Record<string, unknown> };
  assert(!("old_status" in cru.data));
  assert(!("numero_coleta" in cru.data));
  assertEquals(cru.data.coleta_id, "e1");
  assert(webhookStatusPayloadSchemaV1.safeParse(cru).success);
});

Deno.test("schema v1 recusa payload fora do contrato", () => {
  const valido = {
    event: "entrega.status_changed",
    version: "v1",
    occurred_at: OCORRIDO_EM,
    timestamp: OCORRIDO_EM,
    data: { entrega_id: "e1", new_status: "em_transito" },
  };
  const casos: Record<string, unknown>[] = [
    { ...valido, version: "v2" },
    { ...valido, occurred_at: "19/12/2026" },
    { ...valido, event: "entrega.status_alterado" },
    { ...valido, extra: true },
    { ...valido, data: { new_status: "em_transito" } },
    { ...valido, data: { entrega_id: "e1" } },
    { ...valido, data: { entrega_id: "e1", new_status: "x", foo: 1 } },
    {
      ...valido,
      event: "coleta.status_changed",
      data: { entrega_id: "e1", new_status: "x" },
    },
  ];
  for (const caso of casos) {
    assert(
      !webhookStatusPayloadSchemaV1.safeParse(caso).success,
      `deveria recusar: ${JSON.stringify(caso)}`,
    );
  }
});

Deno.test("exemplo da doc: corpo e assinaturas conferem", async () => {
  const payload = montarPayloadStatusChange({
    entity: "entrega",
    entregaId: "e1",
    oldStatus: "coletada",
    newStatus: "em_transito",
    numeroEntrega: "N-1",
    codigoRastreamento: "BR123",
    occurredAt: OCORRIDO_EM,
  });
  assertEquals(JSON.stringify(payload), CORPO_EXEMPLO);
  assertEquals(
    await assinarPayload(SEGREDO, payload, OCORRIDO_EM),
    HEX_COM_CARIMBO,
  );
  assertEquals(await assinarPayload(SEGREDO, payload), HEX_SO_CORPO);

  Deno.env.set("WEBHOOK_STATUS_EXEMPLO_DOC", SEGREDO);
  assert(
    await verifyWebhookHmac(
      CORPO_EXEMPLO,
      HEX_SO_CORPO,
      "WEBHOOK_STATUS_EXEMPLO_DOC",
    ),
  );
  assert(
    !(await verifyWebhookHmac(
      CORPO_EXEMPLO,
      "0".repeat(64),
      "WEBHOOK_STATUS_EXEMPLO_DOC",
    )),
  );

  const doc = await Deno.readTextFile(
    new URL("../../../../docs/api/CONTRATOS.md", import.meta.url),
  );
  assert(doc.includes(HEX_COM_CARIMBO), "doc sem o HMAC com carimbo");
  assert(doc.includes(HEX_SO_CORPO), "doc sem o HMAC so do corpo");
  assert(doc.includes(`"secret": "${SEGREDO}"`) || doc.includes(SEGREDO));
  assert(doc.includes('"event": "entrega.status_changed"'));
});
