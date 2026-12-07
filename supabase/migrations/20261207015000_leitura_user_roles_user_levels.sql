-- SECURITY DEFINER justificado: nenhuma funcao nova; as policies usam has_role (DEFINER ja existente, ADR 0014).
-- Duas tabelas de `public` tinham SELECT so "da propria linha" e duas telas liam
-- o conjunto inteiro, entao liam um recorte de 1 linha sem erro nenhum.
-- Medido no banco vivo em 2026-12-07 com `set local role authenticated` + claim `sub`:
--
--   tabela        total  admin ve  usuario comum ve
--   user_roles      9       1             1
--   user_levels     7       1             1
--
-- 1) user_roles: `src/pages/GerenciamentoUsuarios.tsx:97` le todos os papeis para
--    montar a lista de usuarios (a pagina so abre para admin). Admin enxergava
--    apenas o proprio papel, entao a tela mostrava o papel errado para 8 em cada 9
--    pessoas. Policy de SELECT para admin, via has_role (SECURITY DEFINER, ADR-0014).
--    Usuario comum continua vendo so o proprio papel ("Users can view their own roles").
--
-- 2) user_levels: gamificacao e de equipe por desenho. `public.get_leaderboard`
--    (SECURITY DEFINER) ja devolve xp, nivel, moedas e streak de todos a qualquer
--    logado; a policy "Ranks visiveis a usuarios autenticados" de `user_ranks` e
--    `USING true` pelo mesmo motivo. Mas `src/pages/Ranking.tsx:111` complementa a
--    lista com `last_activity_date` e o rank de cada colega direto da tabela, e
--    `src/pages/Relatorios.tsx` le o Top 5 dela: ambos so conseguiam a propria
--    linha. Libera SELECT para authenticated. Escrita nao muda: continua so por
--    "Strict insert user levels" e pelas funcoes de gamificacao.
CREATE POLICY "User roles: leitura admin"
  ON public.user_roles FOR SELECT TO authenticated
  USING (has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "User levels: leitura da equipe"
  ON public.user_levels FOR SELECT TO authenticated
  USING (true);
