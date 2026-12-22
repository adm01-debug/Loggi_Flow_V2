import { Navigate, useLocation, useRoutes, type RouteObject } from "react-router-dom";
import { MainLayout } from "@/components/layout/MainLayout";
import { ErrorBoundary } from "@/components/common/ErrorBoundary";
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
 * Instancia nova de tela entra aqui e nao no `App.tsx` — a tabela de rotas parou
 * de ser editada a mao, que era o ponto da etapa (rota nova esquecida num dos
 * quatro lugares que precisavam dela).
 *
 * Usa `useRoutes`, nao `<Routes>`: o `<Routes>` do react-router so aceita
 * `<Route>` como filho direto e lanca em runtime se receber um componente que
 * devolve rotas. `useRoutes` recebe a mesma arvore como dados.
 */
export function RotasDoRegistro() {
  const { NotFound } = telas;
  // Etapa 138: o `useRoutes` sem data router nao renderiza `errorElement`; a
  // boundary de cada tela fica no proprio elemento e e remontada a cada rota
  // para a falha de uma pagina nao derrubar o shell nem a navegacao.
  const { pathname } = useLocation();

  // Etapas 008-010: as telas privadas e de admin ficam sob a rota pai do shell.
  // O `MainLayout` monta uma vez (sidebar, header, avisos) e recebe a tela pela
  // `<Outlet />`, em vez de cada uma das 62 paginas montar o shell em volta.
  const doShell: RouteObject[] = [];
  const soltas: RouteObject[] = [];

  for (const { path, tipo, alvo } of rotasComElemento) {
    const rota = montarRota(path, tipo, alvo, NotFound, pathname);
    if (!rota) continue;
    if (tipo === "privada" || tipo === "admin") doShell.push(rota);
    else soltas.push(rota);
  }

  return useRoutes([
    { element: <MainLayout />, children: doShell },
    ...soltas,
    // O `Routes` precisa do fallback e ele nao esta em `routes.ts`, porque nao e
    // uma tela de menu — so o endereco que nao existe.
    { path: "*", element: <NotFound /> },
  ]);
}

function montarRota(
  path: string,
  tipo: (typeof rotasComElemento)[number]["tipo"],
  alvo: string,
  NotFound: ComponentType,
  pathname: string,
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
        <ErrorBoundary key={pathname}>
          <ProtectedRoute requiredRole="admin">
            <Tela />
          </ProtectedRoute>
        </ErrorBoundary>
      ),
    };
  }
  if (tipo === "privada") {
    return {
      path,
      element: (
        <ErrorBoundary key={pathname}>
          <ProtectedRoute>
            <Tela />
          </ProtectedRoute>
        </ErrorBoundary>
      ),
    };
  }
  return {
    path,
    element: (
      <ErrorBoundary key={pathname}>
        <Tela />
      </ErrorBoundary>
    ),
  };
}
