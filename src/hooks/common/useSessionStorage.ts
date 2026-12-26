import { useState, useCallback, useMemo } from "react";

/**
 * Etapa 144: mesmo contrato do `useLocalStorage`, mas em `sessionStorage`.
 *
 * Dado pessoal (documento, telefone, e-mail do remetente) nao pode ficar no
 * `localStorage`, que sobrevive ao fechamento do navegador e fica em maquina
 * compartilhada. `sessionStorage` morre com a aba.
 */
export function useSessionStorage<T>(
  key: string,
  initialValue: T,
): [T, (value: T | ((val: T) => T)) => void] {
  const [storedValue, setStoredValue] = useState<T>(() => {
    try {
      const item = window.sessionStorage.getItem(key);
      return item ? JSON.parse(item) : initialValue;
    } catch {
      return initialValue;
    }
  });

  const setValue = useCallback(
    (value: T | ((val: T) => T)) => {
      setStoredValue((prev) => {
        const valueToStore =
          value instanceof Function ? (value as (val: T) => T)(prev) : value;
        try {
          // Migra o que versoes anteriores deixaram no localStorage com o mesmo nome.
          window.localStorage.removeItem(key);
          window.sessionStorage.setItem(key, JSON.stringify(valueToStore));
        } catch {
          // Armazenamento indisponivel: a tela continua funcionando sem persistir.
        }
        return valueToStore;
      });
    },
    [key],
  );

  return useMemo(() => [storedValue, setValue], [storedValue, setValue]);
}
