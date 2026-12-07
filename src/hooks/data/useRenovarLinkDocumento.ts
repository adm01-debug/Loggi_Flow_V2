import { useCallback, useState } from "react";
import { extrairCaminhoStorage } from "@/lib/storageUrl";
import { getSignedDocumentUrl } from "@/services/api/storageService";

const UM_ANO_EM_SEGUNDOS = 60 * 60 * 24 * 365;
const BUCKET_DOCUMENTOS = "documents";

/**
 * Regenera a URL assinada de um comprovante/NF a partir do caminho do arquivo
 * guardado na URL antiga (a coluna só tem a URL; o arquivo segue no storage).
 *
 * Não grava nada: devolve a URL nova e quem usa o hook persiste no registro
 * (no `onChange` do `DocumentUploadField`, ou com `.update(...)` +
 * `assertGravou` na tela dona da coluna).
 */
export function useRenovarLinkDocumento() {
  const [isRenovando, setIsRenovando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  const renovar = useCallback(
    async (urlAntiga: string): Promise<string | null> => {
      setErro(null);
      const origem = extrairCaminhoStorage(urlAntiga);
      if (!origem || origem.bucket !== BUCKET_DOCUMENTOS) {
        setErro("Não foi possível identificar o arquivo deste link.");
        return null;
      }
      setIsRenovando(true);
      try {
        const nova = await getSignedDocumentUrl(
          origem.path,
          UM_ANO_EM_SEGUNDOS,
        );
        if (!nova) {
          setErro("Não foi possível renovar o link. O arquivo ainda existe?");
          return null;
        }
        return nova;
      } catch {
        setErro("Erro ao renovar o link do documento.");
        return null;
      } finally {
        setIsRenovando(false);
      }
    },
    [],
  );

  return { renovar, isRenovando, erro };
}
