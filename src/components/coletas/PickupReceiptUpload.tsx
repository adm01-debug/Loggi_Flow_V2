import { useState } from "react";
import { Camera, Eye, FileText, Loader2, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { getSignedDocumentUrl } from "@/services/api/storageService";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { assertGravou } from "@/lib/conflitoVersao";

interface PickupReceiptUploadProps {
  coletaId: string;
  currentUrl?: string | null;
  onUploadSuccess?: () => void | Promise<void>;
}

/**
 * Comprovante da coleta. `coletas.comprovante_coleta_url` existe desde a
 * criacao da tabela e nenhuma tela escrevia nela: o arquivo que o motorista
 * recebe no fornecedor nao tinha onde ser guardado. Espelha o fluxo de
 * `DeliveryReceiptUpload` (bucket privado `documents`, URL assinada), na pasta
 * `coletas/` liberada pela migration 20261206134943.
 */
export function PickupReceiptUpload({
  coletaId,
  currentUrl,
  onUploadSuccess,
}: PickupReceiptUploadProps) {
  const [enviando, setEnviando] = useState(false);
  const [arquivo, setArquivo] = useState<string | null>(currentUrl ?? null);

  const enviar = async (evento: React.ChangeEvent<HTMLInputElement>) => {
    const file = evento.target.files?.[0];
    if (!file) return;

    const ehImagem = file.type.startsWith("image/");
    const ehPdf = file.type === "application/pdf";
    if (!ehImagem && !ehPdf) {
      toast.error("Apenas imagens (JPG, PNG) ou PDF são aceitos");
      return;
    }

    setEnviando(true);
    try {
      const extensao = file.name.split(".").pop();
      const caminho = `coletas/${coletaId}_${Date.now()}.${extensao}`;

      const { error: erroUpload } = await supabase.storage
        .from("documents")
        .upload(caminho, file);
      if (erroUpload) throw erroUpload;

      // Bucket privado: `getPublicUrl` devolve URL que responde 400.
      const url = await getSignedDocumentUrl(caminho, 60 * 60 * 24 * 365);
      if (!url) throw new Error("Falha ao gerar URL do comprovante");

      const { error: erroUpdate, count } = await supabase
        .from("coletas")
        .update({ comprovante_coleta_url: url }, { count: "exact" })
        .eq("id", coletaId);
      if (erroUpdate) throw erroUpdate;
      assertGravou(count, "Anexar o comprovante da coleta");

      setArquivo(url);
      toast.success("Comprovante da coleta anexado.");
      await onUploadSuccess?.();
    } catch (erro: unknown) {
      toast.error(
        "Falha ao anexar o comprovante: " +
          (erro instanceof Error ? erro.message : String(erro)),
      );
    } finally {
      setEnviando(false);
      // Permite reenviar o mesmo arquivo depois de uma falha.
      evento.target.value = "";
    }
  };

  const remover = async () => {
    const { error, count } = await supabase
      .from("coletas")
      .update({ comprovante_coleta_url: null }, { count: "exact" })
      .eq("id", coletaId);
    if (error) {
      toast.error("Erro ao remover o comprovante: " + error.message);
      return;
    }
    try {
      assertGravou(count, "Remover o comprovante da coleta");
    } catch (erro: unknown) {
      toast.error(
        "Erro ao remover o comprovante: " +
          (erro instanceof Error ? erro.message : String(erro)),
      );
      return;
    }
    setArquivo(null);
    toast.success("Comprovante removido.");
    await onUploadSuccess?.();
  };

  if (arquivo) {
    return (
      <div className="space-y-3">
        <div className="flex items-center gap-3 p-4 rounded-2xl bg-white/5 border border-white/5">
          <div className="p-2 rounded-xl bg-primary/10">
            <FileText className="w-4 h-4 text-primary" />
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-[8px] font-black text-white/30 uppercase tracking-[0.2em]">
              Comprovante da Coleta
            </p>
            <p className="text-[10px] font-black text-white uppercase tracking-widest">
              Arquivo anexado
            </p>
          </div>
          <Button
            size="sm"
            variant="secondary"
            className="rounded-xl font-black text-[10px] uppercase tracking-widest gap-2"
            asChild
          >
            <a href={arquivo} target="_blank" rel="noopener noreferrer">
              <Eye className="w-3.5 h-3.5" /> Abrir
            </a>
          </Button>
          <Button
            size="sm"
            variant="destructive"
            className="rounded-xl font-black text-[10px] uppercase tracking-widest gap-2"
            onClick={() => {
              void remover();
            }}
          >
            <X className="w-3.5 h-3.5" /> Remover
          </Button>
        </div>
      </div>
    );
  }

  return (
    <label
      className={cn(
        "flex flex-col items-center justify-center w-full py-8 rounded-xl border-2 border-dashed transition-all cursor-pointer",
        enviando
          ? "bg-muted animate-pulse border-muted-foreground/20"
          : "bg-primary/5 border-primary/20 hover:bg-primary/10 hover:border-primary/40",
      )}
    >
      {enviando ? (
        <>
          <Loader2 className="w-8 h-8 animate-spin text-primary mb-2" />
          <span className="text-xs font-medium text-muted-foreground">
            Enviando...
          </span>
        </>
      ) : (
        <>
          <div className="p-3 rounded-full bg-primary/10 mb-2">
            <Camera className="w-6 h-6 text-primary" />
          </div>
          <span className="text-xs font-bold text-primary uppercase tracking-wider">
            Anexar Comprovante da Coleta
          </span>
          <span className="text-[10px] text-muted-foreground mt-1">
            JPG, PNG ou PDF
          </span>
        </>
      )}
      <input
        type="file"
        className="hidden"
        aria-label="Comprovante da coleta"
        onChange={(e) => {
          void enviar(e);
        }}
        disabled={enviando}
        accept="image/*,application/pdf"
      />
    </label>
  );
}
