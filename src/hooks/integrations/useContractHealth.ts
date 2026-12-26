import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { QUERY_STALE_TIME } from "@/lib/queryConfig";

/**
 * Saúde da validação de contrato das integrações (`contract_test_logs`).
 *
 * Seis edge functions de entrada gravam aqui, por requisição, se o payload recebido
 * passou na validação (`supabase/functions/_shared/registrarContratoLog.ts:31-52`).
 * A tabela tinha só policy de INSERT e nenhuma tela: o app lia zero linha sem erro.
 * A migration `20261207013000` liberou o SELECT para admin e a
 * `20261207013500` criou `contract_health_summary(p_dias)`, que agrega por integração
 * e exige admin dentro da função (usuário comum recebe `access denied`, não zero).
 *
 * `sondaLegado` separa as linhas escritas pela sonda de segurança do próprio repo
 * (`tests/security/integrations-access.spec.ts:141` posta `{"invalid":"__fuzz__"}` em
 * produção): medido em 2026-12-07, as 1512 linhas da tabela eram todas assim e nenhuma
 * veio de transportadora. Sem essa separação o painel acusaria 1512 rejeições reais.
 */
export interface SaudeContrato {
  integracao: string;
  total: number;
  invalidos: number;
  /** Quantas das linhas inválidas vieram da sonda de teste, não de parceiro. */
  sondaLegado: number;
  /** Inválidos que não são sonda — o número que importa para a operação. */
  invalidosReais: number;
  latenciaMediaMs: number | null;
  ultimoEm: string | null;
  ultimoErro: string | null;
  /** `ok` sem rejeição real, `alerta` com rejeição real, `ruido` só sonda. */
  situacao: "ok" | "alerta" | "ruido";
}

interface LinhaResumo {
  integracao: string;
  total: number | string;
  invalidos: number | string;
  sonda_legado: number | string;
  latencia_media_ms: number | string | null;
  ultimo_em: string | null;
  ultimo_erro: string | null;
}

/** `bigint`/`numeric` chegam do PostgREST como número ou string, conforme o tamanho. */
function numero(valor: number | string | null): number {
  if (valor === null) return 0;
  const n = typeof valor === "number" ? valor : Number(valor);
  return Number.isFinite(n) ? n : 0;
}

/**
 * `errors` é jsonb (`["campo: mensagem"]`); a RPC devolve o texto cru. Mostra só a
 * primeira mensagem — nome de campo e texto fixo do validador, sem valor do payload.
 */
export function primeiroErro(bruto: string | null): string | null {
  if (!bruto) return null;
  try {
    const lista: unknown = JSON.parse(bruto);
    if (Array.isArray(lista) && typeof lista[0] === "string") return lista[0];
  } catch {
    // não era JSON: segue com o texto como veio
  }
  return bruto;
}

export function mapearResumo(linha: LinhaResumo): SaudeContrato {
  const total = numero(linha.total);
  const invalidos = numero(linha.invalidos);
  const sondaLegado = Math.min(numero(linha.sonda_legado), invalidos);
  const invalidosReais = invalidos - sondaLegado;
  const media =
    linha.latencia_media_ms === null ? null : numero(linha.latencia_media_ms);
  let situacao: SaudeContrato["situacao"] = "ok";
  if (invalidosReais > 0) situacao = "alerta";
  else if (invalidos > 0) situacao = "ruido";
  return {
    integracao: linha.integracao,
    total,
    invalidos,
    sondaLegado,
    invalidosReais,
    latenciaMediaMs: media,
    ultimoEm: linha.ultimo_em,
    ultimoErro: primeiroErro(linha.ultimo_erro),
    situacao,
  };
}

export function useContractHealth(dias = 90) {
  return useQuery({
    queryKey: ["contract-health", dias],
    queryFn: async (): Promise<SaudeContrato[]> => {
      const { data, error } = await supabase.rpc(
        "contract_health_summary" as never,
        { p_dias: dias } as never,
      );
      if (error) throw error;
      return ((data ?? []) as unknown as LinhaResumo[]).map(mapearResumo);
    },
    staleTime: QUERY_STALE_TIME.DASHBOARD,
  });
}

export default useContractHealth;
