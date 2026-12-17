/**
 * Setup do projeto de contratos: so instala o shim de `Deno`.
 *
 * Nada mais aqui de proposito. Stub de `fetch` ou de Supabase no setup global
 * faria teste passar sem exercitar a funcao; cada teste de contrato monta o
 * proprio dublê.
 */
import "./denoShim.ts";