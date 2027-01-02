CREATE OR REPLACE FUNCTION public.corrida_loggi_marcar_aguardando(p_loggi_corrida_id uuid)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
  -- Sem guarda de papel de proposito: esta funcao nao libera nada, so poe a
  -- corrida na fila de aprovacao. Chamada por corrida_loggi_publicar, que e
  -- o caminho de quem pede a corrida. Quem libera e corrida_loggi_aprovar.
  -- Com guarda aqui, o solicitante comum via erro de permissao em vez de
  -- aguardando_aprovacao, e a espera podia ser pulada chamando a publicacao
  -- por outro caminho.
  update public.corridas_loggi
     set situacao = 'aguardando_aprovacao',
         atualizado_registro_em = now()
   where loggi_corrida_id = p_loggi_corrida_id
     and situacao not in ('entregue', 'devolvida');
end;
$function$
