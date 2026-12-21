/**
 * Tipo unico de uma edge function (etapa 033).
 *
 * Antes desta etapa cada `index.ts` subia o servidor no topo do modulo
 * (`Deno.serve(...)` na ultima linha), entao **nenhum deles podia ser
 * importado**: o teste de contrato subia um servidor de verdade e falava HTTP
 * consigo mesmo. Aqui o handler e um valor exportado e o `serve` so acontece
 * quando o arquivo roda como programa (`import.meta.main`).
 *
 * ```ts
 * export const handler: Edge = withContract(...);
 * if (import.meta.main) Deno.serve(handler);
 * ```
 *
 * A migracao e feita funcao a funcao (fases 3 a 6): o tipo existe desde ja para
 * que a funcao migrada e o consumidor novo nao combinem o nome de forma
 * diferente.
 */

export type Edge = (req: Request, info?: Deno.ServeHandlerInfo) => Promise<Response>;

/** `true` quando o modulo esta rodando como programa (e nao por `import`). */
export function eProgramaPrincipal(): boolean {
  return import.meta.main;
}