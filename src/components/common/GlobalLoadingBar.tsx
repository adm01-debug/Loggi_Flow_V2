import { useEffect, useState } from 'react';
import { useLocation } from 'react-router-dom';

export const GlobalLoadingBar = () => {
  const location = useLocation();
  // A chave e a rota que iniciou a animacao; `null` = barra escondida. Assim a
  // transicao nasce de um evento de navegacao (comparando a rota com a ultima
  // vista) em vez de `setState` sincrono no topo do efeito.
  const [animacao, setAnimacao] = useState<{
    rota: string;
    concluida: boolean;
    visivel: boolean;
  } | null>(null);

  if (!animacao || animacao.rota !== location.pathname) {
    setAnimacao({
      rota: location.pathname,
      concluida: false,
      visivel: true,
    });
  }

  useEffect(() => {
    if (!animacao || animacao.rota !== location.pathname) return undefined;
    if (animacao.concluida) {
      const esconder = setTimeout(() => {
        setAnimacao((atual) =>
          atual && atual.rota === location.pathname
            ? { ...atual, visivel: false }
            : atual,
        );
      }, 300);
      return () => clearTimeout(esconder);
    }

    const timer = setTimeout(() => {
      setAnimacao((atual) =>
        atual && atual.rota === location.pathname
          ? { ...atual, concluida: true }
          : atual,
      );
    }, 500);
    return () => clearTimeout(timer);
  }, [animacao, location.pathname]);

  const isNavigating = !!animacao && !animacao.concluida;
  const visible = !!animacao && animacao.visivel;

  if (!visible) return null;

  return (
    <div 
      className={`fixed top-0 left-0 right-0 z-[9999] h-[3px] bg-primary/10 transition-opacity duration-300 ${isNavigating ? 'opacity-100' : 'opacity-0'}`}
    >
      <div
        className="h-full bg-primary shadow-[0_0_15px_rgba(var(--primary-rgb),0.8)] transition-all ease-in-out relative overflow-hidden"
        style={{ 
          width: isNavigating ? "70%" : "100%",
          transitionDuration: isNavigating ? "800ms" : "300ms"
        }}
      >
        <div className="absolute inset-0 bg-gradient-to-r from-transparent via-white/40 to-transparent animate-shimmer" />
      </div>
    </div>
  );
};