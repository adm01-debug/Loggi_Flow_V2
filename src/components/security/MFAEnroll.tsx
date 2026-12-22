import { useState } from "react";
import { useMFA } from "@/hooks/auth/useMFA";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Loader2, Smartphone, Copy, Check } from "lucide-react";
import { toast } from "sonner";
import { StepProgress, type Step } from "@/components/common/StepProgress";

interface MFAEnrollProps {
  onComplete?: () => void;
  onCancel?: () => void;
}

/**
 * Etapas 086/087 do plano de UX: as duas telas da ativacao passam a usar o
 * `StepProgress` comum, que mostra "Etapa X de 2" desde o inicio — ate aqui o
 * usuario via duas telas soltas e nao sabia quantas faltavam.
 */
const ETAPAS_MFA: Step[] = [
  {
    id: "preparar",
    title: "Preparar o aplicativo",
    description: "Baixar o autenticador e continuar",
  },
  {
    id: "confirmar",
    title: "Confirmar o codigo",
    description: "Escanear o QR e digitar os 6 digitos",
  },
];

export function MFAEnroll({ onComplete, onCancel }: MFAEnrollProps) {
  const { startEnrollment, verifyEnrollment, enrollmentData, isLoading } =
    useMFA();
  const [verificationCode, setVerificationCode] = useState("");
  const [copied, setCopied] = useState(false);
  // O passo "verify" aparece quando os dados de enrollment chegam (derivado, nao
  // em efeito); o estado manual so permite voltar para "start".
  const [enrollmentConsumido, setEnrollmentConsumido] = useState(false);
  const [enrollmentAnterior, setEnrollmentAnterior] = useState(enrollmentData);
  if (enrollmentAnterior !== enrollmentData) {
    setEnrollmentAnterior(enrollmentData);
    if (enrollmentData) setEnrollmentConsumido(false);
  }
  const step: "start" | "verify" =
    enrollmentData && !enrollmentConsumido ? "verify" : "start";
  // Etapa 103 do plano de UX: durante a ativacao, sair pelo "Cancelar" deixaria
  // uma conta meio configurada. O aviso diz o que acontece e oferece continuar.
  const [avisoSaida, setAvisoSaida] = useState(false);
  const cancelarDuranteAtivacao = () => {
    if (step === "verify" && onCancel) {
      setAvisoSaida(true);
      return;
    }
    onCancel?.();
  };

  const handleStartEnrollment = async () => {
    try {
      await startEnrollment("Loggi Flow Authenticator");
    } catch {
      // Error handled by useMFA hook
    }
  };

  const handleVerify = async () => {
    if (!enrollmentData || verificationCode.length !== 6) {
      toast.error("Digite um código de 6 dígitos");
      return;
    }

    try {
      await verifyEnrollment(enrollmentData.id, verificationCode);
      onComplete?.();
    } catch {
      // Error handled by useMFA hook
    }
  };

  const copySecret = async () => {
    if (enrollmentData?.totp.secret) {
      await navigator.clipboard.writeText(enrollmentData.totp.secret);
      setCopied(true);
      toast.success("Código copiado!");
      setTimeout(() => setCopied(false), 2000);
    }
  };

  if (step === "start") {
    return (
      <Card className="max-w-md mx-auto">
        <CardHeader className="text-center">
          <div className="mx-auto w-12 h-12 rounded-full bg-primary/10 flex items-center justify-center mb-4">
            <Smartphone className="h-6 w-6 text-primary" />
          </div>
          <CardTitle>Configurar Autenticação 2FA</CardTitle>
          <CardDescription>
            Adicione uma camada extra de segurança à sua conta usando um
            aplicativo autenticador.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <StepProgress steps={ETAPAS_MFA} currentStep={0} size="sm" />
          <div className="space-y-2 text-sm text-muted-foreground">
            <p>1. Baixe um aplicativo autenticador:</p>
            <ul className="list-disc list-inside ml-2 space-y-1">
              <li>Google Authenticator</li>
              <li>Microsoft Authenticator</li>
              <li>Authy</li>
              <li>1Password</li>
            </ul>
          </div>

          <div className="flex gap-2">
            <Button
              onClick={handleStartEnrollment}
              disabled={isLoading}
              className="flex-1"
            >
              {isLoading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Continuar
            </Button>
            {onCancel && (
              <Button variant="outline" onClick={cancelarDuranteAtivacao}>
                Cancelar
              </Button>
            )}
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="max-w-md mx-auto">
      <CardHeader className="text-center">
        <CardTitle>Escaneie o QR Code</CardTitle>
        <CardDescription>
          Use seu aplicativo autenticador para escanear o código abaixo.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        <StepProgress steps={ETAPAS_MFA} currentStep={1} size="sm" />
        {enrollmentData?.totp.qr_code && (
          <div className="flex justify-center">
            <div className="p-4 bg-white rounded-lg">
              <img
                src={enrollmentData.totp.qr_code}
                alt="QR Code para 2FA"
                width={192}
                height={192}
                className="w-48 h-48"
              />
            </div>
          </div>
        )}

        <div className="space-y-2">
          <Label className="text-sm text-muted-foreground">
            Ou digite o código manualmente:
          </Label>
          <div className="flex items-center gap-2">
            <code className="flex-1 p-2 bg-muted rounded text-xs break-all">
              {enrollmentData?.totp.secret}
            </code>
            <Button variant="outline" size="icon" onClick={copySecret}>
              {copied ? (
                <Check className="h-4 w-4 text-green-500" />
              ) : (
                <Copy className="h-4 w-4" />
              )}
            </Button>
          </div>
        </div>

        <div className="space-y-2">
          <Label htmlFor="code">Código de Verificação</Label>
          <Input
            id="code"
            type="text"
            inputMode="numeric"
            pattern="[0-9]*"
            maxLength={6}
            placeholder="000000"
            value={verificationCode}
            onChange={(e) =>
              setVerificationCode(e.target.value.replace(/\D/g, ""))
            }
            className="text-center text-2xl tracking-widest"
          />
          <p className="text-xs text-muted-foreground text-center">
            Digite o código de 6 dígitos do seu aplicativo
          </p>
        </div>

        <div className="flex gap-2">
          <Button
            onClick={handleVerify}
            disabled={isLoading || verificationCode.length !== 6}
            className="flex-1"
          >
            {isLoading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            Verificar e Ativar
          </Button>
          {onCancel && (
            <Button variant="outline" onClick={cancelarDuranteAtivacao}>
              Cancelar
            </Button>
          )}
        </div>

        {avisoSaida && (
          <div
            role="alert"
            className="rounded-lg border border-amber-500/40 bg-amber-500/10 p-3 space-y-2"
          >
            <p className="text-sm font-medium">
              O 2FA ainda não está ativo nesta conta
            </p>
            <p className="text-xs text-muted-foreground">
              Enquanto você não digitar o código de 6 dígitos, a conta continua
              entrando só com a senha. O segredo gerado aqui não será mais
              mostrado depois de sair.
            </p>
            <div className="flex gap-2">
              <Button size="sm" onClick={() => setAvisoSaida(false)}>
                Terminar de ativar
              </Button>
              <Button
                size="sm"
                variant="ghost"
                onClick={() => {
                  setAvisoSaida(false);
                  setVerificationCode("");
                  onCancel?.();
                }}
              >
                Sair mesmo assim
              </Button>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
