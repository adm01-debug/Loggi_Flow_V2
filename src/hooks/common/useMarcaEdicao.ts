import { useEffect, useState } from "react";
import { marcarEdicao } from "@/lib/momentoSeguro";

/**
 * Segura a recarga de versão nova enquanto algum campo difere do valor inicial
 * e do último envio. Devolve `enviado(...nomes)`; sem nomes, marca todos.
 */
export function useMarcaEdicao<T extends Record<string, unknown>>(campos: T) {
  const [inicial] = useState(campos);
  const [enviados, setEnviados] = useState<Partial<T>>({});
  const mudou = (nome: string, base: Partial<T>) =>
    JSON.stringify(campos[nome]) !== JSON.stringify(base[nome]);
  const sujo = Object.keys(campos).some(
    (nome) => mudou(nome, inicial) && mudou(nome, enviados),
  );

  useEffect(() => {
    if (!sujo) return;
    marcarEdicao(true);
    return () => marcarEdicao(false);
  }, [sujo]);

  return (...nomes: (keyof T & string)[]) =>
    setEnviados((anteriores) => ({
      ...anteriores,
      ...Object.fromEntries(
        (nomes.length ? nomes : Object.keys(campos)).map((nome) => [
          nome,
          campos[nome],
        ]),
      ),
    }));
}
