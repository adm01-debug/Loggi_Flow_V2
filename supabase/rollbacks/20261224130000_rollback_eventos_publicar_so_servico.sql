-- Rollback de 20261224130000_eventos_publicar_so_servico.sql.
-- Volta a permissao ao que o modelo 0.20.1 do kit define.
grant execute on function public.eventos_publicar(text, text, jsonb, jsonb, text, integer) to authenticated, service_role;
