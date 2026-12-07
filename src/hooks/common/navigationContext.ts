import { createContext } from 'react';

export type NavigationDirection = 'forward' | 'back' | 'none';

export interface VisitedPage {
  path: string;
  label: string;
  timestamp: number;
}

export interface NavigationContextValue {
  recentPages: VisitedPage[];
  currentLabel: string;
  direction: NavigationDirection;
  getPageLabel: (path: string) => string;
  goBack: () => void;
  /** Rotulo do destino do Voltar: pagina anterior ou pai declarado (etapa 025). */
  backTargetLabel: string | null;
  canGoBack: boolean;
  /** Etapa 134: existe para onde avancar depois de um Voltar. */
  canGoForward: boolean;
  /** Avanca para a pagina que foi deixada pelo Voltar. */
  goForward: () => void;
}

export const NavigationContext = createContext<NavigationContextValue | null>(null);
