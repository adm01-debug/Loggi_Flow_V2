import { useState, useEffect } from "react";
import { ChevronUp } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { Button } from "@/components/ui/button";

export function ScrollToTop() {
  const [isVisible, setIsVisible] = useState(false);

  // Etapa 052: quem rola no app e o <main id="main-content"> do MainLayout, nao
  // a window - por isso o botao nunca aparecia. Escuta o elemento certo e cai
  // para a window nas telas sem o MainLayout.
  useEffect(() => {
    const mainContent = document.getElementById("main-content");
    const target: HTMLElement | Window = mainContent ?? window;

    const toggleVisibility = () => {
      const offset =
        mainContent?.scrollTop ?? window.scrollY;
      setIsVisible(offset > 300);
    };

    toggleVisibility();
    target.addEventListener("scroll", toggleVisibility, { passive: true });
    return () => target.removeEventListener("scroll", toggleVisibility);
  }, []);

  const scrollToTop = () => {
    const mainContent = document.getElementById("main-content");
    if (mainContent) {
      mainContent.scrollTo({ top: 0, behavior: "smooth" });
      return;
    }
    window.scrollTo({
      top: 0,
      behavior: "smooth",
    });
  };

  return (
    <AnimatePresence>
      {isVisible && (
        <motion.div
          initial={{ opacity: 0, scale: 0.8, y: 20 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.8, y: 20 }}
          className="fixed acima-barra-celular md:bottom-10 right-6 z-50"
        >
          <Button
            size="icon"
            onClick={scrollToTop}
            className="rounded-full w-12 h-12 shadow-2xl shadow-primary/40 bg-primary hover:bg-primary/90 group ring-4 ring-primary/10"
            aria-label="Voltar ao topo"
          >
            <ChevronUp className="w-6 h-6 transition-transform group-hover:-translate-y-1" />
          </Button>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
