import type { ElementType } from "react";
import { Link } from "react-router-dom";
import { ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

interface EmptyStateGuideProps {
  icon: ElementType;
  title: string;
  description?: string;
  action?: { label: string; onClick: () => void };
  /** Tela relacionada que resolve a falta (ex.: a origem dos dados). */
  link?: { label: string; to: string };
  className?: string;
}

/**
 * Etapa 062 do PLANO_UX_NAVEGACAO_200_ETAPAS: nas 10 listagens principais a
 * lista vazia era so um icone e "Nenhum X", sem dizer o que fazer. Aqui a tela
 * vazia sempre oferece o proximo passo (criar) e/ou o caminho para a tela
 * relacionada. Mesmo visual do vazio que ja existia nessas listagens.
 */
export function EmptyStateGuide({
  icon: Icon,
  title,
  description,
  action,
  link,
  className,
}: EmptyStateGuideProps) {
  return (
    <div
      className={cn(
        "flex flex-col items-center py-12 text-center rounded-xl border-2 border-dashed border-border/50 bg-muted/20",
        className,
      )}
    >
      <Icon className="w-12 h-12 text-muted-foreground/30 mb-4" />
      <p className="text-muted-foreground font-medium">{title}</p>
      {description && (
        <p className="text-sm text-muted-foreground/70 mt-1 max-w-sm">
          {description}
        </p>
      )}
      {(action || link) && (
        <div className="flex flex-wrap items-center justify-center gap-3 mt-4">
          {action && (
            <Button onClick={action.onClick}>{action.label}</Button>
          )}
          {link && (
            <Button variant="outline" asChild>
              <Link to={link.to}>
                {link.label}
                <ArrowRight className="w-4 h-4 ml-1.5" aria-hidden="true" />
              </Link>
            </Button>
          )}
        </div>
      )}
    </div>
  );
}
