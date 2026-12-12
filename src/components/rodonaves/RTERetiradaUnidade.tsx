import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { AlertTriangle, Copy, MapPin, MessageCircle, Phone, Clock } from "lucide-react";
import { toast } from "sonner";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { supabase } from "@/integrations/supabase/client";
import { useWhatsAppNotification } from "@/hooks/notifications/useWhatsAppNotification";
import {
  cepDoEndereco,
  localDeRetirada,
  unidadeDeRetirada,
  type LocalDeRetirada,
} from "@/lib/rodonaves";

interface RTERetiradaUnidadeProps {
  entregaId: string;
  /** `entregas.endereco_entrega` — o CEP do destino vive no texto. */
  enderecoEntrega: string;
  numeroEntrega: string;
  /** `entregas.contato_cliente`, ja preenchido pelo formulario de envio. */
  contatoCliente: string | null;
  /** "Retirada na filial" no envio; "Devolucao na filial" na logistica reversa. */
  titulo?: string;
}

/**
 * Etapa 096: mostra a filial onde o cliente retira e manda o endereco no
 * WhatsApp. A unidade sai de `malha_cep` (CEP -> unidade) e o endereco de
 * `unidades_transportadora`; quando falta cadastro a tela diz exatamente o que
 * falta, em vez de esconder a retirada.
 */
export function RTERetiradaUnidade({
  entregaId,
  enderecoEntrega,
  numeroEntrega,
  contatoCliente,
  titulo = "Retirada na filial",
}: RTERetiradaUnidadeProps) {
  const cep = cepDoEndereco(enderecoEntrega);
  const [telefone, setTelefone] = useState(contatoCliente?.trim() ?? "");
  const { isSending, whatsappAtivo, sendPickupInstructions } =
    useWhatsAppNotification();

  const { data: local, isLoading } = useQuery({
    queryKey: ["rte-retirada-unidade", cep],
    enabled: Boolean(cep),
    queryFn: async (): Promise<LocalDeRetirada | null> => {
      if (!cep) return null;
      const { data, error } = await supabase
        .from("malha_cep")
        .select(
          "cep_inicial, unidades_transportadora(codigo, nome, cidade, uf, logradouro, numero, complemento, bairro, cep, telefone, horario_funcionamento)",
        )
        .eq("cep_inicial", cep)
        .eq("atendido", true)
        .order("consultado_em", { ascending: false })
        .limit(1);
      if (error) throw error;
      const linha = data?.[0]?.unidades_transportadora as unknown;
      if (!linha || typeof linha !== "object") return null;
      return localDeRetirada(
        unidadeDeRetirada(linha as Record<string, unknown>),
      );
    },
  });

  if (!cep) {
    return (
      <div className="rounded-lg border border-warning/30 bg-warning/10 p-3 text-xs flex items-start gap-2">
        <AlertTriangle className="w-4 h-4 text-warning shrink-0 mt-0.5" />
        <span>
          O endereco da entrega nao tem CEP — sem isso nao da para descobrir a
          filial de retirada.
        </span>
      </div>
    );
  }

  if (isLoading) {
    return <p className="text-xs text-muted-foreground">Buscando filial de retirada...</p>;
  }

  if (!local) {
    return (
      <div className="rounded-lg border border-warning/30 bg-warning/10 p-3 text-xs flex items-start gap-2">
        <AlertTriangle className="w-4 h-4 text-warning shrink-0 mt-0.5" />
        <span>
          CEP {cep} sem malha gravada. Rode &quot;Conferir malha&quot; na aba
          Conta para descobrir a unidade que atende esse destino.
        </span>
      </div>
    );
  }

  const copiar = async () => {
    const texto = [
      local.unidade.nome ?? local.unidade.codigo,
      local.endereco,
      local.cidadeUf,
      local.cepFormatado ? `CEP ${local.cepFormatado}` : null,
    ]
      .filter(Boolean)
      .join(" - ");
    try {
      await navigator.clipboard.writeText(texto);
      toast.success("Endereco copiado");
    } catch {
      toast.error("Nao foi possivel copiar o endereco");
    }
  };

  const enviar = () => {
    if (!telefone.trim()) {
      toast.error("Informe o telefone do cliente");
      return;
    }
    void sendPickupInstructions(telefone.trim(), entregaId);
  };

  return (
    <div className="rounded-xl border border-border/60 bg-muted/30 p-3 space-y-2">
      <div className="flex items-center gap-2">
        <MapPin className="w-4 h-4 text-primary" />
        <span className="text-sm font-semibold">{titulo}</span>
        <Badge variant="outline" className="text-[10px]">
          {local.unidade.nome ?? local.unidade.codigo}
        </Badge>
      </div>

      {local.disponivel ? (
        <div className="text-xs space-y-1">
          <p>{local.endereco}</p>
          <p className="text-muted-foreground">
            {[local.cidadeUf, local.cepFormatado ? `CEP ${local.cepFormatado}` : null]
              .filter(Boolean)
              .join(" · ")}
          </p>
          {local.unidade.telefone ? (
            <p className="flex items-center gap-1 text-muted-foreground">
              <Phone className="w-3 h-3" /> {local.unidade.telefone}
            </p>
          ) : null}
          {local.unidade.horarioFuncionamento ? (
            <p className="flex items-center gap-1 text-muted-foreground">
              <Clock className="w-3 h-3" /> {local.unidade.horarioFuncionamento}
            </p>
          ) : null}
        </div>
      ) : (
        <p className="text-xs text-warning">
          Falta cadastrar {local.pendencias.join(", ")} desta unidade na aba
          Conta para enviar o endereco ao cliente.
        </p>
      )}

      <div className="flex flex-wrap items-center gap-2">
        <Button size="sm" variant="outline" onClick={() => void copiar()}>
          <Copy className="w-4 h-4 mr-1" /> Copiar endereco
        </Button>
        <Input
          value={telefone}
          onChange={(e) => setTelefone(e.target.value)}
          placeholder="Telefone do cliente"
          className="h-9 w-44"
          aria-label="Telefone do cliente para envio da retirada"
        />
        <Button
          size="sm"
          onClick={enviar}
          disabled={
            !local.disponivel || isSending || !whatsappAtivo || !telefone.trim()
          }
          title={
            whatsappAtivo
              ? "Envia a filial de retirada no WhatsApp do cliente"
              : "Ative a flag whatsapp_notifications_enabled em Configuracoes"
          }
        >
          <MessageCircle className="w-4 h-4 mr-1" />
          {isSending ? "Enviando..." : "Enviar no WhatsApp"}
        </Button>
        <span className="text-[11px] text-muted-foreground">Pedido {numeroEntrega}</span>
      </div>
    </div>
  );
}
