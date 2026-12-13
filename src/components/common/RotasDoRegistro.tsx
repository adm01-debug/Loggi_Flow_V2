import { Navigate, useRoutes, type RouteObject } from "react-router-dom";
import { ProtectedRoute } from "@/components/auth/ProtectedRoute";
import { RedirecionarAntigo } from "@/components/common/RedirecionarAntigo";
import { rotasComElemento, telas } from "@/lib/rotasComElemento";
import type { ComponentType } from "react";

/**
 * Etapa 002 do PLANO_UX_NAVEGACAO_200_ETAPAS.
 *
 * Monta as rotas a partir de `rotasComElemento`, em vez de 90 blocos escritos a
 * mao no `App.tsx`. A saida e identica: as telas continuam `lazy` (um chunk por
 * componente), `ProtectedRoute` e `ProtectedRoute requiredRole` seguem iguais, e
 * os enderecos descontinuados mantem `Navigate`/`RedirecionarAntigo`.
 *
 * Usa `useRoutes`, nao `<Routes>`: o `<Routes>` do react-router so aceita
 * `<Route>` como filho direto e lanca em runtime quando recebe um componente que
 * devolve rotas ("is not a <Route> component"). `useRoutes` recebe a mesma arvore
 * como dados e monta o mesmo mapa.
 */
export function RotasDoRegistro() {
  const { NotFound } = telas;
  return useRoutes([
    ...rotasComElemento
      .map(({ path, tipo, alvo }) => montarRota(path, tipo, alvo))
      .filter((rota): rota is RouteObject => rota !== null),
    // O fallback nao esta em `routes.ts` porque nao e uma tela de menu — so o
    // endereco que nao existe.
    { path: "*", element: <NotFound /> },
  ]);
}

function montarRota(
  path: string,
  tipo: (typeof rotasComElemento)[number]["tipo"],
  alvo: string,
): RouteObject | null {
  if (tipo === "redireciona") {
    return { path, element: <Navigate to={alvo} replace /> };
  }
  if (tipo === "antigo") {
    return { path, element: <RedirecionarAntigo para={alvo} /> };
  }

  // Cada tela declara as proprias props; aqui o elemento e montado sem nenhuma,
  // como era no `App.tsx`. O cast evita que o TS exija `children` so porque uma
  // das telas o aceita.
  const Tela = telas[alvo as keyof typeof telas] as ComponentType | undefined;
  if (!Tela) return null;

  if (tipo === "admin") {
    return {
      path,
      element: (
        <ProtectedRoute requiredRole="admin">
          <Tela />
        </ProtectedRoute>
      ),
    };
  }
  if (tipo === "privada") {
    return {
      path,
      element: (
        <ProtectedRoute>
          <Tela />
        </ProtectedRoute>
      ),
    };
  }
  return { path, element: <Tela /> };
}
