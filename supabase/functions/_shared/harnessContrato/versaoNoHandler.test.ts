/**
 * Versionamento v1/v2 medido NO HANDLER, nao no modulo.
 *
 * `version.test.ts` e `contracts.test.ts` cobrem `negociarVersao` isolado; nada
 * exercitava a negociacao contra um `index.ts` de verdade, entao "v1 continua
 * aceito enquanto esta sendo descontinuada" era uma afirmacao sem teste. Aqui o
 * mesmo corpo v1 do parceiro passa pelas guardas reais (HMAC inclusive) em cinco
 * situacoes de versao, e a resposta tem de contar a mesma historia:
 *
 * - sem cabecalho nenhum -> aceito (e o que toda transportadora manda hoje);
 * - `v1` explicito -> aceito, e com `Deprecation`/`Sunset`/`Link` quando o
 *   registro marca data de corte (so a Rodonaves tem);
 * - `v2` e a grafia curta `?v=2` -> aceitos, com o MESMO corpo v1: quem garante
 *   a retrocompatibilidade e o adaptador `paraV2`;
 * - versao inexistente -> 400 `UNSUPPORTED_VERSION`;
 * - depois do `sunset` -> 410 `version_retired`, nunca 200. Evento aceito e
 *   descartado em silencio e pior que evento recusado com motivo.
 */
// Primeiro import de proposito: seta o ambiente antes dos handlers subirem.
import "./envDeTeste.ts";
import {
  assert,
  assertEquals,
} from "https://deno.land/std@0.224.0/assert/mod.ts";
import { chamarWebhook } from "./chamada.ts";
import { CONTRATOS_DE_ENTRADA } from "./contratoDeEntrada.ts";
import { versaoDepreciada } from "../contracts/registry.ts";
import { definirRelogio } from "../contracts/version.ts";

/** Status que significam "a versao barrou o evento". */
const RECUSA_DE_VERSAO = [400, 410];

// So as integracoes de terceiro negociam versao: funcao interna nao esta em
// `registry.ts` e nao tem envelope v1/v2 para manter compativel.
for (const contrato of CONTRATOS_DE_ENTRADA.filter((c) => c.parceiro)) {
  const parceiro = contrato.parceiro!;
  const corteDoV1 = versaoDepreciada(parceiro, "v1");

  Deno.test(
    `${contrato.nome}: corpo v1 sem cabecalho de versao continua aceito`,
    async () => {
      const res = await chamarWebhook(contrato, contrato.payloadValido);
      assert(
        !RECUSA_DE_VERSAO.includes(res.status),
        `${contrato.nome} recusou por versao sem ninguem pedir versao: ${res.status} ${res.texto.slice(
          0,
          200,
        )}`,
      );
    },
  );

  Deno.test(
    `${contrato.nome}: v1 explicito e aceito enquanto nao passou o sunset`,
    async () => {
      const res = await chamarWebhook(contrato, contrato.payloadValido, {
        headers: { "x-contract-version": "v1" },
      });
      assert(
        !RECUSA_DE_VERSAO.includes(res.status),
        `${contrato.nome} recusou v1 antes do sunset: ${res.status} ${res.texto.slice(
          0,
          200,
        )}`,
      );
      if (corteDoV1) {
        // Depreciada mas viva: o parceiro precisa saber a data em que quebra.
        assertEquals(res.headers.get("Deprecation"), "true", contrato.nome);
        assertEquals(
          res.headers.get("Sunset"),
          corteDoV1.sunset,
          contrato.nome,
        );
        assert(
          res.headers.get("Link")?.includes('rel="successor-version"'),
          `${contrato.nome} nao apontou a versao sucessora: ${res.headers.get("Link")}`,
        );
      }
    },
  );

  for (const pedido of [
    {
      titulo: "v2 no cabecalho",
      extras: { headers: { "x-contract-version": "v2" } },
    },
    { titulo: "?v=2 (grafia curta)", extras: { query: { v: "2" } } },
  ]) {
    Deno.test(
      `${contrato.nome}: ${pedido.titulo} aceita o mesmo corpo v1 (adaptador)`,
      async () => {
        const res = await chamarWebhook(
          contrato,
          contrato.payloadValido,
          pedido.extras,
        );
        assert(
          !RECUSA_DE_VERSAO.includes(res.status),
          `${contrato.nome} recusou ${pedido.titulo} com corpo v1: ${res.status} ${res.texto.slice(
            0,
            200,
          )}`,
        );
      },
    );
  }

  Deno.test(
    `${contrato.nome}: versao inexistente recusa 400 UNSUPPORTED_VERSION`,
    async () => {
      const res = await chamarWebhook(contrato, contrato.payloadValido, {
        headers: { "x-contract-version": "v9" },
      });
      assertEquals(
        res.status,
        400,
        `${contrato.nome}: ${res.texto.slice(0, 200)}`,
      );
      const corpo = res.json as { error?: unknown; contract_version?: unknown };
      assertEquals(corpo?.error, "UNSUPPORTED_VERSION", contrato.nome);
      assertEquals(corpo?.contract_version, "v9", contrato.nome);
    },
  );

  if (corteDoV1) {
    Deno.test(
      `${contrato.nome}: depois do sunset, v1 responde 410 e aponta a sucessora`,
      async () => {
        const depois = new Date(
          new Date(corteDoV1.sunset).getTime() + 24 * 60 * 60 * 1000,
        );
        definirRelogio(() => depois);
        try {
          const res = await chamarWebhook(contrato, contrato.payloadValido, {
            headers: { "x-contract-version": "v1" },
          });
          assertEquals(
            res.status,
            410,
            `${contrato.nome}: ${res.texto.slice(0, 200)}`,
          );
          const corpo = res.json as { error?: unknown };
          assertEquals(corpo?.error, "version_retired", contrato.nome);
          assert(
            res.headers.get("Link")?.includes('rel="successor-version"'),
            `${contrato.nome} aposentou v1 sem apontar sucessora: ${res.headers.get("Link")}`,
          );
        } finally {
          definirRelogio(() => new Date());
        }
      },
    );
  }
}
