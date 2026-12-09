-- Reverte 20261207054500: volta DELETE/UPDATE abertos a qualquer logado nas pastas/bucket.
-- Atenção: reabre a remocao e a troca de arquivos de outros usuarios.
DROP POLICY IF EXISTS "Documents: coletas remocao" ON storage.objects;
CREATE POLICY "Documents: coletas remocao" ON storage.objects FOR DELETE TO authenticated
  USING (bucket_id = 'documents' AND (storage.foldername(name))[1] = 'coletas');
DROP POLICY IF EXISTS "Documents: entregas remocao" ON storage.objects;
CREATE POLICY "Documents: entregas remocao" ON storage.objects FOR DELETE TO authenticated
  USING (bucket_id = 'documents' AND (storage.foldername(name))[1] = 'entregas');
DROP POLICY IF EXISTS "Ocorrencias fotos: remocao autenticada" ON storage.objects;
CREATE POLICY "Ocorrencias fotos: remocao autenticada" ON storage.objects FOR DELETE TO authenticated
  USING (bucket_id = 'ocorrencias-fotos');
DROP POLICY IF EXISTS "Documents: coletas atualizacao" ON storage.objects;
CREATE POLICY "Documents: coletas atualizacao" ON storage.objects FOR UPDATE TO authenticated
  USING (bucket_id = 'documents' AND (storage.foldername(name))[1] = 'coletas')
  WITH CHECK (bucket_id = 'documents' AND (storage.foldername(name))[1] = 'coletas');
DROP POLICY IF EXISTS "Documents: entregas atualizacao" ON storage.objects;
CREATE POLICY "Documents: entregas atualizacao" ON storage.objects FOR UPDATE TO authenticated
  USING (bucket_id = 'documents' AND (storage.foldername(name))[1] = 'entregas')
  WITH CHECK (bucket_id = 'documents' AND (storage.foldername(name))[1] = 'entregas');
DROP POLICY IF EXISTS "Ocorrencias fotos: atualizacao autenticada" ON storage.objects;
CREATE POLICY "Ocorrencias fotos: atualizacao autenticada" ON storage.objects FOR UPDATE TO authenticated
  USING (bucket_id = 'ocorrencias-fotos') WITH CHECK (bucket_id = 'ocorrencias-fotos');
