-- Fretes que aparecem no rastreio da transportadora mas não têm pedido no
-- sistema: ficam registrados como pendência para a operação vincular ou criar
-- a entrega. A chave é o identificador do frete na transportadora (CT-e,
-- protocolo ou NF), então a mesma varredura pode rodar quantas vezes for
-- preciso sem duplicar a pendência.
CREATE TABLE IF NOT EXISTS public.fretes_sem_pedido (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  transportadora_id UUID REFERENCES public.transportadoras(id) ON DELETE CASCADE,
  chave TEXT NOT NULL,
  numero_cte TEXT,
  protocolo TEXT,
  nf TEXT,
  destinatario_documento TEXT,
  destinatario_nome TEXT,
  cidade TEXT,
  uf TEXT,
  ocorrido_em TIMESTAMP WITH TIME ZONE,
  sugestao_entrega_id UUID REFERENCES public.entregas(id) ON DELETE SET NULL,
  sugestao_motivo TEXT,
  status TEXT NOT NULL DEFAULT 'pendente' CHECK (status IN ('pendente', 'vinculado', 'ignorado')),
  entrega_id UUID REFERENCES public.entregas(id) ON DELETE SET NULL,
  observacao TEXT,
  primeira_deteccao TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  ultima_deteccao TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  resolvido_em TIMESTAMP WITH TIME ZONE,
  resolvido_por UUID REFERENCES auth.users(id),
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  UNIQUE (transportadora_id, chave)
);

CREATE INDEX IF NOT EXISTS idx_fretes_sem_pedido_pendentes
  ON public.fretes_sem_pedido (status, ultima_deteccao DESC)
  WHERE status = 'pendente';

COMMENT ON TABLE public.fretes_sem_pedido IS
  'Fretes vistos no rastreio das transportadoras sem entrega vinculada (etapa 054).';

ALTER TABLE public.fretes_sem_pedido ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Admins gerenciam fretes sem pedido" ON public.fretes_sem_pedido;
CREATE POLICY "Admins gerenciam fretes sem pedido" ON public.fretes_sem_pedido
  USING (public.has_role(auth.uid(), 'admin'::app_role))
  WITH CHECK (public.has_role(auth.uid(), 'admin'::app_role));

CREATE OR REPLACE FUNCTION public.set_fretes_sem_pedido_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_fretes_sem_pedido_updated_at ON public.fretes_sem_pedido;
CREATE TRIGGER trg_fretes_sem_pedido_updated_at
  BEFORE UPDATE ON public.fretes_sem_pedido
  FOR EACH ROW EXECUTE FUNCTION public.set_fretes_sem_pedido_updated_at();
