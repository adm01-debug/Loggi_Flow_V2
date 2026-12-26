import { CheckCircle, Copy, Loader2, QrCode } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  InputOTP,
  InputOTPGroup,
  InputOTPSlot,
} from "@/components/ui/input-otp";
import { StepProgress } from "@/components/common/StepProgress";
import { ETAPAS_MFA } from "@/components/security/etapasMfa";

interface ConfigurarMfaDialogProps {
  open: boolean;
  qrCode: string | null;
  secret: string | null;
  copied: boolean;
  codigo: string;
  onCodigo: (valor: string) => void;
  onCopiarSegredo: () => void;
  /** Sair da ativação: quem chama decide se avisa antes (etapa 103). */
  onCancelar: () => void;
  onVerificar: () => void;
  verificando: boolean;
}

/** Tela de ativação do 2FA (QR + segredo + código), extraída de `TwoFactorSetup` para caber o limite. */
export function ConfigurarMfaDialog({
  open,
  qrCode,
  secret,
  copied,
  codigo,
  onCodigo,
  onCopiarSegredo,
  onCancelar,
  onVerificar,
  verificando,
}: ConfigurarMfaDialogProps) {
  return (
    <Dialog
      open={open}
      onOpenChange={(aberto) => {
        if (!aberto) onCancelar();
      }}
    >
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <QrCode className="h-5 w-5" />
            Configurar 2FA
          </DialogTitle>
          <DialogDescription>
            Escaneie o QR code com seu aplicativo autenticador
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          {/* Etapa 2 de 2: o card de `TwoFactorSetup` é a etapa 1. */}
          <StepProgress steps={ETAPAS_MFA} currentStep={1} size="sm" />

          {qrCode && (
            <div className="flex justify-center p-4 bg-white rounded-lg">
              <img
                src={qrCode}
                alt="QR Code para 2FA"
                width={192}
                height={192}
                className="w-48 h-48"
              />
            </div>
          )}

          {secret && (
            <div className="space-y-2">
              <Label htmlFor="configurar-mfa-segredo">
                Ou insira este código manualmente:
              </Label>
              <div className="flex items-center gap-2">
                <Input
                  id="configurar-mfa-segredo"
                  value={secret}
                  readOnly
                  className="font-mono text-xs"
                />
                <Button variant="outline" size="icon" onClick={onCopiarSegredo}>
                  aria-label="Copiar segredo"
                  {copied ? (
                    <CheckCircle className="h-4 w-4 text-success" />
                  ) : (
                    <Copy className="h-4 w-4" />
                  )}
                </Button>
              </div>
            </div>
          )}

          <div className="space-y-2">
            <Label id="configurar-mfa-codigo-rotulo">
              Digite o código de verificação:
            </Label>
            <div className="flex justify-center">
              <InputOTP
                maxLength={6}
                value={codigo}
                onChange={onCodigo}
                aria-labelledby="configurar-mfa-codigo-rotulo"
              >
                <InputOTPGroup>
                  <InputOTPSlot index={0} />
                  <InputOTPSlot index={1} />
                  <InputOTPSlot index={2} />
                  <InputOTPSlot index={3} />
                  <InputOTPSlot index={4} />
                  <InputOTPSlot index={5} />
                </InputOTPGroup>
              </InputOTP>
            </div>
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={onCancelar}>
            Cancelar
          </Button>
          <Button
            onClick={onVerificar}
            disabled={codigo.length !== 6 || verificando}
          >
            {verificando ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                Verificando...
              </>
            ) : (
              "Verificar e Ativar"
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
