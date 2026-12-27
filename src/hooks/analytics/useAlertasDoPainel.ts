import { useCallback } from "react";
import { useAuth } from "@/hooks/auth/useAuth";
import { useLocalStorage } from "@/hooks/common/useLocalStorage";
import {
  MAXIMO_ALERTAS,
  useRecentAlerts,
  type RecentAlert,
} from "@/hooks/analytics/useDashboardMetrics";

const CHAVE_DISPENSADOS = "nexus-alertas-dispensados";
/** Os alertas sao derivados: sem teto, id que ja saiu ficaria guardado para sempre. */
const TETO_DISPENSADOS = 500;
const SEM_DISPENSADOS: string[] = [];
const SEM_ALERTAS: RecentAlert[] = [];

/** Alertas do painel do dashboard, sem os que o usuario dispensou neste navegador. */
export function useAlertasDoPainel() {
  const { user } = useAuth();
  const usuario = user?.id ?? "";
  const [porUsuario, setPorUsuario] = useLocalStorage<Record<string, string[]>>(
    CHAVE_DISPENSADOS,
    {},
  );
  const dispensados = porUsuario[usuario] ?? SEM_DISPENSADOS;

  const selecionar = useCallback(
    (todos: RecentAlert[]) => {
      const restantes = todos.filter((a) => !dispensados.includes(a.id));
      return {
        alertas: restantes.slice(0, MAXIMO_ALERTAS),
        ocultos: todos.length - restantes.length,
      };
    },
    [dispensados],
  );
  const { data, isLoading, isError, refetch } = useRecentAlerts(selecionar);

  const dispensar = useCallback(
    (id: string) =>
      setPorUsuario((atual) => ({
        ...atual,
        [usuario]: [...(atual[usuario] ?? []), id].slice(-TETO_DISPENSADOS),
      })),
    [setPorUsuario, usuario],
  );
  const restaurar = useCallback(
    () => setPorUsuario((atual) => ({ ...atual, [usuario]: [] })),
    [setPorUsuario, usuario],
  );

  return {
    alertas: data?.alertas ?? SEM_ALERTAS,
    ocultos: data?.ocultos ?? 0,
    dispensar,
    restaurar,
    isLoading,
    isError,
    refetch,
  };
}
