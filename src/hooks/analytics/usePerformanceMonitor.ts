import { useEffect, useRef } from "react";
import { useLocation } from "react-router-dom";
import { useTelemetry } from "@/hooks/analytics/useTelemetry";
import { registrarWebVital } from "@/lib/webVitalsMonitor";
import { log } from "@/utils/logSeguro";

/**
 * Etapa 175: a metrica mais recente de cada tipo por rota. O `performance_lcp`
 * so era registrado uma vez (o LCP e unico no carregamento); o `performance_inp`
 * so quando passava de 200 ms. Sem esta linha, rota rapida nao tinha numero
 * nenhum para o painel mostrar.
 */
function registrarNoMonitor(
  metric: "LCP" | "INP" | "CLS",
  value: number,
  rota: string,
) {
  registrarWebVital({ metric, value, rota, quando: Date.now() });
}

export function usePerformanceMonitor() {
  const { logTelemetry } = useTelemetry();
  // A ref acompanha a ultima versao do callback fora do render (React Compiler
  // proibe escrever em ref durante a renderizacao).
  const logRef = useRef(logTelemetry);
  useEffect(() => {
    logRef.current = logTelemetry;
  }, [logTelemetry]);

  // Etapa 175: o mesmo observer acompanha a sessao inteira; a rota e lida por
  // ref para cada metrica cair na tela em que foi medida, sem reassinar os
  // observers a cada navegacao.
  const { pathname } = useLocation();
  const rotaRef = useRef(pathname);
  useEffect(() => {
    rotaRef.current = pathname;
  }, [pathname]);

  useEffect(() => {
    if (!("PerformanceObserver" in window)) return;

    // Observe Largest Contentful Paint (LCP)
    const lcpObserver = new PerformanceObserver((entryList) => {
      const entries = entryList.getEntries();
      const lastEntry = entries[entries.length - 1];

      registrarNoMonitor("LCP", lastEntry.startTime, rotaRef.current);
      logRef.current({
        severity: "info",
        category: "performance_lcp",
        message: `LCP detectado: ${lastEntry.startTime.toFixed(2)}ms`,
        metadata: {
          metric: "LCP",
          value: lastEntry.startTime,
          element: (lastEntry as PerformanceEntry & { element?: Element })
            .element?.tagName,
        },
      });
    });

    // Observe Cumulative Layout Shift (CLS)
    const clsObserver = new PerformanceObserver((entryList) => {
      let clsValue = 0;
      entryList
        .getEntries()
        .forEach(
          (
            entry: PerformanceEntry & {
              hadRecentInput?: boolean;
              value?: number;
            },
          ) => {
            if (!entry.hadRecentInput) {
              clsValue += entry.value ?? 0;
            }
          },
        );

      registrarNoMonitor("CLS", clsValue, rotaRef.current);
      if (clsValue > 0.1) {
        logRef.current({
          severity: "warning",
          category: "performance_cls",
          message: `CLS Alto detectado: ${clsValue.toFixed(4)}`,
          metadata: {
            metric: "CLS",
            value: clsValue,
          },
        });
      }
    });

    // Observe Interaction to Next Paint (INP) — sucessor do FID, que o Chrome
    // parou de reportar. A entrada "event" vem uma por evento (pointerdown,
    // pointerup, keydown) da mesma interacao; agrupar por `interactionId` evita
    // registrar o mesmo toque tres vezes.
    const interacoesRegistradas = new Set<string>();
    const inpObserver = new PerformanceObserver((entryList) => {
      entryList.getEntries().forEach((entry) => {
        const evento = entry as PerformanceEntry & {
          interactionId?: number;
          duration: number;
        };
        // Scroll e hover nao tem interactionId: nao contam para INP.
        if (!evento.interactionId) return;
        const chave = String(evento.interactionId);
        if (interacoesRegistradas.has(chave)) return;
        interacoesRegistradas.add(chave);
        // Etapa 175: o painel precisa da interacao mais lenta inclusive quando
        // ela e boa (< 200 ms); o log continua so para o caso ruim.
        registrarNoMonitor("INP", evento.duration, rotaRef.current);
        if (evento.duration < 200) return;
        logRef.current({
          severity: "warning",
          category: "performance_inp",
          message: `INP alto detectado: ${evento.duration.toFixed(2)}ms`,
          metadata: {
            metric: "INP",
            value: evento.duration,
            name: entry.name,
          },
        });
      });
    });

    try {
      lcpObserver.observe({ type: "largest-contentful-paint", buffered: true });
      clsObserver.observe({ type: "layout-shift", buffered: true });
      const opcoesInp: PerformanceObserverInit & {
        durationThreshold?: number;
      } = {
        type: "event",
        buffered: true,
        durationThreshold: 200,
      };
      inpObserver.observe(opcoesInp);
    } catch (e) {
      log.warn("PerformanceObserver observation failed:", e);
    }

    return () => {
      lcpObserver.disconnect();
      clsObserver.disconnect();
      inpObserver.disconnect();
    };
  }, []);
}
