import { lazy, Suspense } from "react";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";

const PreferencePanel = lazy(() =>
  import("@/features/preferences/components/PreferencePanel").then((m) => ({
    default: m.PreferencePanel,
  })),
);

interface PainelPreferenciasProps {
  aberto: boolean;
  onOpenChange: (aberto: boolean) => void;
}

/**
 * Etapa 191: o painel de preferencias era exclusivo de `Configuracoes`. Aqui ele
 * abre no menu do usuario, em qualquer tela, sem sair da pagina em que se esta.
 */
export function PainelPreferencias({
  aberto,
  onOpenChange,
}: PainelPreferenciasProps) {
  return (
    <Sheet open={aberto} onOpenChange={onOpenChange}>
      <SheetContent
        side="right"
        className="w-full sm:max-w-md overflow-y-auto"
        aria-label="Preferências"
      >
        <SheetHeader>
          <SheetTitle>Preferências</SheetTitle>
          <SheetDescription>
            Tema, densidade, acessibilidade e gamificação acompanham a sua
            conta em qualquer navegador.
          </SheetDescription>
        </SheetHeader>
        <div className="mt-4">
          {aberto && (
            <Suspense
              fallback={
                <div className="h-40 rounded-lg bg-muted animate-pulse" />
              }
            >
              <PreferencePanel />
            </Suspense>
          )}
        </div>
      </SheetContent>
    </Sheet>
  );
}
