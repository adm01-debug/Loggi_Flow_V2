import { useState, useEffect } from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { Keyboard } from "lucide-react";
import {
  GLOBAL_SHORTCUTS,
  isTypingTarget,
} from "@/hooks/common/useKeyboardShortcuts";
import { EVENTO_ABRIR_ATALHOS } from "@/lib/atalhosTeclado";

// Fonte única: GLOBAL_SHORTCUTS lista só atalho com handler registrado. O array
// local anterior anunciava Ctrl+B, Ctrl+N, Ctrl+S, Ctrl+E e Delete, nenhum deles
// implementado (ficha docs/pendencias/01-15-atalhos-teclado.md).
const shortcuts = GLOBAL_SHORTCUTS;

export function KeyboardShortcutsHelp() {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key === "/") {
        e.preventDefault();
        setOpen(true);
        return;
      }
      // Shift+? — prometido em src/lib/constants.ts e nos docs, até aqui sem
      // handler. Letra isolada: não pode roubar a tecla de quem está digitando.
      if (e.key === "?" && !e.ctrlKey && !e.metaKey && !e.altKey) {
        if (isTypingTarget(e.target)) return;
        e.preventDefault();
        setOpen(true);
      }
    };
    // Etapa 133: o guia tambem abre por um item visivel no menu, nao so por
    // um atalho que a pessoa teria de descobrir por conta propria.
    const abrir = () => setOpen(true);
    window.addEventListener("keydown", handleKeyDown);
    document.addEventListener(EVENTO_ABRIR_ATALHOS, abrir);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      document.removeEventListener(EVENTO_ABRIR_ATALHOS, abrir);
    };
  }, []);

  const categories = [...new Set(shortcuts.map((s) => s.category))];

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Keyboard className="w-5 h-5" />
            Atalhos de Teclado
          </DialogTitle>
        </DialogHeader>
        <div className="space-y-6 py-4">
          {categories.map((category) => (
            <div key={category}>
              <h3 className="text-sm font-semibold text-muted-foreground mb-3">
                {category}
              </h3>
              <div className="space-y-2">
                {shortcuts
                  .filter((s) => s.category === category)
                  .map((shortcut, i) => (
                    <div
                      key={i}
                      className="flex items-center justify-between py-1"
                    >
                      <span className="text-sm">
                        {shortcut.description}
                        {shortcut.conflito && (
                          <span className="mt-0.5 block max-w-[15rem] text-[11px] leading-snug text-muted-foreground">
                            {shortcut.conflito}
                          </span>
                        )}
                      </span>
                      <div className="flex items-center gap-1 shrink-0">
                        {shortcut.keys.map((key, j) => (
                          <span key={j}>
                            {key === "então" ? (
                              <span className="mx-1 text-xs italic text-muted-foreground">
                                então
                              </span>
                            ) : (
                              <Badge
                                variant="outline"
                                className="font-mono text-xs px-2"
                              >
                                {key}
                              </Badge>
                            )}
                            {j < shortcut.keys.length - 1 &&
                              key !== "então" &&
                              shortcut.keys[j + 1] !== "então" && (
                                <span className="mx-0.5 text-muted-foreground">
                                  +
                                </span>
                              )}
                          </span>
                        ))}
                      </div>
                    </div>
                  ))}
              </div>
            </div>
          ))}
        </div>
        <p className="text-xs text-muted-foreground text-center">
          Pressione{" "}
          <Badge variant="outline" className="font-mono text-xs mx-1">
            Ctrl
          </Badge>
          +
          <Badge variant="outline" className="font-mono text-xs mx-1">
            /
          </Badge>{" "}
          ou{" "}
          <Badge variant="outline" className="font-mono text-xs mx-1">
            Shift
          </Badge>
          +
          <Badge variant="outline" className="font-mono text-xs mx-1">
            ?
          </Badge>{" "}
          para mostrar
        </p>
      </DialogContent>
    </Dialog>
  );
}
