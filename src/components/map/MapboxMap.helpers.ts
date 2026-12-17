// Helpers de escape/validacao usados pelo MapboxMap e por mapboxMarkers.
export function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

/** Valida cor hexadecimal; retorna fallback se não casar (#3b82f6). */
export function safeColor(
  value: string | undefined | null,
  fallback = "#3b82f6",
): string {
  return /^#[0-9a-f]{3,8}$/i.test(value ?? "") ? (value as string) : fallback;
}
