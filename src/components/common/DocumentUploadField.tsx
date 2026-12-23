import { useRef, useCallback } from "react";
import { Upload, X, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { DocumentoLinkRenovavel } from "@/components/common/DocumentoLinkRenovavel";
import { Progress } from "@/components/ui/progress";
import { useDocumentUpload } from "@/hooks/data/useDocumentUpload";
import { cn } from "@/lib/utils";
import { toast } from "sonner";

interface DocumentUploadFieldProps {
  /** Current file URL */
  value?: string | null;
  /** Callback when file is uploaded or removed */
  onChange: (url: string | null) => void | Promise<void>;
  /** Storage folder path */
  folder: string;
  /** Label text */
  label?: string;
  /** Accepted file types */
  accept?: string;
  className?: string;
}

function mensagemErro(e: unknown): string {
  if (e && typeof e === "object" && "message" in e) return String(e.message);
  return "Erro ao salvar o documento.";
}

/**
 * Reusable document upload field for comprovantes, NFs, etc.
 */
export function DocumentUploadField({
  value,
  onChange,
  folder,
  label = "Documento",
  accept = ".pdf,.jpg,.jpeg,.png",
  className,
}: DocumentUploadFieldProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const { upload, remove, isUploading, progress } = useDocumentUpload();

  const handleFileSelect = useCallback(
    async (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      if (!file) return;
      const url = await upload(file, folder);
      if (url) {
        try {
          await onChange(url);
        } catch (err) {
          toast.error(mensagemErro(err));
        }
      }
      // Reset input
      if (inputRef.current) inputRef.current.value = "";
    },
    [upload, folder, onChange],
  );

  const handleRemove = useCallback(async () => {
    if (value) {
      const removed = await remove(value);
      if (removed) {
        try {
          await onChange(null);
        } catch (err) {
          toast.error(mensagemErro(err));
        }
      }
    }
  }, [value, remove, onChange]);

  return (
    <div className={cn("space-y-2", className)}>
      <p className="text-sm font-medium text-foreground">{label}</p>

      {isUploading && (
        <div className="space-y-1">
          <div className="flex items-center gap-2 text-xs text-muted-foreground">
            <Loader2 className="w-3 h-3 animate-spin" />
            Enviando...
          </div>
          <Progress value={progress} className="h-1.5" />
        </div>
      )}

      {value ? (
        <div className="flex items-center gap-2 p-2 rounded-md border bg-muted/50">
          <DocumentoLinkRenovavel url={value} onRenovada={onChange} />
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="h-6 w-6"
            onClick={handleRemove}
            aria-label="Remover documento"
          >
            <X className="w-3 h-3" aria-hidden="true" />
          </Button>
        </div>
      ) : (
        !isUploading && (
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="gap-2"
            onClick={() => inputRef.current?.click()}
          >
            <Upload className="w-3 h-3" />
            Enviar {label}
          </Button>
        )
      )}

      <input
        ref={inputRef}
        type="file"
        accept={accept}
        onChange={handleFileSelect}
        className="hidden"
      />
    </div>
  );
}
