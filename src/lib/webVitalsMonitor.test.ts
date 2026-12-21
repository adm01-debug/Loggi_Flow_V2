import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  assinarWebVitals,
  limparWebVitals,
  obterWebVitals,
  registrarWebVital,
} from "@/lib/webVitalsMonitor";

describe("webVitalsMonitor", () => {
  beforeEach(() => limparWebVitals());

  it("guarda apenas a medicao mais recente de cada tipo por rota", () => {
    registrarWebVital({ metric: "LCP", value: 1000, rota: "/a", quando: 1 });
    registrarWebVital({ metric: "LCP", value: 2000, rota: "/a", quando: 2 });
    registrarWebVital({ metric: "LCP", value: 900, rota: "/b", quando: 3 });

    const lcp = obterWebVitals().filter((item) => item.metric === "LCP");
    expect(lcp).toHaveLength(2);
    expect(lcp.find((item) => item.rota === "/a")?.value).toBe(2000);
  });

  it("avisa os ouvintes a cada registro e para ao cancelar a assinatura", () => {
    const ouvinte = vi.fn();
    const cancelar = assinarWebVitals(ouvinte);
    registrarWebVital({ metric: "CLS", value: 0.2, rota: "/a", quando: 1 });
    expect(ouvinte).toHaveBeenCalledTimes(1);

    cancelar();
    registrarWebVital({ metric: "CLS", value: 0.3, rota: "/a", quando: 2 });
    expect(ouvinte).toHaveBeenCalledTimes(1);
  });

  it("ignora valores invalidos", () => {
    registrarWebVital({ metric: "INP", value: Number.NaN, rota: "/a", quando: 1 });
    expect(obterWebVitals()).toHaveLength(0);
  });
});
