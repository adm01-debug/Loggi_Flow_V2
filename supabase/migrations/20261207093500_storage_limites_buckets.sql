-- Storage: limite de tamanho e tipos permitidos nos buckets 'avatars' e 'documents'.
-- Banco vivo (2026-12-07): so 'ocorrencias-fotos' tinha limite (5 MB, imagens); 'avatars' e
-- 'documents' estavam com file_size_limit e allowed_mime_types NULL, isto e, qualquer
-- usuario logado com permissao de INSERT podia enviar arquivo de qualquer tamanho e tipo
-- (executavel, HTML, video). O limite valido para o front passa a valer tambem no servidor.
--
-- Os limites ficam COM FOLGA sobre o que o front ja envia (nunca mais restritivos):
--  * avatars: o unico envio e Profile.tsx -> useImageUpload('avatars'), que redimensiona para
--    1200 px e regrava como JPEG (image/jpeg, qualidade 0.85, bem abaixo de 1 MB). Limite 5 MB
--    e tipos de imagem, igual ao bucket 'ocorrencias-fotos'.
--  * documents: PickupReceiptUpload, NfAnexoUpload e DeliveryReceiptUpload aceitam image/* ou
--    PDF SEM validar tamanho e SEM redimensionar (foto de camera direto); useDocumentUpload
--    (DocumentUploadField/Envios) valida 10 MB e PDF/JPEG/PNG/WebP. Limite 20 MB cobre o maior
--    dos dois com folga; tipos: PDF e imagens comuns, incluindo HEIC/HEIF (foto de iPhone) e AVIF (foto de Android novo).
--    SVG, BMP e TIFF (que image/* deixaria passar) ficam de fora de proposito: a UI so promete
--    "JPG, PNG ou PDF" e SVG pode carregar script.
--
-- Nao altera policies nem objetos existentes (limite so vale para novos uploads). Idempotente.
UPDATE storage.buckets
   SET file_size_limit = 5242880, -- 5 MB
       allowed_mime_types = ARRAY['image/jpeg', 'image/png', 'image/webp', 'image/gif']
 WHERE id = 'avatars';

UPDATE storage.buckets
   SET file_size_limit = 20971520, -- 20 MB
       allowed_mime_types = ARRAY[
         'application/pdf',
         'image/jpeg', 'image/png', 'image/webp', 'image/gif',
         'image/heic', 'image/heif', 'image/avif'
       ]
 WHERE id = 'documents';
