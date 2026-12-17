import { useState, useCallback, useMemo } from "react";

export function useLocalStorage<T>(
  key: string,
  initialValue: T,
): [T, (value: T | ((val: T) => T)) => void] {
  const [storedValue, setStoredValue] = useState<T>(() => {
    try {
      const item = window.localStorage.getItem(key);
      return item ? JSON.parse(item) : initialValue;
    } catch {
      return initialValue;
    }
  });

  const setValue = useCallback(
    (value: T | ((val: T) => T)) => {
      // Derive the next value from the latest state so functional updates never
      // read a stale closure, and persist the same value to keep storage in sync.
      setStoredValue((prev) => {
        const valueToStore =
          value instanceof Function ? (value as (val: T) => T)(prev) : value;
        try {
          window.localStorage.setItem(key, JSON.stringify(valueToStore));
        } catch {
          // localStorage write error - silent fail
        }
        return valueToStore;
      });
    },
    [key],
  );

  // Identidade estavel: o retorno do hook vai para dependencias de `useCallback`
  // (`setSavedForm` no QuotationForm). Sem o useMemo o array e recriado a cada
  // render, a dependencia muda, `handleSubmit` muda e qualquer efeito que use
  // `onSubmit` roda de novo — o que remontava o formulario durante o preenchimento.
  return useMemo(() => [storedValue, setValue], [storedValue, setValue]);
}
