/**
 * Formatos e tetos do contrato de cotacao, num modulo que NAO importa
 * `_shared/logger.ts`.
 *
 * Motivo medido: `scripts/contracts/gen-openapi.mjs:52` importa todo
 * `supabase/functions/<fn>/contract.ts` com o Node em modo strip-only, e
 * `_shared/logger.ts:3` declara `export enum LogLevel`, que esse modo recusa
 * (`ERR_UNSUPPORTED_TYPESCRIPT_SYNTAX`). Enquanto o `contract.ts` importava
 * `./contrato.ts` (que importa o logger), `npm run openapi:check` e
 * `openapi:gen` quebravam com crash. Aqui a constante tem um dono so: o
 * `contrato.ts` reexporta daqui, entao nao ha duas copias do mesmo `500` nem
 * do mesmo `/^\d{5}-\d{3}$/`.
 */
export const CEP = /^\d{5}-\d{3}$/;
export const DATA_ISO = /^\d{4}-\d{2}-\d{2}$/;
export const MAX_VOLUMES = 500;

/** Recusa data que casa com o formato mas nao existe no calendario (02-30). */
export function dataExiste(valor: string): boolean {
  const data = new Date(`${valor}T00:00:00Z`);
  return (
    !Number.isNaN(data.getTime()) && data.toISOString().slice(0, 10) === valor
  );
}
