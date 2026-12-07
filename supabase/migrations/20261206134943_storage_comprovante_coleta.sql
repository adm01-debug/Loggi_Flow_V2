-- `coletas.comprovante_coleta_url` existe desde a criacao da tabela e nenhum
-- arquivo chegava nela: nao havia tela de upload e, mesmo que houvesse, o bucket
-- `documents` so aceita INSERT/SELECT/UPDATE/DELETE em `entregas/` (migration
-- 20261125183109) ou na pasta do proprio usuario. Comprovante de coleta e
-- documento da operacao, nao do usuario: quem recebeu a carga precisa abrir o
-- que o motorista entregou. Estas quatro policies espelham as de `entregas/`,
-- trocando so o prefixo da pasta, e nada mais do bucket muda.
--
-- Sem isto o upload morre em RLS ("new row violates row-level security policy")
-- e o comprovante da coleta continua sem lugar para existir.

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
