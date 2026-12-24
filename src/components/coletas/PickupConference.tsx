/* eslint-disable max-lines */
/* eslint-disable jsx-a11y/no-static-element-interactions
   Etapa 147: o no recebe role/tabIndex/handler por spread (ACIONAVEL ou propsLinha),
   o que o jsx-a11y nao consegue provar; o comportamento ja existe e esta testado. */
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Package, AlertTriangle, Loader2, Weight, Camera, ShieldCheck, Zap, FileText } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/ui/use-toast";
import { useAuth } from "@/hooks/auth/useAuth";
import { useAudioFeedback } from "@/hooks/notifications/useAudioFeedback";
import { useRuleTriggers } from "@/hooks/logistics/useRuleTriggers";
import { Coleta as Pickup, ColetaStatus } from "./types";
import { NfAnexoUpload } from "./NfAnexoUpload";
import { QRScannerModal } from "@/components/scanner/QRScannerModal";
import { assertAtualizou } from "@/lib/conflitoVersao";
import {
  AVISO_GUARDADO_NO_APARELHO,
  calcularDivergencia,
  guardarConferenciaNoAparelho,
  montarCamposDaConferencia,
} from "./conferenciaDeColeta";
import { ConferenciaEtapas } from "./ConferenciaEtapas";
import { m, AnimatePresence } from "framer-motion";
import { ACIONAVEL, onKeyDownAcionavel } from "@/lib/cardAcionavel";

interface PickupConferenceProps {
  pickup: Pickup;
  /**
   * Avisa o dono do estado que a linha foi gravada. Pode devolver promessa: a
   * conferência espera por ela para que a releitura da coleta (e da `version`
   * nova) termine antes de a tela voltar aos botões de status.
   */
  onSuccess: () => void | Promise<void>;
}

