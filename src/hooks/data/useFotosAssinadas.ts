import { useQueries } from "@tanstack/react-query";
import { useImageUpload } from "@/hooks/data/useImageUpload";
import { pathDoStorage } from "@/lib/storagePath";

const TTL_SEGUNDOS = 10 * 60;
const RENOVAR_APOS_MS = 8 * 60 * 1000;

/**
 * URL para exibir cada foto gravada no registro: a gravada vence, então assina
 * de novo a partir do caminho no storage, sem regravar o banco.
 * `null` enquanto assina; se a assinatura falhar, devolve a URL gravada.
 */
export function useFotosAssinadas(
  urls: string[],
  bucket: string,
): (string | null)[] {
  const { refreshSignedUrl } = useImageUpload(bucket);
  const consultas = useQueries({
    queries: urls.map((url) => {
      const path = pathDoStorage(url, bucket);
      return {
        queryKey: ["foto-assinada", bucket, path ?? url],
        queryFn: async () => {
          if (!path) return url;
          const nova = await refreshSignedUrl(path, TTL_SEGUNDOS);
          if (!nova) throw new Error("Falha ao gerar URL assinada");
          return nova;
        },
        staleTime: RENOVAR_APOS_MS,
        refetchInterval: RENOVAR_APOS_MS,
        refetchOnWindowFocus: true,
        gcTime: 0,
        // Sem rede a consulta precisa falhar (e cair na URL gravada), não pausar.
        networkMode: "always" as const,
      };
    }),
  });
  return urls.map(
    (url, i) => consultas[i].data ?? (consultas[i].isError ? url : null),
  );
}
