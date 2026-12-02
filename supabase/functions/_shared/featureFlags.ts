/**
 * Leitura de `public.feature_flags` dentro de edge function.
 *
 * A tabela só tem `is_enabled` (boolean) + `metadata` (jsonb). Flag que é
 * parâmetro, e não interruptor, guarda o número em `metadata` — sem esta leitura
 * o valor fica fixo em código e a flag mente (era o caso do threshold de
 * regressão, preso em `const threshold = 100`).
 *
 * Espelho de `src/lib/featureFlagValue.ts` (o front não compartilha módulo com o
 * Deno das edge functions).
 */
export interface FeatureFlagRow {
  key: string;
  is_enabled?: boolean | null;
  metadata?: Record<string, unknown> | null;
}

/**
 * Número guardado em `metadata[field]`, ou `fallback` quando a flag não existe,
 * o campo está ausente, não é numérico, não é finito ou é <= 0.
 */
export function readNumericFlag(
  rows: readonly FeatureFlagRow[] | null | undefined,
  key: string,
  field: string,
  fallback: number,
): number {
  const row = rows?.find((candidate) => candidate.key === key);
  const raw = row?.metadata?.[field];
  const parsed = typeof raw === "string" ? Number(raw) : raw;

  if (typeof parsed !== "number" || !Number.isFinite(parsed) || parsed <= 0) {
    return fallback;
  }
  return parsed;
}

/**
 * `true` só quando a flag existe **e** está ligada. Flag ausente conta como
 * desligada — é o que vale para capacidade que custa dinheiro: só liga quando
 * alguém ligou de propósito.
 */
export function isFlagEnabled(
  rows: readonly FeatureFlagRow[] | null | undefined,
  key: string,
): boolean {
  return rows?.find((candidate) => candidate.key === key)?.is_enabled === true;
}

/** `true` só quando a flag existe e está desligada — flag ausente não desliga nada. */
export function isFlagDisabled(
  rows: readonly FeatureFlagRow[] | null | undefined,
  key: string,
): boolean {
  const row = rows?.find((candidate) => candidate.key === key);
  return row ? row.is_enabled === false : false;
}
