import { AlertTriangle, Copy, Mail, MessageCircle } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { linkMailto } from "@/lib/ocorrencias/acoes";
import { buildZappConversaUrl } from "@/lib/zappWeb";
import { coletaNaoFeita, montarPedidoDeColeta } from "@/lib/coletas/pedido";

interface PedidoDeColetaProps {
  coleta: {
    numero_coleta: string;
    endereco_coleta: string;
    contato_coleta?: string | null;
    qtd_volumes?: number | null;
    peso_estimado_kg?: number | null;
    nf_fornecedor?: string | null;
    data_prevista_coleta?: string | null;
    data_efetiva_coleta?: string | null;
    status?: string | null;
    observacoes?: string | null;
    transportadora_id?: string | null;
    transportadoras?: {
      nome_fantasia?: string | null;
      whatsapp_operacional?: string | null;
    } | null;
    fornecedores?: { razao_social?: string | null; nome_fantasia?: string | null } | null;
  };
}

/**
 * Etapas 108 e 112: pedido de coleta pronto (a Braspress não tem API de coleta)
 * e aviso de coleta que não aconteceu no dia previsto.
 */
export function PedidoDeColeta({ coleta }: PedidoDeColetaProps) {
  const remetente =
    coleta.fornecedores?.nome_fantasia ??
    coleta.fornecedores?.razao_social ??
    null;
  const zappPedidoUrl = buildZappConversaUrl(
    coleta.transportadoras?.whatsapp_operacional,
    {
      ref: coleta.transportadora_id,
      texto: `Olá, preciso agendar a coleta ${coleta.numero_coleta}.`,
    },
  );

  const texto = montarPedidoDeColeta({
    numeroColeta: coleta.numero_coleta,
    transportadora: coleta.transportadoras?.nome_fantasia ?? null,
    remetente,
    enderecoColeta: coleta.endereco_coleta,
    contatoColeta: coleta.contato_coleta ?? null,
    volumes: coleta.qtd_volumes ?? null,
    pesoKg: coleta.peso_estimado_kg ?? null,
    nfs: coleta.nf_fornecedor ? [coleta.nf_fornecedor] : [],
    dataPrevista: coleta.data_prevista_coleta ?? null,
    janela: null,
    observacoes: coleta.observacoes ?? null,
  });
  const alerta = coletaNaoFeita({
    status: coleta.status ?? null,
    dataPrevista: coleta.data_efetiva_coleta ?? coleta.data_prevista_coleta ?? null,
  });

  const resumo = [
    coleta.transportadoras?.nome_fantasia ?? null,
    coleta.qtd_volumes ? `${coleta.qtd_volumes} volumes` : null,
    coleta.peso_estimado_kg
      ? `${coleta.peso_estimado_kg.toLocaleString("pt-BR")} kg`
      : null,
    coleta.nf_fornecedor ? `NF ${coleta.nf_fornecedor}` : null,
    coleta.data_prevista_coleta ? "data prevista informada" : "data a combinar",
  ]
    .filter(Boolean)
    .join(" · ");

  const copiar = async () => {
    try {
      await navigator.clipboard.writeText(`${texto.assunto}\n\n${texto.corpo}`);
      toast.success("Pedido de coleta copiado");
    } catch {
      toast.error("Não foi possível copiar o pedido");
    }
  };

  return (
    <div className="rounded-2xl border-2 border-primary/20 bg-primary/5 p-4 space-y-3">
      <div className="flex items-center gap-2 flex-wrap">
        <p className="text-sm font-black uppercase tracking-widest text-[11px]">
          Pedido de coleta
        </p>
        {alerta.alerta && (
          <Badge variant="outline" className="gap-1 border-destructive/40 text-destructive">
            <AlertTriangle className="w-3 h-3" />
            Coleta não realizada
          </Badge>
        )}
      </div>
      {alerta.alerta && (
        <p className="text-xs text-destructive">{alerta.motivo}</p>
      )}
      <p className="text-xs text-muted-foreground">
        {resumo}
      </p>
      <div className="flex flex-wrap gap-2">
        <Button size="sm" variant="outline" className="gap-1" asChild>
          <a href={linkMailto(texto)}>
            <Mail className="w-4 h-4" />
            Enviar por e-mail
          </a>
        </Button>
        {zappPedidoUrl && (
          <Button size="sm" variant="outline" className="gap-1" asChild>
            <a href={zappPedidoUrl} target="_blank" rel="noreferrer">
              <MessageCircle className="w-4 h-4" />
              WhatsApp
            </a>
          </Button>
        )}
        <Button size="sm" variant="ghost" className="gap-1" onClick={copiar}>
          <Copy className="w-4 h-4" />
          Copiar pedido
        </Button>
      </div>
    </div>
  );
}
