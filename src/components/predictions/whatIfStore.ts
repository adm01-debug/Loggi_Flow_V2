// Acesso ao localStorage usado pelo WhatIfPanel: mantido fora do componente
// para respeitar o limite de 400 linhas (max-lines).
export const getStore = (): Storage | null => {
  if (typeof window === "undefined") return null;
  try {
    return window.localStorage;
  } catch {
    return null;
  }
};
