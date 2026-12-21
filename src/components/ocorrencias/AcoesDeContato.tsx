import { Copy, Mail, MessageCircle, PackageCheck, PhoneCall } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  EMPRESA_PADRAO,
  linkMailto,
  montarEmailSac,
  montarMensagemWhatsapp,
  montarPedidoDeComprovante,
  type DadosDeContato,
} from "@/lib/ocorrencias/acoes";
import { buildHelloChamadaUrl } from "@/lib/helloWeb";
import { buildZappConversaUrl } from "@/lib/zappWeb";

interface EntregasDoFrete {
  numero_entrega?: string | null;
  nf_remessa?: string | null;
  chave_nfe?: string | null;
  codigo_rastreamento?: string | null;
  endereco_entrega?: string | null;
  volumes?: number | null;
  peso_kg?: number | null;
  valor_nf?: number | null;
}

interface AcoesDeContatoProps {
  ocorrencia: {
    tipo_ocorrencia: string;
    descricao?: string | null;
    created_at: string;
    entrega?: EntregasDoFrete | null;
  };
  /** WhatsApp operacional da transportadora; sem ele o botao nao aparece. */
  whatsappTransportadora?: string | null;
  transportadoraId?: string | null;
}

/**
 * Etapas 096, 097 e 104 do PLANO_BRASPRESS_MULTITRANSPORTADORAS_200_ETAPAS:
 * abre o canal com o texto já montado (NF, CT-e e pedido). O destinatário é
 * escolhido no próprio cliente de e-mail/WhatsApp, porque a etapa 012 (contatos
 * em `transportadoras`) ainda não tem coluna.
 */
export function AcoesDeContato({
  ocorrencia,
  whatsappTransportadora,
  transportadoraId,
}: AcoesDeContatoProps) {
  const dados: DadosDeContato = {
    tipoOcorrencia: ocorrencia.tipo_ocorrencia,
    descricao: ocorrencia.descricao ?? null,
    abertaEm: ocorrencia.created_at,
    numeroEntrega: ocorrencia.entrega?.numero_entrega ?? null,
    nfRemessa: ocorrencia.entrega?.nf_remessa ?? null,
    chaveNfe: ocorrencia.entrega?.chave_nfe ?? null,
    codigoRastreamento: ocorrencia.entrega?.codigo_rastreamento ?? null,
    enderecoEntrega: ocorrencia.entrega?.endereco_entrega ?? null,
    volumes: ocorrencia.entrega?.volumes ?? null,
    pesoKg: ocorrencia.entrega?.peso_kg ?? null,
    valorNf: ocorrencia.entrega?.valor_nf ?? null,
    empresa: EMPRESA_PADRAO,
  };

  const email = montarEmailSac(dados);
  const pedido = montarPedidoDeComprovante(dados);
  const whatsapp = montarMensagemWhatsapp(dados);

  // Canal oficial: a conversa abre no Zapp Web V2, do numero da empresa, e
  // fica com historico e em fila — o `wa.me` levava para o WhatsApp pessoal.
  const zappWhatsappUrl = buildZappConversaUrl(whatsappTransportadora, {
    ref: transportadoraId,
    texto: whatsapp,
  });

  // Ligar tambem sai pelo canal da empresa: o Hello preenche o softphone da
  // central (fila, gravacao e historico) em vez de mandar o operador discar do
  // celular dele. Mesmo numero operacional do WhatsApp; sem numero completo no
  // cadastro, `null` e o botao nao aparece.
  const helloChamadaUrl = buildHelloChamadaUrl(whatsappTransportadora, {
    ref: transportadoraId,
  });

  const copiar = async (texto: string, rotulo: string) => {
    try {
      await navigator.clipboard.writeText(texto);
      toast.success(`${rotulo} copiado`);
    } catch {
      toast.error("Não foi possível copiar o texto");
    }
  };

  return (
    <div className="rounded-lg border p-3 space-y-2">
      <p className="text-sm font-medium">Falar com o SAC</p>
      <p className="text-xs text-muted-foreground">
        O texto já vai com pedido, NF, CT-e e prazo. Escolha o contato no
        e-mail/WhatsApp.
      </p>
      <div className="flex flex-wrap gap-2">
        <Button size="sm" variant="outline" className="gap-1" asChild>
          <a href={linkMailto(email)}>
            <Mail className="w-4 h-4" />
            E-mail ao SAC
          </a>
        </Button>
        <Button size="sm" variant="outline" className="gap-1" asChild>
          <a href={linkMailto(pedido)}>
            <PackageCheck className="w-4 h-4" />
            Pedir comprovante
          </a>
        </Button>
        {zappWhatsappUrl && (
          <Button size="sm" variant="outline" className="gap-1" asChild>
            <a href={zappWhatsappUrl} target="_blank" rel="noreferrer">
              <MessageCircle className="w-4 h-4" />
              WhatsApp
            </a>
          </Button>
        )}
        {helloChamadaUrl && (
          <Button size="sm" variant="outline" className="gap-1" asChild>
            <a href={helloChamadaUrl} target="_blank" rel="noreferrer">
              <PhoneCall className="w-4 h-4" />
              Ligar
            </a>
          </Button>
        )}
        <Button
          size="sm"
          variant="ghost"
          className="gap-1"
          onClick={() =>
            copiar(`${email.assunto}\n\n${email.corpo}`, "E-mail do SAC")
          }
        >
          <Copy className="w-4 h-4" />
          Copiar e-mail
        </Button>
      </div>
    </div>
  );
}
