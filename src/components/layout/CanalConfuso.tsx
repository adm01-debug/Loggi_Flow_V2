/**
 * Etapa 199: canal curto dentro do app. Botao discreto no canto, presente em
 * qualquer tela: abre um campo de texto e grava rota + comentario no canal de
 * telemetria. Nada de ticket para dizer que uma tela confunde.
 */
import { useState } from "react";
import { useLocation } from "react-router-dom";
import { Loader2, MessageCircleQuestion, Send } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Textarea } from "@/components/ui/textarea";
import { useAuth } from "@/hooks/auth/useAuth";
import { useNavigationHistory } from "@/hooks/common/useNavigationHistory";
import { toast } from "sonner";
import { registrarConfusao } from "@/features/telemetria/canalConfuso";

const MAX_CARACTERES = 500;

export function CanalConfuso() {
  const { pathname } = useLocation();
  const { currentLabel } = useNavigationHistory();
  const { user } = useAuth();
  const [aberto, setAberto] = useState(false);
  const [comentario, setComentario] = useState("");
  const [enviando, setEnviando] = useState(false);

  if (!user?.id) return null;

  const enviar = async () => {
    const limpo = comentario.trim();
    if (limpo.length === 0) return;
    setEnviando(true);
    try {
      await registrarConfusao(pathname, currentLabel, limpo, user.id);
      toast.success("Obrigado. Sua observacao foi enviada.");
      setComentario("");
      setAberto(false);
    } catch (erro) {
      toast.error(erro instanceof Error ? erro.message : "Nao foi possivel enviar.");
    } finally {
      setEnviando(false);
    }
  };

  return (
    <Popover open={aberto} onOpenChange={setAberto}>
      <PopoverTrigger asChild>
        <Button
          type="button"
          variant="secondary"
          size="sm"
          className="fixed bottom-24 right-4 z-40 gap-1.5 rounded-full shadow-md md:bottom-6"
          aria-label="Algo confuso nesta tela?"
        >
          <MessageCircleQuestion className="h-4 w-4" />
          <span className="hidden sm:inline text-xs">Algo confuso?</span>
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" side="top" className="w-80 space-y-2">
        <p className="text-sm font-medium">Algo confuso nesta tela?</p>
        <p className="text-xs text-muted-foreground">
          Tela: {currentLabel} ({pathname})
        </p>
        <Textarea
          value={comentario}
          onChange={(evento) => setComentario(evento.target.value.slice(0, MAX_CARACTERES))}
          placeholder="O que confundiu? Um botao que nao parece botao, um nome estranho, um passo que nao faz sentido…"
          rows={3}
          className="text-sm"
        />
        <div className="flex items-center justify-between">
          <span className="text-[10px] text-muted-foreground">
            {comentario.length}/{MAX_CARACTERES}
          </span>
          <Button size="sm" onClick={() => void enviar()} disabled={enviando || comentario.trim().length === 0}>
            {enviando ? (
              <Loader2 className="h-3.5 w-3.5 mr-1.5 animate-spin" />
            ) : (
              <Send className="h-3.5 w-3.5 mr-1.5" />
            )}
            Enviar
          </Button>
        </div>
      </PopoverContent>
    </Popover>
  );
}
