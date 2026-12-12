CREATE POLICY "Documents: coletas upload"
  ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (
    bucket_id = 'documents' AND (storage.foldername(name))[1] = 'coletas'
  );

CREATE POLICY "Documents: coletas leitura"
  ON storage.objects FOR SELECT TO authenticated
  USING (
    bucket_id = 'documents' AND (storage.foldername(name))[1] = 'coletas'
  );

CREATE POLICY "Documents: coletas atualizacao"
  ON storage.objects FOR UPDATE TO authenticated
  USING (
    bucket_id = 'documents' AND (storage.foldername(name))[1] = 'coletas'
  )
  WITH CHECK (
    bucket_id = 'documents' AND (storage.foldername(name))[1] = 'coletas'
  );

CREATE POLICY "Documents: coletas remocao"
  ON storage.objects FOR DELETE TO authenticated
  USING (
    bucket_id = 'documents' AND (storage.foldername(name))[1] = 'coletas'
  );
