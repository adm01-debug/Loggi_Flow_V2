/**
 * Dicionário canônico de eventos de rastreio Rodonaves (RTE).
 *
 * Mora em `supabase/functions/_shared` porque o rastreio é normalizado no edge
 * (`rodonaves-api`, ação `sync-tracking`); o front consome o mesmo dicionário
 * por `src/lib/rodonaves/eventCodes.ts`, que reexporta este arquivo. Duas
 * cópias divergiriam com o tempo.
 */
export * from "../../../supabase/functions/_shared/rodonaves-events";