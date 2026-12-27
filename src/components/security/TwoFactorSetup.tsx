import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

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
import { useToast } from "@/hooks/ui/use-toast";
import {
  Shield,
  ShieldCheck,
  ShieldOff,
  Loader2,
  AlertTriangle,
} from "lucide-react";
import { AvisoMfaIniciado } from "@/components/security/AvisoMfaIniciado";
import { ConfigurarMfaDialog } from "@/components/security/ConfigurarMfaDialog";
import { descartarFatorIniciadoMfa } from "@/components/security/descartarFatorIniciadoMfa";
import { StepProgress } from "@/components/common/StepProgress";
import { ETAPAS_MFA } from "@/components/security/etapasMfa";
import { registrarEventoSeguranca } from "@/lib/registrarEventoSeguranca";

interface TwoFactorSetupProps {
  onStatusChange?: () => void;
}

export function TwoFactorSetup({ onStatusChange }: TwoFactorSetupProps) {
  const [isEnabling, setIsEnabling] = useState(false);

  const [isLoading, setIsLoading] = useState(false);
  const [qrCode, setQrCode] = useState<string | null>(null);
  const [secret, setSecret] = useState<string | null>(null);
  const [factorId, setFactorId] = useState<string | null>(null);
  const [verificationCode, setVerificationCode] = useState("");
  const [showDisableDialog, setShowDisableDialog] = useState(false);
  const [mfaEnabled, setMfaEnabled] = useState(false);
  const [copied, setCopied] = useState(false);
  // Etapa 103 do plano de UX (implementada só no `MFAEnroll`, que nunca foi montado): sair pelo
  // "Cancelar" no meio da ativação deixava um fator TOTP **não verificado** pendurado na conta.
  // Aqui o aviso existe na tela que está de fato em uso e a saída descarta o fator iniciado.
  const [avisoSaida, setAvisoSaida] = useState(false);

  const { toast } = useToast();
  const checkMfaStatus = async () => {
    try {
      const { data, error } = await supabase.auth.mfa.listFactors();
      if (error) throw error;

      const totpFactors = data.totp || [];
      const verifiedFactor = totpFactors.find((f) => f.status === "verified");
      setMfaEnabled(!!verifiedFactor);
      if (verifiedFactor) {
        setFactorId(verifiedFactor.id);
      }
    } catch {
      // Error handled by MFA hook
    }
  };

  // Check MFA status on mount (agendado: a checagem faz setState).
  useEffect(() => {
    const timer = setTimeout(() => {
      void checkMfaStatus();
    }, 0);
    return () => clearTimeout(timer);
    // checkMfaStatus so depende de setState/estado estavel.
  }, []);

  const handleEnableMfa = async () => {
    setIsLoading(true);
    try {
      const { data, error } = await supabase.auth.mfa.enroll({
        factorType: "totp",
        friendlyName: "Loggi Flow Authenticator",
      });

      if (error) throw error;

      setQrCode(data.totp.qr_code);
      setSecret(data.totp.secret);
      setFactorId(data.id);
      setIsEnabling(true);
    } catch (error: unknown) {
      const errorMessage =
        error instanceof Error ? error.message : "Erro desconhecido";
      toast({
        title: "Erro ao configurar 2FA",
        description: errorMessage,
        variant: "destructive",
      });
    } finally {
      setIsLoading(false);
    }
  };

  const handleVerifyAndEnable = async () => {
    if (!factorId || verificationCode.length !== 6) return;

    setIsLoading(true);
    try {
      const { error } = await supabase.auth.mfa.challengeAndVerify({
        factorId,
        code: verificationCode,
      });

      if (error) throw error;

      setMfaEnabled(true);
      setIsEnabling(false);
      setVerificationCode("");
      toast({ title: "2FA ativado com sucesso!" });
      // Registrar e acessorio: falha aqui nao desfaz a ativacao.
      void registrarEventoSeguranca({
        event_type: "mfa_enabled",
        description: "2FA foi ativado para a conta",
      }).catch(() => undefined);
      onStatusChange?.();
    } catch (error: unknown) {
      const errorMessage =
        error instanceof Error ? error.message : "Código inválido";
      toast({
        title: "Código inválido",
        description: errorMessage,
        variant: "destructive",
      });
    } finally {
      setIsLoading(false);
    }
  };

  const handleDisableMfa = async () => {
    if (!factorId) return;

    setIsLoading(true);
    try {
      const { error } = await supabase.auth.mfa.unenroll({
        factorId,
      });

      if (error) throw error;

      setMfaEnabled(false);
      setFactorId(null);
      setShowDisableDialog(false);
      toast({ title: "2FA desativado" });
      void registrarEventoSeguranca({
        event_type: "mfa_disabled",
        description: "2FA foi desativado para a conta",
        severity: "warning",
      }).catch(() => undefined);
      onStatusChange?.();
    } catch (error: unknown) {
      const errorMessage =
        error instanceof Error ? error.message : "Erro desconhecido";
      toast({
        title: "Erro ao desativar 2FA",
        description: errorMessage,
        variant: "destructive",
      });
    } finally {
      setIsLoading(false);
    }
  };

  const descartarInscricaoIniciada = async () => {
    if (!factorId) return;
    const erro = await descartarFatorIniciadoMfa(factorId);
    toast(
      erro
        ? {
            title: "Configuração iniciada não foi removida",
            description: `Não foi possível descartar o fator: ${erro}. Tente novamente em Segurança.`,
            variant: "destructive",
          }
        : {
            title: "Configuração descartada",
            description:
              "O fator iniciado foi removido da conta. Você pode começar de novo quando quiser.",
          },
    );
  };

  const cancelarDuranteAtivacao = () => {
    setIsEnabling(false);
    if (factorId) setAvisoSaida(true);
  };

  const sairMesmoAssim = async () => {
    setAvisoSaida(false);
    await descartarInscricaoIniciada();
    setFactorId(null);
    setQrCode(null);
    setSecret(null);
    setVerificationCode("");
  };

  const copySecret = () => {
    if (secret) {
      navigator.clipboard.writeText(secret);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  return (
    <>
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Shield className="h-5 w-5" />
            Autenticação de Dois Fatores (2FA)
          </CardTitle>
          <CardDescription>
            Adicione uma camada extra de segurança à sua conta usando um
            aplicativo autenticador. Com o 2FA ativo, os dados só são liberados
            depois do código
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex items-center justify-between p-4 rounded-lg bg-muted/50">
            <div className="flex items-center gap-3">
              {mfaEnabled ? (
                <div className="p-2 rounded-full bg-success/10">
                  <ShieldCheck className="h-6 w-6 text-success" />
                </div>
              ) : (
                <div className="p-2 rounded-full bg-warning/10">
                  <ShieldOff className="h-6 w-6 text-warning" />
                </div>
              )}
              <div>
                <p className="font-medium">
                  {mfaEnabled ? "2FA Ativado" : "2FA Desativado"}
                </p>
                <p className="text-sm text-muted-foreground">
                  {mfaEnabled
                    ? "Sua conta está protegida com autenticação de dois fatores"
                    : "Ative para aumentar a segurança da sua conta"}
                </p>
              </div>
            </div>

            {mfaEnabled ? (
              <Button
                variant="outline"
                onClick={() => setShowDisableDialog(true)}
                className="text-destructive hover:text-destructive"
              >
                Desativar
              </Button>
            ) : (
              <Button onClick={handleEnableMfa} disabled={isLoading}>
                {isLoading ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    Configurando...
                  </>
                ) : (
                  <>
                    <ShieldCheck className="mr-2 h-4 w-4" />
                    Ativar 2FA
                  </>
                )}
              </Button>
            )}
          </div>

          {/* Etapa 1 de 2, só enquanto o 2FA não está ativo: com o 2FA ligado
              não há fluxo em andamento para medir. */}
          {!mfaEnabled && (
            <StepProgress steps={ETAPAS_MFA} currentStep={0} size="sm" />
          )}

          <div className="text-sm text-muted-foreground space-y-2">
            <p className="font-medium">Aplicativos recomendados:</p>
            <ul className="list-disc list-inside space-y-1">
              <li>Google Authenticator</li>
              <li>Microsoft Authenticator</li>
              <li>Authy</li>
              <li>1Password</li>
            </ul>
          </div>
        </CardContent>
      </Card>

      {/* Enable 2FA Dialog */}
      <ConfigurarMfaDialog
        open={isEnabling}
        qrCode={qrCode}
        secret={secret}
        copied={copied}
        codigo={verificationCode}
        onCodigo={setVerificationCode}
        onCopiarSegredo={copySecret}
        onCancelar={cancelarDuranteAtivacao}
        onVerificar={handleVerifyAndEnable}
        verificando={isLoading}
      />

      <AvisoMfaIniciado
        open={avisoSaida}
        onContinuar={() => {
          setAvisoSaida(false);
          setIsEnabling(true);
        }}
        onSair={() => void sairMesmoAssim()}
      />

      {/* Disable 2FA Confirmation */}
      <AlertDialog open={showDisableDialog} onOpenChange={setShowDisableDialog}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle className="flex items-center gap-2">
              <AlertTriangle className="h-5 w-5 text-warning" />
              Desativar 2FA
            </AlertDialogTitle>
            <AlertDialogDescription>
              Tem certeza que deseja desativar a autenticação de dois fatores?
              <br />
              <br />
              Isso tornará sua conta menos segura e você perderá a proteção
              adicional contra acessos não autorizados.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleDisableMfa}
              disabled={isLoading}
              className="bg-destructive hover:bg-destructive/90"
            >
              {isLoading ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Desativando...
                </>
              ) : (
                "Desativar 2FA"
              )}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
