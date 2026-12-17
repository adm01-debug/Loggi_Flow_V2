/**
 * Tokens de densidade da UI.
 *
 * As variáveis existem em dois nomes porque o CSS as consome em lugares diferentes:
 * `--ui-padding` em `src/index.css` (`.p-4`, `.md:p-6`) e `--table-padding` /
 * `--density-font-size` em `src/components/ui/table.tsx` (`:40`, `:147`, `:179`).
 * Antes, a preferência do usuário escrevia `--ui-padding` e `--base-font-size` — e
 * `--base-font-size` não era lida por ninguém, enquanto as duas variáveis que a
 * tabela lê só eram escritas por `useDensity`, um hook sem nenhum consumidor. Logo a
 * escolha "Compacta/Confortável" não mudava a densidade das tabelas.
 */
export type Density = "compact" | "standard" | "comfortable";

export interface DensityTokens {
  /** Padding base, usado em `--ui-padding` e `--table-padding`. */
  padding: string;
  /** Tamanho de fonte da tabela, usado em `--density-font-size`. */
  fontSize: string;
  /** Padding vertical dos itens de navegação, usado em `--density-nav-item-padding`. */
  navItemPadding: string;
  /** Padding horizontal do shell, usado em `--density-shell-padding-x`. */
  shellPaddingX: string;
}

export function densityTokens(
  density: Density | string | undefined,
): DensityTokens {
  switch (density) {
    case "compact":
      return {
        padding: "0.5rem",
        fontSize: "0.8125rem",
        navItemPadding: "0.25rem",
        shellPaddingX: "0.75rem",
      };
    case "comfortable":
      return {
        padding: "1.5rem",
        fontSize: "0.9375rem",
        navItemPadding: "0.75rem",
        shellPaddingX: "1.5rem",
      };
    default:
      return {
        padding: "1rem",
        fontSize: "0.875rem",
        navItemPadding: "0.5rem",
        shellPaddingX: "1rem",
      };
  }
}

/** Nome da variável CSS → valor, na ordem em que a UI as consome. */
export function densityCssVars(
  density: Density | string | undefined,
): Record<string, string> {
  const { padding, fontSize, navItemPadding, shellPaddingX } =
    densityTokens(density);
  return {
    "--ui-padding": padding,
    "--table-padding": padding,
    "--density-font-size": fontSize,
    "--density-nav-item-padding": navItemPadding,
    "--density-shell-padding-x": shellPaddingX,
  };
}
