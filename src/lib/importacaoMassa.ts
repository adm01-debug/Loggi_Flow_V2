import { isFlagDisabled, type FeatureFlagRow } from "./featureFlagValue";

export const AVISO_IMPORTACAO_DESATIVADA =
  "Importação em massa desativada nas configurações. Nenhum arquivo será gravado até o administrador religar.";

export const AVISO_IMPORTACAO_CARREGANDO =
  "Verificando as configurações de importação. Tente novamente em instantes.";

export type EstadoImportacaoMassa = {
  /** `true` enquanto não se pode gravar: configurações carregando ou flag desligada. */
  bloqueada: boolean;
  /** Texto do aviso fixo na tela; vazio quando não há o que avisar. */
  banner: string;
  /** Texto do toast quando alguém tenta importar bloqueado; vazio quando liberado. */
  motivo: string;
};

/**
 * Decide se a tela de importação em massa pode gravar, lendo
 * `feature_flags.bulk_import_enabled`. Flag ausente não desliga nada
 * (mesma regra de `isFlagDisabled`); enquanto as flags carregam, bloqueia sem
 * mostrar banner, para não acusar desligamento que talvez não exista.
 */
export function estadoImportacaoMassa(
  flags: readonly FeatureFlagRow[] | null | undefined,
  carregandoFlags: boolean,
): EstadoImportacaoMassa {
  if (carregandoFlags) {
    return { bloqueada: true, banner: "", motivo: AVISO_IMPORTACAO_CARREGANDO };
  }
  if (isFlagDisabled(flags, "bulk_import_enabled")) {
    return {
      bloqueada: true,
      banner: AVISO_IMPORTACAO_DESATIVADA,
      motivo: AVISO_IMPORTACAO_DESATIVADA,
    };
  }
  return { bloqueada: false, banner: "", motivo: "" };
}
