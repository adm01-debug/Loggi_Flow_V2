import { Check, Link2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useCopiarLinkDaVisao } from "@/hooks/common/useCopiarLinkDaVisao";
import { cn } from "@/lib/utils";

/**
 * Copia o link da visao atual (rota + filtros na URL). Fica no cabecalho de
 * todas as telas: operacao se combina pelo link, nao pela descricao.
 */
export function BotaoCopiarLink({
  rotulo = "Copiar link",
  className,
}: {
  rotulo?: string;
  className?: string;
}) {
  const { copiar, copiado } = useCopiarLinkDaVisao();
  return (
    <Button
      variant="ghost"
      size="sm"
      onClick={() => void copiar()}
      aria-label={copiado ? "Link copiado" : "Copiar link desta visão"}
      className={cn("gap-1.5 h-8 px-2", className)}
    >
      {copiado ? (
        <Check className="w-4 h-4 text-success" />
      ) : (
        <Link2 className="w-4 h-4" />
      )}
      <span className="hidden lg:inline text-xs font-medium">
        {copiado ? "Copiado" : rotulo}
      </span>
    </Button>
  );
}
