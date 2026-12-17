import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Paperclip, Loader2, Check } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { getSignedDocumentUrl } from "@/services/api/storageService";
import { toast } from "sonner";

const UM_ANO_EM_SEGUNDOS = 60 * 60 * 24 * 365;

interface NfAnexoUploadProps {
  coletaId: string;
  /** Recebe a URL assinada do arquivo que acabou de subir. */
  onUploaded: (url: string) => void;
}

/**
 * Anexo da NF do fornecedor na conferência de recebimento.
 *
 * `coletas.nf_anexo_url` (text, nullable) existe desde a migration
 * 20251215123841 e não tinha nenhuma tela: a nota chegava em papel e o arquivo
 * ficava fora do sistema. A pasta tem de ser `entregas/` — as únicas policies
 * de INSERT/SELECT do bucket privado `documents` exigem
 * `foldername[1] = 'entregas'` (migration 20261125183109); o id da coleta vai
 * no nome do arquivo.
 */
export function NfAnexoUpload({ coletaId, onUploaded }: NfAnexoUploadProps) {
  const [enviando, setEnviando] = useState(false);
  const [nomeArquivo, setNomeArquivo] = useState<string | null>(null);

  const handleFile = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    const isImage = file.type.startsWith("image/");
    const isPDF = file.type === "application/pdf";
    if (!isImage && !isPDF) {
      toast.error("Apenas imagens (JPG, PNG) ou PDFs são permitidos");
      return;
    }

    setEnviando(true);
    try {
      const ext = file.name.split(".").pop();
      const caminho = `entregas/coleta_${coletaId}_${Date.now()}.${ext}`;
      const { error } = await supabase.storage
        .from("documents")
        .upload(caminho, file);
      if (error) throw error;
      // `documents` é bucket privado: URL pública responde 400 e o anexo nunca
      // abriria depois de gravado.
      const url = await getSignedDocumentUrl(caminho, UM_ANO_EM_SEGUNDOS);
      if (!url) throw new Error("Falha ao gerar URL do anexo da NF");
      setNomeArquivo(file.name);
      onUploaded(url);
      toast.success("NF anexada");
    } catch (e) {
      toast.error(
        `Erro ao anexar a NF: ${e instanceof Error ? e.message : "desconhecido"}`,
      );
    } finally {
      setEnviando(false);
    }
  };

  return (
    <div className="flex items-center gap-3">
      <input
        id="nf-anexo-input"
        type="file"
        accept="image/*,application/pdf"
        onChange={handleFile}
        disabled={enviando}
        className="hidden"
      />
      <Button
        type="button"
        variant="outline"
        disabled={enviando}
        onClick={() => document.getElementById("nf-anexo-input")?.click()}
        className="h-12 rounded-2xl font-black uppercase text-[10px] tracking-widest"
      >
        {enviando ? (
          <Loader2 className="w-4 h-4 mr-2 animate-spin" />
        ) : (
          <Paperclip className="w-4 h-4 mr-2" />
        )}
        {nomeArquivo ? "Trocar arquivo da NF" : "Anexar arquivo da NF"}
      </Button>
      {nomeArquivo && (
        <span className="flex items-center gap-2 text-[11px] font-bold text-success truncate">
          <Check className="w-4 h-4" />
          {nomeArquivo}
        </span>
      )}
    </div>
  );
}
