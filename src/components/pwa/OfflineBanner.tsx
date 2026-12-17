import { WifiOff, RefreshCw, CloudOff } from "lucide-react";
import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { useOnlineStatus } from "@/hooks/common/useOnlineStatus";
import { useFilaPendencias } from "@/hooks/common/useFilaPendencias";
import { motion } from "framer-motion";

/**
 * Etapa 123 do plano de UX: antes o aviso so dizia "algumas funcionalidades
 * podem estar indisponiveis". Agora diz o que continua funcionando, o que esta
 * em fila (etapa 124) e o que fazer.
 */
export function OfflineBanner() {
  const { isOnline } = useOnlineStatus();
  const { total } = useFilaPendencias();

  const handleRetry = () => {
    window.location.reload();
  };

  if (isOnline) return null;

  const emFila =
    total === 1
      ? "1 operação aguardando conexão."
      : `${total} operações aguardando conexão.`;

  return (
    <motion.div
      initial={{ y: -100, opacity: 0 }}
      animate={{ y: 0, opacity: 1 }}
      className="fixed top-0 left-0 right-0 z-50 bg-warning text-warning-foreground"
    >
      <div className="container mx-auto px-4 py-2">
        <div className="flex items-center justify-center gap-3 text-sm">
          <WifiOff className="w-4 h-4" />
          <span className="font-medium">Você está offline</span>
          <span className="hidden sm:inline text-warning-foreground/80">
            — consultar o que já foi carregado continua funcionando; salvar
            fica em fila e envia ao reconectar.
          </span>
          <span className="text-warning-foreground/90">{emFila}</span>
          {total > 0 && (
            <Link
              to="/pendencias"
              className="underline underline-offset-2 hover:text-warning-foreground"
            >
              Ver pendências
            </Link>
          )}
          <Button
            variant="secondary"
            size="sm"
            onClick={handleRetry}
            className="ml-2 h-7 px-2 gap-1"
          >
            <RefreshCw className="w-3 h-3" />
            Tentar novamente
          </Button>
        </div>
      </div>
    </motion.div>
  );
}

// Compact offline indicator for header/status bar
export function OfflineIndicator() {
  const { isOnline } = useOnlineStatus();

  if (isOnline) return null;

  return (
    <motion.div
      initial={{ scale: 0 }}
      animate={{ scale: 1 }}
      className="flex items-center gap-1.5 px-2 py-1 rounded-full bg-warning/20 text-warning text-xs font-medium"
    >
      <CloudOff className="w-3 h-3" />
      <span>Offline</span>
    </motion.div>
  );
}
