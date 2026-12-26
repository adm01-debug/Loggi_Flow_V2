-- Desfaz 20261223180000: tira o destino do Estoki do barramento do Loggi.
-- Nao apaga evento nem entrega ja gravados (regra: nenhuma interacao some).
DELETE FROM public.evento_destinos WHERE nome = 'estoki.inbox';
