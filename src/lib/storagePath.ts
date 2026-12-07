/**
 * Caminho de um objeto dentro do bucket, a partir da URL do Supabase Storage.
 *
 * O `ImageUploader` guarda apenas as URLs das fotos, e `useImageUpload.deleteImage`
 * precisa do caminho. Sem esta leitura a foto saía da lista e o arquivo ficava no
 * bucket para sempre — era o caso de `deleteImage`, que existia sem nenhum chamador.
 *
 * Todos os buckets do projeto são privados (migration 20260515134237), então a URL
 * normal é a assinada (`/object/sign/<bucket>/...?token=`); as outras formas ficam
 * aqui para URLs antigas gravadas antes disso.
 */
const FORMAS = ["sign", "public", "authenticated"] as const;

export function pathDoStorage(
  url: string | null | undefined,
  bucket: string,
): string | null {
  if (!url || !bucket) return null;

  for (const forma of FORMAS) {
    const marcador = `/storage/v1/object/${forma}/${bucket}/`;
    const inicio = url.indexOf(marcador);
    if (inicio === -1) continue;

    const bruto = url.slice(inicio + marcador.length).split("?")[0];
    if (!bruto) return null;

    try {
      return decodeURIComponent(bruto);
    } catch {
      return bruto;
    }
  }

  return null;
}
