-- Rollback de 20261229160000_corridas_loggi_lalamove (E284).
-- Apaga as funcoes, as tabelas e o destino. Corrida ja publicada continua na
-- outbox; o que se perde e o acompanhamento.
drop function if exists public.corrida_loggi_aplicar_status(text, uuid, uuid, text, text, timestamptz, text, text, numeric, text, jsonb);
drop function if exists public.corrida_loggi_publicar(uuid, numeric);
drop function if exists public.corrida_loggi_marcar_aguardando(uuid);
drop function if exists public.corrida_loggi_gravar(uuid, text, timestamptz, jsonb, numeric, text, integer, numeric, numeric, timestamptz, timestamptz, uuid, uuid, text, text, text);
delete from public.evento_destinos where nome = 'lalamove.inbox';
drop table if exists public.corridas_loggi_aviso_orfao;
drop table if exists public.corridas_loggi;
