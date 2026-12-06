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
  canGoBack: boolean;
}

export const NavigationContext = createContext<NavigationContextValue | null>(null);
