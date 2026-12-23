#!/usr/bin/env bash
# Decisao de build da Vercel: constroi so producao (main).
#
# Motivo: em 14/12 a conta estourou a cota de deploys e a Vercel passou a
# responder "Deployment was blocked" em todo push, com o deploy de producao
# PAUSADO (site em 503). Cada push de cada agente gerava um preview, entao
# preview de PR e o que consome a cota; producao precisa continuar subindo.
#
# Contrato da Vercel: exit 0 = pular o build, exit diferente de 0 = construir.
set -euo pipefail

# Mudanca so de documentacao (docs/ e arquivos .md) ou do grafo (graphify-out/) nao muda o site: pula o build.
# Compara com o ultimo deploy que deu certo; se esse commit nao estiver no clone
# raso da Vercel, compara com o commit anterior. Erro no git cai para as regras abaixo.
P="${VERCEL_GIT_PREVIOUS_SHA:-}"
git cat-file -e "$P" 2>/dev/null || P="HEAD^"
if git diff --quiet "$P" -- ':!docs' ':!*.md' ':!graphify-out'; then
  exit 0
fi

if [ "${VERCEL_ENV:-}" = "production" ]; then
  exit 1
fi

exit 0
