/**
 * Feature flags por transportadora e por operação (etapa 034).
 *
 * Regra de ouro: **flag ausente não bloqueia**. Assim ligar este módulo não
 * muda nada do que já está em produção — só quem criar a flag desliga a
 * automação, sem deploy.
 *
 * Chaves (em `public.feature_flags`):
 *   * `carrier:<slug>`           — interruptor da transportadora inteira;
 *   * `carrier:<slug>:<operacao>` — interruptor de uma operação (vence a global).
 *
 * `metadata.apenas_admin = true` libera a operação só para papel `admin` — é o
 * "liberar primeiro para admin" do plano.
 *
 * Módulo puro: recebe as linhas já carregadas, então é testável sem banco.
 */
import type { FeatureFlagRow } from "./featureFlags.ts";

export type MotivoBloqueio = "operacao_desligada" | "somente_admin";

export const MOTIVO_OPERACAO_DESLIGADA: MotivoBloqueio = "operacao_desligada";
export const MOTIVO_SOMENTE_ADMIN: MotivoBloqueio = "somente_admin";

/** Chave da flag da transportadora inteira. */
export function chaveTransportadora(slug: string): string {
  return `carrier:${slug.trim()}`;
}

/** Chave da flag de uma operação específica. */
export function chaveOperacao(slug: string, operacao: string): string {
  return `carrier:${slug.trim()}:${operacao.trim()}`;
}

/** Prefixo usado para carregar só as flags do gateway (`carrier:%`). */
export const PREFIXO_FLAGS_CARRIER = "carrier:";

function apenasAdmin(row: FeatureFlagRow): boolean {
  const valor = row.metadata?.apenas_admin;
  return valor === true || valor === "true";
}

/** Mensagem para quem chamou o gateway, já pronta para o envelope de erro. */
export function mensagemBloqueio(
  motivo: MotivoBloqueio,
  slug: string,
  operacao: string,
): string {
  return motivo === MOTIVO_SOMENTE_ADMIN
    ? `A operação ${operacao} da transportadora ${slug} está liberada apenas para administradores`
    : `A operação ${operacao} da transportadora ${slug} está desligada por configuração`;
}

/**
 * Motivo do bloqueio, ou `null` quando a operação pode seguir.
 * A flag da operação vence a flag da transportadora.
 */
export function bloqueioDeOperacao(
  linhas: readonly FeatureFlagRow[] | null | undefined,
  slug: string,
  operacao: string,
  contexto: { isAdmin?: boolean } = {},
): MotivoBloqueio | null {
  if (!linhas || linhas.length === 0) return null;

  const especifica = linhas.find(
    (linha) => linha.key === chaveOperacao(slug, operacao),
  );
  const global = linhas.find(
    (linha) => linha.key === chaveTransportadora(slug),
  );
  const flag = especifica ?? global;
  if (!flag) return null;

  if (flag.is_enabled === false) return MOTIVO_OPERACAO_DESLIGADA;
  if (apenasAdmin(flag) && contexto.isAdmin !== true) return MOTIVO_SOMENTE_ADMIN;
  return null;
}

/**
 * Diz se vale a pena consultar o papel do usuário: só quando existe alguma flag
 * do gateway que exija admin. Sem isso, toda chamada pagaria um RPC à toa.
 */
export function precisaSaberAdmin(
  linhas: readonly FeatureFlagRow[] | null | undefined,
): boolean {
  return (linhas ?? []).some(
    (linha) =>
      linha.key.startsWith(PREFIXO_FLAGS_CARRIER) && apenasAdmin(linha),
  );
}