import { Skeleton } from "@/components/ui/skeleton";
import { useFotosAssinadas } from "@/hooks/data/useFotosAssinadas";
import { FOCO_ACIONAVEL } from "@/lib/cardAcionavel";
import { cn } from "@/lib/utils";

export function FotosDaOcorrencia({ fotos }: { fotos: string[] }) {
  const assinadas = useFotosAssinadas(fotos, "ocorrencias-fotos");

  return (
    <div className="flex flex-wrap gap-2">
      {assinadas.map((src, i) =>
        src ? (
          <button
            key={fotos[i]}
            type="button"
            aria-label={`Abrir foto ${i + 1} da ocorrência`}
            className={cn("rounded-lg hover:opacity-80", FOCO_ACIONAVEL)}
            onClick={() => window.open(src, "_blank", "noopener,noreferrer")}
          >
            <img
              src={src}
              alt={`Foto ${i + 1}`}
              loading="lazy"
              width={96}
              height={96}
              className="w-24 h-24 object-cover rounded-lg"
            />
          </button>
        ) : (
          <Skeleton
            key={fotos[i]}
            role="status"
            aria-label={`Carregando foto ${i + 1}`}
            className="w-24 h-24 rounded-lg"
          />
        ),
      )}
    </div>
  );
}
