# scripts/auditoria

Consolida os anexos da auditoria de `docs/audit/2026-12-05_auditoria_exaustiva/` em uma lista única de itens.

```
node scripts/auditoria/consolidar-itens.mjs \
  docs/audit/2026-12-05_auditoria_exaustiva \
  docs/audit/2026-12-14_o_que_falta/itens.csv \
  docs/audit/2026-12-14_o_que_falta/resumo.json
```

- Lê só markdown. Não toca banco, rede nem código.
- Pega toda tabela dos anexos A–I que tenha coluna de status (`Status` ou `Status reconferido`) e item (`Item planejado`, `Item`, `Funcionalidade` ou `Problema`). Pula as tabelas de resumo numérico.
- Cruza os IDs com o delta (`J_delta_pos_0512_parte_*.md`). O item marcado RESOLVIDO por algum commit posterior a 05/12 sai da lista de abertos; o marcado MELHOROU fica aberto, com a anotação.
- As 7 regressões entram como linhas fixas no próprio script. Fontes: `J_resumo_delta_ate_1412.md` e `G2_banco_producao_ao_vivo_1412.md`.
- A área sai do prefixo do ID (`UX-`, `RTE-`, `GMAPS-`, `FRONT-`, `DB-NEW`) e, sem prefixo conhecido, de palavras-chave. É uma classificação aproximada; a coluna `area` do CSV pode ser corrigida à mão.
- Não deduplica entre anexos: o mesmo defeito pode aparecer no relatório de 12-05 (A), numa ficha (B) e no catálogo (H). O ID e a coluna `anexo` permitem filtrar.
