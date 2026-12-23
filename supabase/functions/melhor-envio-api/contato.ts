/**
 * E-mail de contato que vai no `User-Agent` de toda chamada a Melhor Envio (a transportadora usa
 * esse endereco para falar com a gente). Antes era fixo no `index.ts`: trocar quem recebe o contato
 * exigia deploy. Agora vem do secret `MELHOR_ENVIO_CONTACT_EMAIL`.
 *
 * Sem o secret (ou com valor vazio/placeholder) o comportamento e o de sempre: o endereco abaixo.
 */
import { isSecretConfigured } from "../_shared/secretConfig.ts";

/** Valor usado ate a etapa 05-04; continua como padrao enquanto o secret nao existir. */
export const CONTATO_PADRAO = "adm04@promobrindes.com.br";

/** `User-Agent` do proxy. `email` e o valor cru do secret: ausente, vazio ou placeholder cai no padrao. */
export function montarUserAgent(email: string | null | undefined): string {
  const contato = isSecretConfigured(email)
    ? String(email).trim()
    : CONTATO_PADRAO;
  return `Loggi Flow (${contato})`;
}
