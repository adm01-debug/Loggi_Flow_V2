# 1.7 — API pública REST

- **Origem**: seção 1 (AUSENTE) da auditoria 2026-11-20.
- **O que falta**: supabase/functions/public-api; endpoints /api/entregas, /api/coletas…
- **Estado real**: AUSENTE — verificar se ainda inexiste em main.
- **Status**: RESOLVIDO (doc 2026-12-02) — o plano diz que a API é interna; criar API pública segue com o dono
- **Evidência (2026-11-29)**: Conferido por mim. Não há supabase/functions/public-api nem pasta api/. vercel.json:3-5 só tem o rewrite SPA /(.*) -> /index.html. src/pages/APIDocumentation.tsx (PR #269, 1e567d5) lista 16 paths /functions/v1/...; conferi um a um e todos existem em supabase/functions/. A base é resolvida de VITE_SUPABASE_URL (:184-185) e o grep por 'loggi-flow.com', 'swagger' ou '/api/' na página volta vazio. A rota /api-docs existe só para admin (src/App.tsx:165), então CHANGELOG.md:85 'API Documentation (/api-docs)' descreve uma página real. DOCUMENTATION.md:447 aponta a pendência. Ainda promete: docs/PLANO_MELHORIAS_2026.md:71 ('✅ 6.4 Documentação de API Pública ... 10 endpoints'). O docs/CHANGELOG.md citado no item não existe mais.
- **Falta (2026-11-29)**: 1) Corrigir docs/PLANO_MELHORIAS_2026.md:71: a página documenta 16 edge functions internas com JWT, não uma API pública de 10 endpoints. 2) Decisão do dono: haverá API REST pública para terceiros (/api/entregas, /api/coletas)? Se sim, a function public-api precisa ser criada do zero.

## Execução (2026-12-02) — item 1 RESOLVIDO

`docs/PLANO_MELHORIAS_2026.md` dizia "✅ 6.4 Documentação de API Pública (`APIDocumentation.tsx` com 10
endpoints documentados)". Medido com `grep -c "path:" src/pages/APIDocumentation.tsx`: são **16** edge
functions documentadas, todas exigindo JWT do próprio app ou `x-internal-secret` — não há versionamento,
chave de parceiro nem contrato estável, e as rotas `/api/entregas` e `/api/coletas` não existem. O item
agora diz "API **interna**" com essa medição e remete a esta ficha.

**Falta (do dono)**: item 2 — decidir se haverá API REST pública para terceiros. Se sim, a function
`public-api` precisa ser criada do zero (autenticação por chave, rate limit por parceiro, versionamento).
