/**
 * Regras de geobloqueio (painel de Seguranca) aplicadas no servidor.
 *
 * O painel `GeoBlockingPanel` grava em `public.geo_blocking_settings` (modo) e
 * `public.geo_blocking_rules` (pais + `allow`/`block`). Antes desta camada nada
 * no servidor lia essas tabelas: a tela dizia "usuarios deste pais nao poderao
 * mais fazer login" mas o login seguia permitido. Este modulo e a decisao pura,
 * sem I/O, para poder ser testada isolada.
 *
 * Regras de seguranca que valem aqui:
 * - `block` vence `allow` do mesmo pais.
 * - Modo `whitelist` sem nenhuma regra `allow` ativa **nao** bloqueia: painel
 *   recem-instalado, sem regra nenhuma, nao pode trancar todo mundo fora.
 * - Comparacao de pais e sempre em maiusculas (ISO 3166-1 alpha-2).
 */

export interface GeoRegraAvancada {
  country_code: string;
  rule_type: string;
  is_active?: boolean | null;
}

export interface GeoConfiguracaoAvancada {
  mode?: string | null;
  default_action?: string | null;
}

export interface DecisaoGeobloqueio {
  bloquear: boolean;
  /** Texto curto da causa, so quando `bloquear` e true. */
  motivo?: string;
}

export interface EntradaGeobloqueio {
  /** Linha de `geo_blocking_settings` (pode nao existir). */
  configuracao: GeoConfiguracaoAvancada | null;
  /** Linhas de `geo_blocking_rules` (qualquer estado; filtra aqui). */
  regras: GeoRegraAvancada[];
  /** Pais da requisicao em ISO alpha-2 (ex.: "BR"). */
  pais: string;
}

export function decidirGeobloqueio(
  { configuracao, regras, pais }: EntradaGeobloqueio,
): DecisaoGeobloqueio {
  const alvo = (pais || "").trim().toUpperCase();
  if (!/^[A-Z]{2}$/.test(alvo)) return { bloquear: false };

  const ativas = (regras || []).filter((r) => r.is_active !== false);
  const bloqueados = new Set(
    ativas.filter((r) => r.rule_type === "block").map((r) =>
      r.country_code.toUpperCase()
    ),
  );
  const permitidos = new Set(
    ativas.filter((r) => r.rule_type === "allow").map((r) =>
      r.country_code.toUpperCase()
    ),
  );

  if (bloqueados.has(alvo)) {
    return { bloquear: true, motivo: "pais na lista de bloqueio" };
  }

  const modo = configuracao?.mode === "blacklist" ? "blacklist" : "whitelist";
  if (modo === "whitelist" && permitidos.size > 0 && !permitidos.has(alvo)) {
    return { bloquear: true, motivo: "pais fora da lista de permissao" };
  }

  return { bloquear: false };
}