export function PickupConference({ pickup, onSuccess }: PickupConferenceProps) {
  const { toast } = useToast();
  const { profile, user } = useAuth();
  const { onStatusChange } = useRuleTriggers();
  const [loading, setLoading] = useState(false);
  const [step, setStep] = useState<"scan" | "blind_entry">("scan");

  // No modo "Blind Entry", o usuário não vê os valores esperados inicialmente
  const [qtdRecebida, setQtdRecebida] = useState<number | "">("");
  const [pesoEfetivo, setPesoEfetivo] = useState<number | "">("");
  // `coletas.nf_fornecedor` existia no banco sem nenhum campo na tela: o
  // recebimento era fechado sem ligar a carga a nota do fornecedor.
  const [nfFornecedor, setNfFornecedor] = useState("");
  // `coletas.nf_anexo_url` tambem existia sem tela: o arquivo da nota ficava
  // fora do sistema.
  const [nfAnexoUrl, setNfAnexoUrl] = useState<string | null>(null);

  // Etapa 100: ler as etiquetas com a câmera, sem sair da conferência. Cada QR
  // lido conta como um volume recebido; a contagem cai no campo de volumes.
  const [scannerAberto, setScannerAberto] = useState(false);
  const [etiquetasLidas, setEtiquetasLidas] = useState<string[]>([]);

  const abrirScanner = () => { playAction(); setScannerAberto(true); };

  const registrarEtiqueta = (texto: string) => {
    playAction();
    setEtiquetasLidas((atuais) => {
      if (atuais.includes(texto)) return atuais;
      const novas = [...atuais, texto];
      setQtdRecebida(novas.length);
      return novas;
    });
  };

  const [divergencia, setDivergencia] = useState<{
    volumes: boolean;
    peso: boolean;
  } | null>(null);
  const { playSuccess, playError, playAction } = useAudioFeedback();

  const tocarResultado = (houveDivergencia: boolean) =>
    houveDivergencia ? playError() : playSuccess();
  const checkDivergences = () => {
    const result = calcularDivergencia(
      pickup,
      Number(qtdRecebida),
      Number(pesoEfetivo),
    );
    setDivergencia(result);
    return result.volumes || result.peso;
  };

  const handleFinish = async () => {
    if (qtdRecebida === "" || pesoEfetivo === "") {
      toast({
        title: "Dados incompletos",
        description: "Insira os valores conferidos para processar.",
        variant: "destructive",
      });
      return;
    }

    setLoading(true);
    try {
      const hasDivergence = checkDivergences();
      const status = hasDivergence ? "divergencia" : "conferencia_ok";

      const campos = montarCamposDaConferencia(pickup, {
        qtdRecebida: Number(qtdRecebida),
        pesoEfetivo: Number(pesoEfetivo),
        status: status as ColetaStatus,
        responsavel: profile?.full_name ?? user?.email ?? null,
        nfFornecedor,
        nfAnexoUrl,
      });

      // Sem rede vai para a fila do aparelho (ficha PWA-06); regras de negócio
      // só rodam sobre mudança confirmada no banco, então não disparam aqui.
      if (!navigator.onLine) {
        guardarConferenciaNoAparelho(pickup.id, pickup.version, campos);
        toast(AVISO_GUARDADO_NO_APARELHO);
        tocarResultado(hasDivergence);
        await Promise.resolve(onSuccess()).catch(() => undefined);
        return;
      }

      // Travamento otimista (ficha 01-05), mesmo padrao de PickupDialog: a
      // divergencia e calculada contra o peso esperado que esta tela leu, logo
      // gravar sem conferir a versao fecharia a conferencia sobre manifesto
      // velho. `version` nula (linha anterior a coluna) segue sem filtro.
      const consulta = supabase
        .from("coletas")
        .update(campos, { count: "exact" })
        .eq("id", pickup.id);
      const { error, count } =
        pickup.version == null
          ? await consulta
          : await consulta.eq("version", pickup.version);

      if (error) throw error;
      assertAtualizou(count);

      await onStatusChange("coleta", pickup.id, {
        status,
        qtd_recebida: Number(qtdRecebida),
        peso_efetivo: Number(pesoEfetivo),
        divergencia_percentual: pickup.peso_estimado_kg
          ? (Math.abs(Number(pesoEfetivo) - pickup.peso_estimado_kg) /
              pickup.peso_estimado_kg) *
            100
          : 0,
      });

      toast({
        title: hasDivergence
          ? "Divergência Detectada_NODE"
          : "Conferência Blindada OK",
        description: hasDivergence
          ? "Os valores inseridos não conferem com o manifesto original."
          : "Integridade total confirmada entre manifesto e físico.",
        variant: hasDivergence ? "destructive" : "default",
      });

      tocarResultado(hasDivergence);

      // A releitura do snapshot é do dono do estado; se ela falhar, a gravação
      // desta tela não deixou de acontecer — não vira "Erro na conferência".
      await Promise.resolve(onSuccess()).catch(() => undefined);
    } catch (error) {
      const errorMessage =
        error instanceof Error ? error.message : "Erro desconhecido";
      toast({
        title: "Erro na conferência",
        description: errorMessage,
        variant: "destructive",
      });
      // Relê o snapshot TAMBEM quando deu erro — sem ramo, para nao subir a
      // complexidade da funcao (o orcamento de lint esta em 77/77, sem margem).
      // Motivo: erro de conflito de versao (`MENSAGEM_CONFLITO_VERSAO`) significa
      // que a versao desta tela esta velha, e sem reler a 2a tentativa bate com a
      // MESMA versao velha — a ficha trava acusando "alterado por outro usuario"
      // sem ninguem ter mexido junto. Nos outros erros a releitura e inofensiva:
      // `onSuccess` so refaz a consulta.
      await Promise.resolve(onSuccess()).catch(() => undefined);
    } finally {
      setLoading(false);
    }
  };

  // Fallback: sem câmera (ou permissão negada), a conferência cega continua
  // funcionando pela entrada manual — nada fica travado.
  const onScanUnavailable = () => {
    playAction();
    toast({
      title: "Seguindo sem o scanner",
      description:
        "A conferência blindada não depende da câmera: informe volumes e peso na entrada manual.",
    });
    setStep("blind_entry");
  };

  return (
    <div className="space-y-6 pb-4">
      <ConferenciaEtapas
        passo={step}
        onVoltarParaLeitura={() => setStep("scan")}
      />
      <AnimatePresence mode="wait">
        {step === "scan" ? (
          <m.div
            key="scan"
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.95 }}
            className="flex flex-col gap-4"
          >
            // ACIONAVEL traz role=button e tabIndex=0 (etapa 154)
            <div
              className="bg-primary/5 p-8 rounded-[2rem] border-2 border-dashed border-primary/20 flex flex-col items-center justify-center text-center gap-4 group cursor-pointer hover:bg-primary/10 transition-all"
              onClick={abrirScanner}
              {...ACIONAVEL}
              aria-label="Abrir leitor de QR para conferir a coleta"
              onKeyDown={onKeyDownAcionavel(abrirScanner)}
            >
              <div className="p-4 rounded-full bg-primary/20 group-hover:scale-110 transition-transform">
                <Camera className="w-10 h-10 text-primary" />
              </div>
              <div>
                <p className="font-black text-xl italic tracking-tighter uppercase text-primary">
                  Ler etiquetas (QR)
                </p>
                <p className="text-xs text-muted-foreground font-medium max-w-[250px] mt-1 uppercase tracking-widest">
                  {etiquetasLidas.length > 0
                    ? `${etiquetasLidas.length} etiqueta(s) lida(s) — toque para continuar lendo`
                    : "Aponte a câmera para o QR de cada volume, sem sair da conferência"}
                </p>
              </div>
            </div>

            {etiquetasLidas.length > 0 && (
              <Button
                className="h-14 font-black uppercase tracking-widest text-xs gap-2"
                onClick={() => { playAction(); setStep("blind_entry"); }}
              >
                <Package className="w-4 h-4" />
                Conferir {etiquetasLidas.length} volume(s) lido(s)
              </Button>
            )}
            <Button
              variant="ghost"
              className="h-12 font-black uppercase tracking-widest text-xs text-muted-foreground hover:text-white"
              onClick={() => setStep("blind_entry")}
            >
              Pular para Entrada Manual Blindada
            </Button>
            <Button
              variant="ghost"
              className="h-11 font-black uppercase tracking-widest text-xs text-muted-foreground hover:text-white/60"
              onClick={onScanUnavailable}
            >
              Câmera indisponível? Seguir sem scanner
            </Button>
            <QRScannerModal open={scannerAberto} onOpenChange={setScannerAberto} continuous
              title="Ler etiquetas da coleta" description="Cada QR lido conta como um volume recebido."
              onScan={(resultado) => registrarEtiqueta(resultado.text)} />
          </m.div>
        ) : (
          <m.div
            key="entry"
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            className="space-y-6"
          >
            <div className="bg-sidebar-accent/30 p-6 rounded-[2rem] border border-white/5 backdrop-blur-sm relative overflow-hidden">
              <div className="absolute top-0 right-0 p-4 opacity-10">
                <ShieldCheck className="w-20 h-20 text-success" />
              </div>

              <div className="flex items-center gap-2 mb-6">
                <div className="w-2 h-2 rounded-full bg-success animate-ping" />
                <span className="text-xs font-black uppercase tracking-[0.4em] text-success">
                  MODO_CONFERÊNCIA_CEGA
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                <div className="space-y-3">
                  <Label htmlFor="conferencia-volumes" className="text-xs font-black uppercase tracking-[0.4em] text-muted-foreground">
                    Volumes Contados
                  </Label>
                  <div className="relative group">
                    <Package className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-primary" />
                    <Input
                      id="conferencia-volumes"
                      type="number"
                      value={qtdRecebida}
                      onChange={(e) =>
                        setQtdRecebida(
                          e.target.value === "" ? "" : Number(e.target.value),
                        )
                      }
                      placeholder="00"
                      className="pl-12 h-16 rounded-2xl bg-black/40 border-white/10 font-black text-2xl italic"
                    />
                  </div>
                </div>
                <div className="space-y-3">
                  <Label htmlFor="conferencia-peso" className="text-xs font-black uppercase tracking-[0.4em] text-muted-foreground">
                    Peso Aferido (KG)
                  </Label>
                  <div className="relative group">
                    <Weight className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-primary" />
                    <Input
                      id="conferencia-peso"
                      type="number"
                      step="0.01"
                      value={pesoEfetivo}
                      onChange={(e) =>
                        setPesoEfetivo(
                          e.target.value === "" ? "" : Number(e.target.value),
                        )
                      }
                      placeholder="0.00"
                      className="pl-12 h-16 rounded-2xl bg-black/40 border-white/10 font-black text-2xl italic"
                    />
                  </div>
                </div>
              </div>

              <div className="space-y-3 mt-6">
                <Label htmlFor="conferencia-nf-fornecedor" className="text-xs font-black uppercase tracking-[0.4em] text-muted-foreground">
                  NF do Fornecedor (opcional)
                </Label>
                <div className="relative group">
                  <FileText className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-primary" />
                  <Input
                    id="conferencia-nf-fornecedor"
                    value={nfFornecedor}
                    onChange={(e) => setNfFornecedor(e.target.value)}
                    placeholder="Número da nota"
                    className="pl-12 h-14 rounded-2xl bg-black/40 border-white/10 font-black italic"
                  />
                </div>
                <NfAnexoUpload
                  coletaId={pickup.id}
                  onUploaded={setNfAnexoUrl}
                />
              </div>
            </div>

            {divergencia && (divergencia.volumes || divergencia.peso) && (
              <Alert
                variant="destructive"
                className="bg-destructive/10 border-destructive/30 rounded-3xl p-6 shadow-xl animate-in shake-1"
              >
                <div className="flex items-center gap-4">
                  <div className="p-3 rounded-2xl bg-destructive/20">
                    <AlertTriangle className="h-8 w-8 text-destructive animate-pulse" />
                  </div>
                  <div>
                    <AlertTitle className="font-black text-lg italic tracking-tighter uppercase text-destructive">
                      Falha de Protocolo_GRID
                    </AlertTitle>
                    <AlertDescription className="text-xs font-bold uppercase tracking-widest text-destructive/70">
                      {divergencia.volumes && (
                        <p>• Discrepância na contagem de volumes.</p>
                      )}
                      {divergencia.peso && (
                        <p>• Variação de peso fora do limiar permitido.</p>
                      )}
                    </AlertDescription>
                  </div>
                </div>
              </Alert>
            )}

            <div className="flex gap-3">
              <Button
                variant="outline"
                className="flex-1 h-14 rounded-2xl font-black uppercase tracking-widest text-xs border-2"
                onClick={() => setStep("scan")}
              >
                Voltar ao Scan
              </Button>
              <Button
                className="flex-[2] h-14 rounded-2xl font-black uppercase tracking-widest text-xs bg-success text-white hover:scale-[1.02] transition-all shadow-xl shadow-success/20 group"
                onClick={handleFinish}
                disabled={loading}
              >
                {loading ? (
                  <Loader2 className="w-5 h-5 mr-3 animate-spin" />
                ) : (
                  <Zap className="w-5 h-5 mr-3 animate-pulse" />
                )}
                FINALIZAR_CONFERÊNCIA_BLINDADA
              </Button>
            </div>
          </m.div>
        )}
      </AnimatePresence>
    </div>
  );
}
