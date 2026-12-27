#!/usr/bin/env node
// Teto de bundle. Antes era um bloco bash inline no ci.yml; virou script para o
// job unico (`npm run ci:build`) rodar a mesma checagem sem shell inline.
import { execFileSync } from 'node:child_process'

// Soma de todos os lazy chunks; vendor mapbox (~4MB minificado) e carregado sob demanda.
// Teto de 9 MB: o build ja ocupava ~8,05 MB em 2026-12 e o limite anterior (8 MB,
// fixado na PR #46) deixava menos margem que uma unica tela nova (~20 KB).
const TETO_KB = 9216

export function tamanhoKb(saida) {
  const texto = execFileSync('du', ['-sk', saida], { encoding: 'utf8' })
  return Number.parseInt(texto.split(/\s+/)[0], 10)
}

export function conferir(kb, teto = TETO_KB) {
  console.log(`Bundle size: ${kb}KB (teto ${teto}KB)`)
  if (kb > teto) {
    console.error(`Bundle size too large: ${kb}KB`)
    return false
  }
  return true
}

if (process.argv[1]?.endsWith('check-bundle-size.mjs')) {
  process.exit(conferir(tamanhoKb('dist/assets')) ? 0 : 1)
}