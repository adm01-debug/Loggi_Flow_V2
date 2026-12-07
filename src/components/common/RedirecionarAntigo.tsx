import { Navigate, useParams } from "react-router-dom";

/**
 * Rota antiga que carrega parametro (`/envio/:id`) nao pode usar `<Navigate to>`
 * fixo: o id tem que chegar na rota nova. Substitui `:nome` pelo valor atual.
 */
export function RedirecionarAntigo({ para }: { para: string }) {
  const params = useParams();
  const destino = para.replace(/:([A-Za-z_]\w*)/g, (_, nome: string) => params[nome] ?? "");
  return <Navigate to={destino} replace />;
}
