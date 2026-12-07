import { useCallback } from "react";
import { FileText, Loader2, RefreshCw } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { useRenovarLinkDocumento } from "@/hooks/data/useRenovarLinkDocumento";
import { urlAssinadaExpirada } from "@/lib/storageUrl";

interface DocumentoLinkRenovavelProps {
  /** URL assinada guardada no registro. */
  url: string;
  /** Persiste a URL nova no registro; se lançar, o aviso de erro é exibido. */
  onRenovada: (novaUrl: string) => void | Promise<void>;
  texto?: string;
}

/**
 * Link de comprovante/NF que abre mesmo depois de a URL assinada expirar:
 * ao clicar num link vencido gera outra a partir do caminho no storage, grava
 * pelo `onRenovada` e abre. O botão "Renovar link" faz o mesmo sob demanda.
 */
export function DocumentoLinkRenovavel({
  url,
  onRenovada,
  texto = "Ver documento",
}: DocumentoLinkRenovavelProps) {
  const { renovar, isRenovando, erro } = useRenovarLinkDocumento();
  const expirado = urlAssinadaExpirada(url);

  const renovarEGravar = useCallback(async (): Promise<string | null> => {
    const nova = await renovar(url);
    if (!nova) return null;
    try {
      await onRenovada(nova);
    } catch (e) {
      toast.error(
        e instanceof Error ? e.message : "Erro ao salvar o link renovado.",
      );
      return null;
    }
    toast.success("Link renovado.");
    return nova;
  }, [renovar, url, onRenovada]);

  const handleAbrir = async (e: React.MouseEvent<HTMLAnchorElement>) => {
    if (!urlAssinadaExpirada(url)) return;
    e.preventDefault();
    const nova = await renovarEGravar();
    if (nova) window.open(nova, "_blank", "noopener,noreferrer");
  };

  return (
    <div className="flex flex-col gap-1 flex-1 min-w-0">
      <div className="flex items-center gap-2">
        <FileText className="w-4 h-4 text-primary flex-shrink-0" />
        <a
          href={url}
          target="_blank"
          rel="noopener noreferrer"
          onClick={handleAbrir}
          className="text-xs text-primary underline truncate flex-1"
        >
          {texto}
        </a>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          className="h-6 px-2 gap-1 text-xs"
          disabled={isRenovando}
          onClick={() => void renovarEGravar()}
        >
          {isRenovando ? (
            <Loader2 className="w-3 h-3 animate-spin" />
          ) : (
            <RefreshCw className="w-3 h-3" />
          )}
          Renovar link
        </Button>
      </div>
      {expirado && !isRenovando && !erro && (
        <p className="text-xs text-warning">
          Link expirado — será renovado ao abrir.
        </p>
      )}
      {erro && (
        <p role="alert" className="text-xs text-destructive">
          {erro}
        </p>
      )}
    </div>
  );
}
