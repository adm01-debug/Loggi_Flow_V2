-- Reverte 20261206134943: a pasta `coletas/` do bucket `documents` volta a nao
-- ter policy nenhuma.
-- Consequencia esperada: o upload do comprovante de coleta volta a falhar em
-- RLS e os comprovantes ja enviados deixam de ser lidos pelo app (as URLs
-- assinadas ja geradas continuam abrindo ate expirar).
DROP POLICY IF EXISTS "Documents: coletas upload" ON storage.objects;
DROP POLICY IF EXISTS "Documents: coletas leitura" ON storage.objects;
DROP POLICY IF EXISTS "Documents: coletas atualizacao" ON storage.objects;
DROP POLICY IF EXISTS "Documents: coletas remocao" ON storage.objects;
