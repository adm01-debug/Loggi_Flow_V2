import { useEffect, useCallback, useRef, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/ui/use-toast";
import { differenceInHours, parseISO } from "date-fns";
import { enviarAlertaSLAPush } from "@/hooks/notifications/slaPushEnvio";
import {
  isNotificationSupported,
  playAlertSound,
  requestNotificationPermission,
  showBrowserNotification,
} from "@/hooks/logistics/slaAvisosBrowser";
import type { NotificationPermissionState } from "@/hooks/logistics/slaTipos";

interface SLANotificationConfig {
  enabled: boolean;
  criticalAlerts: boolean;
  warningAlerts: boolean;
  soundEnabled: boolean;
  /** Manda o alerta tambem como push do navegador (`push-send`). */
  pushEnabled: boolean;
}

/**
 * Aviso de que a configuracao mudou, escutado por **todas** as instancias do
 * hook na mesma aba.
 *
 * Existem dois lugares que usam este hook: o painel de configuracao no cabecalho
 * (`SLANotificationSettings`) e o monitor que roda o tempo todo
 * (`SLAMonitorProvider`). O evento `storage` do navegador so dispara em OUTRA
 * aba — sem este aviso, desligar "Alertas ativos" no painel nao parava o
 * monitor que ja estava rodando, e o usuario continuava recebendo alerta de
 * algo que ele acabou de desligar.
 */
const CONFIG_EVENT = "sla-notification-config-changed";

const tituloDoAlerta = (alertType: "critical" | "warning") =>
  alertType === "critical" ? "🚨 Alerta Crítico de SLA" : "⚠️ Aviso de SLA";

const DEFAULT_CONFIG: SLANotificationConfig = {
  enabled: true,
  criticalAlerts: true,
  warningAlerts: false,
  soundEnabled: true,
  pushEnabled: true,
};

// Som, aviso do navegador e pedido de permissao sairam para `slaAvisosBrowser.ts`:
// este arquivo e o laco + a configuracao, e o teto de linhas do eslint e 400.
export { requestNotificationPermission } from "@/hooks/logistics/slaAvisosBrowser";

export function useSLANotifications(options: { monitorar?: boolean } = {}) {
  const { toast } = useToast();
  const [permission, setPermission] = useState<NotificationPermissionState>(
    () =>
      isNotificationSupported()
        ? (Notification.permission as NotificationPermissionState)
        : "default",
  );
  const [config, setConfig] = useState<SLANotificationConfig>(() => {
    try {
      const saved = localStorage.getItem("sla-notification-config");
      if (!saved) return DEFAULT_CONFIG;
      // Configuracao gravada antes de existir `pushEnabled` nao pode virar
      // "sem push": o alerta no celular passa a valer por padrao (ficha O-01).
      return { ...DEFAULT_CONFIG, ...(JSON.parse(saved) as object) };
    } catch {
      return DEFAULT_CONFIG;
    }
  });
  const processedIds = useRef<Set<string>>(new Set());
  const cancelamentosRef = useRef<(() => void)[]>([]);

  // Cancela som e avisos pendentes quando o componente sai da tela
  useEffect(() => {
    const cancelamentos = cancelamentosRef.current;
    return () => {
      cancelamentos.forEach((cancelar) => cancelar());
      cancelamentos.length = 0;
    };
  }, []);

  // Save config to localStorage e avisa as outras instancias da mesma aba
  useEffect(() => {
    const serializado = JSON.stringify(config);
    if (localStorage.getItem("sla-notification-config") === serializado) return;
    localStorage.setItem("sla-notification-config", serializado);
    window.dispatchEvent(new CustomEvent(CONFIG_EVENT));
  }, [config]);

  // Painel e monitor compartilham a mesma configuracao
  useEffect(() => {
    const aoMudar = () => {
      try {
        const salvo = localStorage.getItem("sla-notification-config");
        if (salvo) setConfig(JSON.parse(salvo) as SLANotificationConfig);
      } catch {
        // config corrompida: mantem a que esta em memoria
      }
    };
    window.addEventListener(CONFIG_EVENT, aoMudar);
    window.addEventListener("storage", aoMudar);
    return () => {
      window.removeEventListener(CONFIG_EVENT, aoMudar);
      window.removeEventListener("storage", aoMudar);
    };
  }, []);

  // Request permission
  const requestPermission = useCallback(async () => {
    const result = await requestNotificationPermission();
    setPermission(result);

    if (result === "granted") {
      toast({
        title: "Notificações ativadas",
        description: "Você receberá alertas de SLA críticos em tempo real",
      });
    } else if (result === "denied") {
      toast({
        title: "Notificações bloqueadas",
        description:
          "Habilite nas configurações do navegador para receber alertas",
        variant: "destructive",
      });
    }

    return result;
  }, [toast]);

  // Check if an entrega has critical SLA issues
  const checkEntregaSLA = useCallback(
    (entrega: {
      previsao_entrega?: string;
      status?: string;
      numero_entrega?: string;
    }) => {
      if (!entrega.previsao_entrega) return null;
      // O enum de entregas nao tem "cancelada"; o estado encerrado pos-entrega
      // e "finalizado". Sem ele aqui o alerta critico continuava tocando toda
      // vez que uma entrega ja concluida era atualizada.
      if (
        entrega.status &&
        ["entregue", "finalizado", "cancelada"].includes(entrega.status)
      )
        return null;

      const prazo = parseISO(entrega.previsao_entrega);
      const now = new Date();
      const horasAtraso = differenceInHours(now, prazo);

      if (horasAtraso > 0) {
        return {
          type: "critical" as const,
          message: `Entrega ${entrega.numero_entrega} está atrasada há ${Math.floor(horasAtraso / 24)} dias e ${horasAtraso % 24} horas`,
          numero: entrega.numero_entrega || "",
        };
      } else if (horasAtraso > -24) {
        return {
          type: "warning" as const,
          message: `Entrega ${entrega.numero_entrega} vence em ${Math.abs(horasAtraso)} horas`,
          numero: entrega.numero_entrega || "",
        };
      }

      return null;
    },
    [],
  );

  // Check if a coleta has critical SLA issues
  const checkColetaSLA = useCallback(
    (coleta: {
      data_prevista_coleta?: string;
      status?: string;
      numero_coleta?: string;
    }) => {
      if (!coleta.data_prevista_coleta) return null;
      if (coleta.status && ["finalizada", "cancelada"].includes(coleta.status))
        return null;

      const prazo = parseISO(coleta.data_prevista_coleta);
      const now = new Date();
      const horasAtraso = differenceInHours(now, prazo);

      if (horasAtraso > 0) {
        return {
          type: "critical" as const,
          message: `Coleta ${coleta.numero_coleta} está atrasada há ${Math.floor(horasAtraso / 24)} dias`,
          numero: coleta.numero_coleta || "",
        };
      } else if (horasAtraso > -12) {
        return {
          type: "warning" as const,
          message: `Coleta ${coleta.numero_coleta} vence em ${Math.abs(horasAtraso)} horas`,
          numero: coleta.numero_coleta || "",
        };
      }

      return null;
    },
    [],
  );

  // Som, aviso do navegador e push do mesmo alerta.
  const avisarUsuario = useCallback(
    (alertType: "critical" | "warning", message: string, alertKey: string) => {
      if (config.soundEnabled) {
        cancelamentosRef.current.push(playAlertSound(alertType));
      }

      const title = tituloDoAlerta(alertType);

      // Aviso com a aba aberta.
      if (permission === "granted") {
        const cancelarAviso = showBrowserNotification(title, {
          body: message,
          tag: alertKey,
          onClick: () => {
            window.location.href = "/sla-dashboard";
          },
        });
        if (cancelarAviso) cancelamentosRef.current.push(cancelarAviso);
      }

      // Alerta com a aba fechada: o aviso acima so aparece com o navegador
      // aberto. O push cobre quem esta na rua e precisa saber do atraso antes
      // de o cliente ligar (ficha O-01).
      if (config.pushEnabled) {
        void enviarAlertaSLAPush({ title, message, tag: alertKey });
      }
    },
    [config, permission],
  );

  // Handle SLA alert
  const handleSLAAlert = useCallback(
    (
      alertType: "critical" | "warning",
      message: string,
      numero: string,
      recordType: "entrega" | "coleta",
    ) => {
      const alertKey = `${recordType}-${numero}`;

      // Don't notify for the same alert twice in this session
      if (processedIds.current.has(alertKey)) return;

      // Check if this type of alert is enabled
      if (alertType === "critical" && !config.criticalAlerts) return;
      if (alertType === "warning" && !config.warningAlerts) return;
      if (!config.enabled) return;

      processedIds.current.add(alertKey);
      avisarUsuario(alertType, message, alertKey);

      // Also show in-app toast
      toast({
        title: tituloDoAlerta(alertType),
        description: message,
        variant: alertType === "critical" ? "destructive" : "default",
      });
    },
    [config, avisarUsuario, toast],
  );

  // Poll for SLA changes instead of Realtime (tables removed from publication for security)
  useEffect(() => {
    if (!config.enabled) return;
    // O painel do cabecalho monta este hook so para ler/gravar a configuracao:
    // dois lacos de polling ao mesmo tempo duplicariam os alertas.
    if (options.monitorar === false) return;

    let lastCheckedAt = new Date().toISOString();

    const interval = setInterval(async () => {
      // Check entregas
      const { data: entregas } = await supabase
        .from("entregas")
        .select("id, numero_entrega, status, previsao_entrega")
        .gt("updated_at", lastCheckedAt)
        .limit(50);

      if (entregas) {
        for (const e of entregas) {
          const alert = checkEntregaSLA(
            e as Parameters<typeof checkEntregaSLA>[0],
          );
          if (alert)
            handleSLAAlert(alert.type, alert.message, alert.numero, "entrega");
        }
      }

      // Check coletas
      const { data: coletas } = await supabase
        .from("coletas")
        .select("id, numero_coleta, status, data_prevista_coleta")
        .gt("updated_at", lastCheckedAt)
        .limit(50);

      if (coletas) {
        for (const c of coletas) {
          const alert = checkColetaSLA(
            c as Parameters<typeof checkColetaSLA>[0],
          );
          if (alert)
            handleSLAAlert(alert.type, alert.message, alert.numero, "coleta");
        }
      }

      lastCheckedAt = new Date().toISOString();
    }, 60000); // Check every 60s

    return () => clearInterval(interval);
  }, [
    config.enabled,
    options.monitorar,
    checkEntregaSLA,
    checkColetaSLA,
    handleSLAAlert,
  ]);

  // Clear processed IDs periodically (every hour)
  useEffect(() => {
    const interval = setInterval(
      () => {
        processedIds.current.clear();
      },
      60 * 60 * 1000,
    );

    return () => clearInterval(interval);
  }, []);

  return {
    permission,
    config,
    setConfig,
    requestPermission,
    isSupported: isNotificationSupported(),
  };
}
