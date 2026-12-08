-- Auditoria de storage (2026-12-07, banco vivo): DELETE e UPDATE em storage.objects
-- das pastas documents/coletas, documents/entregas e do bucket ocorrencias-fotos
-- valiam para QUALQUER usuario logado (qual so por bucket/pasta). Qualquer operador
-- podia apagar ou sobrescrever o comprovante ou a foto de outro.
-- Agora: so quem enviou o objeto (owner_id) ou um admin. INSERT e SELECT nao mudam.
DROP POLICY IF EXISTS "Documents: coletas remocao" ON storage.objects;
CREATE POLICY "Documents: coletas remocao" ON storage.objects
  FOR DELETE TO authenticated
  USING (
    bucket_id = 'documents' AND (storage.foldername(name))[1] = 'coletas'
    AND (owner_id = auth.uid()::text OR public.has_role(auth.uid(), 'admin'::public.app_role))
  );

DROP POLICY IF EXISTS "Documents: entregas remocao" ON storage.objects;
CREATE POLICY "Documents: entregas remocao" ON storage.objects
  FOR DELETE TO authenticated
  USING (
    bucket_id = 'documents' AND (storage.foldername(name))[1] = 'entregas'
    AND (owner_id = auth.uid()::text OR public.has_role(auth.uid(), 'admin'::public.app_role))
  );

DROP POLICY IF EXISTS "Ocorrencias fotos: remocao autenticada" ON storage.objects;
CREATE POLICY "Ocorrencias fotos: remocao autenticada" ON storage.objects
  FOR DELETE TO authenticated
  USING (
    bucket_id = 'ocorrencias-fotos'
    AND (owner_id = auth.uid()::text OR public.has_role(auth.uid(), 'admin'::public.app_role))
  );

DROP POLICY IF EXISTS "Documents: coletas atualizacao" ON storage.objects;
CREATE POLICY "Documents: coletas atualizacao" ON storage.objects
  FOR UPDATE TO authenticated
  USING (
    bucket_id = 'documents' AND (storage.foldername(name))[1] = 'coletas'
    AND (owner_id = auth.uid()::text OR public.has_role(auth.uid(), 'admin'::public.app_role))
  )
  WITH CHECK (bucket_id = 'documents' AND (storage.foldername(name))[1] = 'coletas');

DROP POLICY IF EXISTS "Documents: entregas atualizacao" ON storage.objects;
CREATE POLICY "Documents: entregas atualizacao" ON storage.objects
  FOR UPDATE TO authenticated
  USING (
    bucket_id = 'documents' AND (storage.foldername(name))[1] = 'entregas'
    AND (owner_id = auth.uid()::text OR public.has_role(auth.uid(), 'admin'::public.app_role))
  )
  WITH CHECK (bucket_id = 'documents' AND (storage.foldername(name))[1] = 'entregas');

DROP POLICY IF EXISTS "Ocorrencias fotos: atualizacao autenticada" ON storage.objects;
CREATE POLICY "Ocorrencias fotos: atualizacao autenticada" ON storage.objects
  FOR UPDATE TO authenticated
  USING (
    bucket_id = 'ocorrencias-fotos'
    AND (owner_id = auth.uid()::text OR public.has_role(auth.uid(), 'admin'::public.app_role))
  )
  WITH CHECK (bucket_id = 'ocorrencias-fotos');
