import { AlertTriangle } from "lucide-react";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";

interface AvisoMfaIniciadoProps {
  open: boolean;
  /** Volta para a tela de ativação sem perder o segredo já gerado. */
  onContinuar: () => void;
  /** Sai e descarta o fator iniciado. */
  onSair: () => void;
}

/**
 * Etapa 103 do plano de UX: sair da ativação do 2FA pelo "Cancelar" deixava a conta meio configurada.
 * O aviso diz o que acontece e oferece continuar — usado pela tela real (`Seguranca.tsx`).
 */
export function AvisoMfaIniciado({
  open,
  onContinuar,
  onSair,
}: AvisoMfaIniciadoProps) {
  return (
    // Fechar por fora/ESC conta como "continuar": descartar o fator só quando o dono do
    // estado recebe o clique explícito em "Sair mesmo assim".
    <AlertDialog open={open} onOpenChange={(aberto) => !aberto && onContinuar()}>
      <AlertDialogContent role="alert">
        <AlertDialogHeader>
          <AlertDialogTitle className="flex items-center gap-2">
            <AlertTriangle className="h-5 w-5 text-warning" />O 2FA ainda não
            está ativo nesta conta
          </AlertDialogTitle>
          <AlertDialogDescription>
            Enquanto você não digitar o código de 6 dígitos, a conta continua
            entrando só com a senha, e o segredo mostrado não aparece de novo.
            Se você sair agora, a configuração iniciada é descartada.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel onClick={onContinuar}>
            Terminar de ativar
          </AlertDialogCancel>
          <AlertDialogAction onClick={onSair}>
            Sair mesmo assim
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
