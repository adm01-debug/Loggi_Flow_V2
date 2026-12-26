import { useState, useRef } from "react";
import { Upload, X, Loader2, ZoomIn } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import { useImageUpload } from "@/hooks/data/useImageUpload";
import { useFotosAssinadas } from "@/hooks/data/useFotosAssinadas";
import { pathDoStorage } from "@/lib/storagePath";

interface ImageUploaderProps {
  images: string[];
  onImagesChange: (images: string[]) => void;
  maxImages?: number;
  disabled?: boolean;
  bucket?: string;
}

export function ImageUploader({
  images,
  onImagesChange,
  maxImages = 5,
  disabled = false,
  bucket = "ocorrencias-fotos",
}: ImageUploaderProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [previewImage, setPreviewImage] = useState<string | null>(null);
  const { uploadImage, deleteImage, uploading, progress } =
    useImageUpload(bucket);
  const assinadas = useFotosAssinadas(images, bucket);
  const previa = previewImage ? assinadas[images.indexOf(previewImage)] : null;

  const handleFileSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;

    const remainingSlots = maxImages - images.length;
    const filesToUpload = Array.from(files).slice(0, remainingSlots);

    const newUrls: string[] = [];
    for (const file of filesToUpload) {
      const result = await uploadImage(file);
      if (result) {
        newUrls.push(result.url);
      }
    }
    if (newUrls.length > 0) {
      onImagesChange([...images, ...newUrls]);
    }

    // Reset input
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  };

  const removeImage = async (index: number) => {
    const url = images[index];
    onImagesChange(images.filter((_, i) => i !== index));

    // Sem isto a foto so saia da lista e o arquivo ficava no bucket para
    // sempre: `deleteImage` existia no hook sem nenhum chamador.
    const path = pathDoStorage(url, bucket);
    if (path) await deleteImage(path);
  };

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-3">
        {images.map((url, index) => (
          <div
            key={index}
            className="relative group w-20 h-20 rounded-lg overflow-hidden border bg-muted"
          >
            {assinadas[index] ? (
              <img
                src={assinadas[index]}
                alt={`Foto ${index + 1}`}
                loading="lazy"
                className="w-full h-full object-cover"
              />
            ) : (
              <Skeleton
                role="status"
                aria-label={`Carregando foto ${index + 1}`}
                className="w-full h-full"
              />
            )}
            <div className="absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-1">
              <Button
                type="button"
                size="icon"
                variant="ghost"
                className="h-7 w-7 text-white hover:bg-white/20"
                aria-label={`Ampliar foto ${index + 1}`}
                disabled={!assinadas[index]}
                onClick={() => setPreviewImage(url)}
              >
                <ZoomIn className="h-4 w-4" />
              </Button>
              {!disabled && (
                <Button
                  type="button"
                  size="icon"
                  variant="ghost"
                  className="h-7 w-7 text-white hover:bg-red-500/50"
                  aria-label={`Remover foto ${index + 1}`}
                  onClick={() => void removeImage(index)}
                >
                  <X className="h-4 w-4" />
                </Button>
              )}
            </div>
          </div>
        ))}

        {!disabled && images.length < maxImages && (
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            disabled={uploading}
            className={cn(
              "w-20 h-20 rounded-lg border-2 border-dashed flex flex-col items-center justify-center gap-1 text-muted-foreground hover:border-primary hover:text-primary transition-colors",
              uploading && "opacity-50 cursor-not-allowed",
            )}
          >
            {uploading ? (
              <>
                <Loader2 className="h-5 w-5 animate-spin" />
                <span className="text-xs">{progress}%</span>
              </>
            ) : (
              <>
                <Upload className="h-5 w-5" />
                <span className="text-xs">Foto</span>
              </>
            )}
          </button>
        )}
      </div>

      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        multiple
        onChange={handleFileSelect}
        className="hidden"
        disabled={disabled || uploading}
      />

      {images.length > 0 && (
        <p className="text-xs text-muted-foreground">
          {images.length} de {maxImages} fotos
        </p>
      )}

      {/* Etapa 078: a previa abre dentro do proprio bloco. Antes era um Dialog,
          que empilhava um modal sobre o modal de Nova/Editar Ocorrencia. */}
      {previa && (
        <div className="relative rounded-lg overflow-hidden border bg-black/80">
          <img
            src={previa}
            alt="Pré-visualização da foto"
            loading="lazy"
            className="w-full h-auto max-h-[50vh] object-contain mx-auto"
          />
          <Button
            type="button"
            size="icon"
            variant="ghost"
            aria-label="Fechar pré-visualização"
            className="absolute top-2 right-2 h-9 w-9 text-white bg-black/50 hover:bg-black/70"
            onClick={() => setPreviewImage(null)}
          >
            <X className="h-4 w-4" />
          </Button>
        </div>
      )}
    </div>
  );
}

export default ImageUploader;
