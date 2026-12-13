import { Route, Navigate } from "react-router-dom";
import { ProtectedRoute } from "@/components/auth/ProtectedRoute";
import { RedirecionarAntigo } from "@/components/common/RedirecionarAntigo";
import { rotasComElemento, telas } from "@/lib/rotasComElemento";
import type { ComponentType } from "react";

/**
 * Etapa 002 do PLANO_UX_NAVEGACAO_200_ETAPAS.
 *
 * Monta as `<Route>` a partir de `rotasComElemento`, em vez de 90 blocos
 * escritos a mao no `App.tsx`. A saida e identica: as telas continuam `lazy`
 * (um chunk por componente), `ProtectedRoute` e `ProtectedRoute requiredRole`
 * seguem iguais, e os enderecos descontinuados mantem `Navigate`/`RedirecionarAntigo`.
 *
 * Componente novo entra aqui e nao no `App.tsx` — a tabela de rotas parou de
 * ser editada a mao, que era o ponto da etapa (rota nova esquecida num dos
 * quatro lugares que precisavam dela).
 */
export function RotasDoRegistro() {
  const { NotFound } = telas;
  return (
    <>
      {rotasComElemento.map(({ path, tipo, alvo }) => {
        if (tipo === "redireciona") {
          return (
            <Route
              key={path}
              path={path}
              element={<Navigate to={alvo} replace />}
            />
          );
        }
        if (tipo === "antigo") {
          return (
            <Route
              key={path}
              path={path}
              element={<RedirecionarAntigo para={alvo} />}
            />
          );
        }

        // Cada tela declara as proprias props; aqui o elemento e montado sem
        // nenhuma, como era no `App.tsx`. O cast evita que o TS exija `children`
        // so porque uma das telas o aceita.
        const Tela = telas[alvo as keyof typeof telas] as
          ComponentType | undefined;
        if (!Tela) return null;

        if (tipo === "admin") {
          return (
            <Route
              key={path}
              path={path}
              element={
                <ProtectedRoute requiredRole="admin">
                  <Tela />
                </ProtectedRoute>
              }
            />
          );
        }
        if (tipo === "privada") {
          return (
            <Route
              key={path}
              path={path}
              element={
                <ProtectedRoute>
                  <Tela />
                </ProtectedRoute>
              }
            />
          );
        }
        return <Route key={path} path={path} element={<Tela />} />;
      })}
      {/* Fallback: o `Routes` precisa dela e ela nao esta em `routes.ts`, porque
          nao e uma tela de menu — so o endereco que nao existe. */}
      <Route path="*" element={<NotFound />} />
    </>
  );
}
