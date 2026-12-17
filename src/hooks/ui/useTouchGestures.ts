import { useEffect, useRef } from "react";
import { useNavigationHistory } from "@/hooks/common/useNavigationHistory";

export function useTouchGestures() {
  // Etapa 028 do plano de UX: o gesto usa o mesmo goBack do botao Voltar.
  // `navigate(-1)` cru saia do app em deep link e nunca respeitava a pilha
  // interna; e `location` nas dependencias reinscrevia os ouvintes a cada rota.
  const { goBack, canGoBack } = useNavigationHistory();
  const touchStartX = useRef(0);
  const touchStartY = useRef(0);

  useEffect(() => {
    const handleTouchStart = (e: TouchEvent) => {
      // Ignore if touching elements that should handle their own gestures
      if ((e.target as HTMLElement).closest('[data-no-swipe], .no-swipe')) return;
      touchStartX.current = e.touches[0].clientX;
      touchStartY.current = e.touches[0].clientY;
    };

    const handleTouchEnd = (e: TouchEvent) => {
      if (touchStartX.current === 0) return;
      
      const touchEndX = e.changedTouches[0].clientX;
      const deltaX = touchEndX - touchStartX.current;
      
      const deltaY = Math.abs(e.changedTouches[0].clientY - touchStartY.current);
      
      // Vertical scroll check to avoid accidental back navigation while scrolling
      if (deltaY > 60) {
        touchStartX.current = 0;
        return;
      }

      // Swipe from left to right (at least 120px) and starting near the edge (0-40px)
      if (deltaX > 120 && touchStartX.current < 40) {
        if (canGoBack) {
          // Provide haptic feedback if supported
          if ('vibrate' in navigator) navigator.vibrate(10);
          goBack("gesto");
        }
      }
      touchStartX.current = 0;
    };

    window.addEventListener("touchstart", handleTouchStart);
    window.addEventListener("touchend", handleTouchEnd);
    
    return () => {
      window.removeEventListener("touchstart", handleTouchStart);
      window.removeEventListener("touchend", handleTouchEnd);
    };
  }, [goBack, canGoBack]);
}
