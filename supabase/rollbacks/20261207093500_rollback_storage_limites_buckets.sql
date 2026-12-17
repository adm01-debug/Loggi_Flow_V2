-- Reverte 20261207093500: remove limite de tamanho e restricao de tipo de 'avatars' e 'documents'.
-- Atencao: reabre o envio de arquivo de qualquer tamanho e tipo nesses dois buckets.
UPDATE storage.buckets
   SET file_size_limit = NULL,
       allowed_mime_types = NULL
 WHERE id IN ('avatars', 'documents');
