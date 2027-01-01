/**
 * E284: pedir a corrida no Loggi (lado de saida do contrato).
 *
 * Contrato em `docs/ECOSSISTEMA-COORDENACAO/CONTRATO-E284-CORRIDA-LOGGI-LALAMOVE.md`.
 * O dinheiro e a regra moram no banco: `corrida_loggi_gravar` grava e
 * `corrida_loggi_publicar` publica `corrida.solicitada` — ou poe na fila de
 * aprovacao quando passa do teto da politica. A tela nunca decide sozinha.
 */
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";

export const TIPOS_CORRIDA = ["coleta", "entrega", "devolucao", "transferencia"] as const;
export const VEICULOS_CORRIDA = ["moto", "carro", "utilitario", "van", "caminhao"] as const;

export type TipoCorrida = (typeof TIPOS_CORRIDA)[number];
export type VeiculoCorrida = (typeof VEICULOS_CORRIDA)[number];

export interface ParadaCorrida {
  ordem: number;
  papel: "coleta" | "entrega";
  local_nome: string;
  logradouro: string;
  numero: string;
  bairro: string;
  cidade: string;
  uf: string;
  cep: string;
  complemento?: string;
  contato_nome?: string;
  contato_telefone?: string;
}

export interface PedidoCorrida {
  loggi_corrida_id: string;
  tipo: TipoCorrida;
  solicitada_em: string;
  paradas: ParadaCorrida[];
  valor_maximo: number;
  veiculo?: VeiculoCorrida | null;
  volumes?: number | null;
  peso_kg?: number | null;
  valor_declarado?: number | null;
  retirar_a_partir_de?: string | null;
  concluir_ate?: string | null;
  loggi_coleta_id?: string | null;
  loggi_entrega_id?: string | null;
  champions_pedido_id?: string | null;
  supply_pedido_compra_id?: string | null;
  champions_devolucao_id?: string | null;
}

/** Caso 3 do contrato: CEP so com 8 digitos e numero nunca vazio (`S/N`). */
export function normalizarParada(p: ParadaCorrida): ParadaCorrida {
  const cep = (p.cep ?? "").replace(/\D/g, "");
  const numero = (p.numero ?? "").trim() || "S/N";
  return { ...p, cep, numero };
}

/**
 * Caso 5 do contrato: uma parada so nao vira corrida. Devolve a mensagem que a
 * tela mostra, ou null quando o pedido pode ir.
 */
export function conferirPedido(p: PedidoCorrida): string | null {
  if (!p.loggi_corrida_id) return "Corrida sem identificador: tente de novo.";
  if ((p.paradas?.length ?? 0) < 2) {
    return "A corrida precisa de pelo menos duas paradas: a coleta e a entrega.";
  }
  const semEndereco = p.paradas.find(
    (x) => !x.local_nome?.trim() || !x.logradouro?.trim() || !x.cidade?.trim() || !x.uf?.trim(),
  );
  if (semEndereco) {
    return `Parada ${semEndereco.ordem}: preencha o nome do local, o logradouro, a cidade e a UF.`;
  }
  const cepRuim = p.paradas.find((x) => normalizarParada(x).cep.length !== 8);
  if (cepRuim) {
    return `Parada ${cepRuim.ordem}: o CEP precisa ter 8 digitos.`;
  }
  if (Number(p.valor_maximo) <= 0) {
    return "Informe o teto em reais: sem ele o Lalamove nao chama sozinho.";
  }
  return null;
}

export interface ResultadoPedidoCorrida {
  loggi_corrida_id: string;
  situacao: "publicada" | "aguardando_aprovacao";
}

export function usePedirCorrida() {
  const cliente = useQueryClient();
  return useMutation({
    mutationFn: async (pedido: PedidoCorrida): Promise<ResultadoPedidoCorrida> => {
      const recusa = conferirPedido(pedido);
      if (recusa) throw new Error(recusa);

      const paradas = pedido.paradas.map(normalizarParada);

      const { error: erroGravar } = await supabase.rpc("corrida_loggi_gravar", {
        p_loggi_corrida_id: pedido.loggi_corrida_id,
        p_tipo: pedido.tipo,
        p_solicitada_em: pedido.solicitada_em,
        p_paradas: paradas as unknown as never,
        p_valor_maximo: pedido.valor_maximo,
        p_veiculo: pedido.veiculo ?? undefined,
        p_volumes: pedido.volumes ?? undefined,
        p_peso_kg: pedido.peso_kg ?? undefined,
        p_valor_declarado: pedido.valor_declarado ?? undefined,
        p_retirar_a_partir_de: pedido.retirar_a_partir_de ?? undefined,
        p_concluir_ate: pedido.concluir_ate ?? undefined,
        p_loggi_coleta_id: pedido.loggi_coleta_id ?? undefined,
        p_loggi_entrega_id: pedido.loggi_entrega_id ?? undefined,
        p_champions_pedido_id: pedido.champions_pedido_id ?? undefined,
        p_supply_pedido_compra_id: pedido.supply_pedido_compra_id ?? undefined,
        p_champions_devolucao_id: pedido.champions_devolucao_id ?? undefined,
      });
      if (erroGravar) throw erroGravar;

      // `null` de volta quer dizer "foi para a fila de aprovacao", nao erro.
      const { data, error: erroPublicar } = await supabase.rpc("corrida_loggi_publicar", {
        p_loggi_corrida_id: pedido.loggi_corrida_id,
        p_valor_estimado: pedido.valor_maximo,
      });
      if (erroPublicar) throw erroPublicar;

      const { data: linha } = await supabase
        .from("corridas_loggi")
        .select("situacao")
        .eq("loggi_corrida_id", pedido.loggi_corrida_id)
        .maybeSingle();

      const situacao = linha?.situacao === "aguardando_aprovacao" || !data
        ? "aguardando_aprovacao"
        : "publicada";
      return { loggi_corrida_id: pedido.loggi_corrida_id, situacao };
    },
    onSuccess: (r) => {
      cliente.invalidateQueries({ queryKey: ["corridas"] });
      if (r.situacao === "aguardando_aprovacao") {
        toast.info(
          "Corrida gravada. Passou do teto: um gestor precisa aprovar antes de contratar.",
        );
      } else {
        toast.success("Corrida enviada ao Lalamove.");
      }
    },
    onError: (e: Error) => toast.error(e.message || "Nao foi possivel pedir a corrida."),
  });
}