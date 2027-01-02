CREATE OR REPLACE FUNCTION public.ocorrencia_cobrar_prazo(p_limite integer DEFAULT 200)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE
  v_avisadas integer := 0;
  v_sem_alvo integer := 0;
  r record;
BEGIN
  FOR r IN
    SELECT o.id,
           o.tipo_ocorrencia,
           o.responsavel_id,
           o.entrega_id,
           o.coleta_id,
           o.prazo_em
      FROM public.ocorrencias o
     WHERE o.deleted_at IS NULL
       AND o.encerrada_em IS NULL
       AND o.resolvida IS NOT TRUE
       AND o.prazo_em IS NOT NULL
       AND o.prazo_em < now()
       AND (o.notificado_em IS NULL OR o.notificado_em < now() - interval '6 hours')
     ORDER BY o.prazo_em
     LIMIT GREATEST(COALESCE(p_limite, 200), 0)
  LOOP
    -- O aviso tem de SAIR. Se nao ha a quem avisar, nao se grava 'avisado':
    -- antes esta funcao so marcava notificado_em e o sistema dizia que avisou
    -- sem ter avisado ninguem.
    IF r.responsavel_id IS NULL THEN
      v_sem_alvo := v_sem_alvo + 1;
      CONTINUE;
    END IF;

    INSERT INTO public.notifications (user_id, title, message, type, action_url, metadata)
    VALUES (
      r.responsavel_id,
      'Ocorrencia com prazo estourado',
      format('A ocorrencia %s (%s) passou do prazo em %s. Abra e encerre com a solucao.',
             left(r.id::text, 8),
             coalesce(r.tipo_ocorrencia, 'sem tipo'),
             to_char(now() - r.prazo_em, 'DD "d" HH24 "h"')),
      'warning'::public.notification_type,
      '/ocorrencias/' || r.id::text,
      jsonb_build_object('ocorrencia_id', r.id,
                         'entrega_id', r.entrega_id,
                         'coleta_id', r.coleta_id,
                         'prazo_em', r.prazo_em,
                         'origem', 'e699')
    );

    -- So agora, com o aviso entregue na caixa da pessoa, marca que avisou.
    UPDATE public.ocorrencias o
       SET notificado_em = now(),
           avisos = o.avisos + 1
     WHERE o.id = r.id;
    v_avisadas := v_avisadas + 1;
  END LOOP;

  RETURN jsonb_build_object('avisadas', v_avisadas,
                            'sem_responsavel', v_sem_alvo,
                            'quando', now());
END;
$function$
