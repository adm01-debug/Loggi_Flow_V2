/**
 * Envelope v2 medido NO HANDLER.
 *
 * `versaoNoHandler.test.ts` cobre o pedido de v2 com corpo v1 (o adaptador), que
 * e o que os parceiros mandam hoje; ninguem exercitava um corpo que JA chega no
 * envelope v2. E ele era recusado nos quatro: cada handler validava o corpo
 * contra o schema v1 DO PARCEIRO antes de resolver a versao, entao um envelope
 * legitimo voltava 422 `VALIDATION_FAILED` apontando um campo que em v2 mora
 * dentro de `payload` (`carrier_id`, `eventType`, `status_code`, `event`). O
 * registro anunciava `v2` (`contracts/registry.ts:39-48`) e a funcao recusava:
 * nenhum parceiro conseguia migrar.
 *
 * O envelope de cada caso sai de `paraV2(parceiro, payloadValido, "v1")`: e o
 * MESMO fato do caso v1, so que ja no formato v2 — por isso a resposta tem de
 * ser a mesma, byte a byte.
 */
// Primeiro import de proposito: seta o ambiente antes dos handlers subirem.
import "./envDeTeste.ts";
import {
  assert,
  assertEquals,
} from "https://deno.land/std@0.224.0/assert/mod.ts";
import { chamarWebhook } from "./chamada.ts";
import { CONTRATOS_DE_ENTRADA } from "./contratoDeEntrada.ts";
import { paraV2 } from "../contracts/webhookV2.ts";

const COM_V2 = { headers: { "x-contract-version": "v2" } };

for (const contrato of CONTRATOS_DE_ENTRADA.filter((c) => c.parceiro)) {
  const parceiro = contrato.parceiro!;
  const envelope = paraV2(parceiro, contrato.payloadValido, "v1") as unknown as
    Record<string, unknown>;

  Deno.test(
    `${contrato.nome}: envelope v2 legitimo e aceito`,
    async () => {
      assertEquals(envelope.version, "v2", `${contrato.nome}: envelope errado`);
      const res = await chamarWebhook(contrato, envelope, COM_V2);
      assert(
        res.status !== 422,
        `${contrato.nome} recusou o proprio envelope v2: ${res.status} ${res.texto.slice(
          0,
          300,
        )}`,
      );
    },
  );

  Deno.test(
    `${contrato.nome}: envelope v2 processa o mesmo fato que o corpo v1`,
    async () => {
      const emV1 = await chamarWebhook(contrato, contrato.payloadValido);
      const emV2 = await chamarWebhook(contrato, envelope, COM_V2);
      assertEquals(
        emV2.status,
        emV1.status,
        `${contrato.nome}: v2 ${emV2.texto.slice(0, 200)} / v1 ${emV1.texto.slice(0, 200)}`,
      );
      assertEquals(
        emV2.texto,
        emV1.texto,
        `${contrato.nome}: resposta diferente do mesmo fato em v1`,
      );
    },
  );

  Deno.test(
    `${contrato.nome}: envelope v2 sem occurred_at recusa no campo do envelope`,
    async () => {
      // Aceitar nao e deixar de validar: em v2 quem recusa e o schema do
      // envelope, e o campo apontado e o do envelope — nao um campo do v1 do
      // parceiro, que nesse formato nem existe na raiz.
      const { occurred_at: _fora, ...semData } = envelope;
      const res = await chamarWebhook(contrato, semData, COM_V2);
      assertEquals(
        res.status,
        422,
        `${contrato.nome}: ${res.texto.slice(0, 200)}`,
      );
      const corpo = res.json as {
        code?: unknown;
        fields?: { path?: unknown }[];
      };
      assertEquals(corpo?.code, "VALIDATION_FAILED", contrato.nome);
      assertEquals(
        corpo?.fields?.map((campo) => campo.path),
        ["occurred_at"],
        `${contrato.nome}: campo errado no envelope de recusa`,
      );
    },
  );
}
