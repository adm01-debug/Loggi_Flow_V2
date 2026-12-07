import { Sheet, SheetContent, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { AppSidebar } from "@/components/layout/AppSidebar";
import type { ReactNode } from "react";

/**
 * Etapa 163: o menu do celular so abria pelo botao "Mais" da barra inferior.
 * Este menu da a mesma arvore do menu lateral, com a mesma animacao do Sheet,
 * e pode ser aberto por botao (`trigger`) ou pelo gesto de borda (controlado).
 */
interface MenuLateralCelularProps {
  aberto?: boolean;
  onAbrirChange?: (aberto: boolean) => void;
  trigger?: ReactNode;
}

export function MenuLateralCelular({
  aberto,
  onAbrirChange,
  trigger,
}: MenuLateralCelularProps) {
  return (
    <Sheet open={aberto} onOpenChange={onAbrirChange}>
      {trigger && <SheetTrigger asChild>{trigger}</SheetTrigger>}
      <SheetContent
        side="left"
        className="w-[85vw] max-w-sm p-0 flex flex-col overflow-hidden"
        aria-describedby={undefined}
      >
        <SheetTitle className="sr-only">Menu de navegação</SheetTitle>
        <div id="menu-celular-lateral" className="flex-1 overflow-y-auto">
          <AppSidebar />
        </div>
      </SheetContent>
    </Sheet>
  );
}
