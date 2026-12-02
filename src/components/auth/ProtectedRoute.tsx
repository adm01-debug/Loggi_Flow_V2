import { ReactNode } from "react";
import { Navigate } from "react-router-dom";
import { useAuth } from "@/hooks/auth/useAuth";
import { useMfaGate } from "@/hooks/auth/useMfaGate";
import { MFAVerify } from "@/components/security/MFAVerify";
import { Button } from "@/components/ui/button";
import { Loader2, ShieldAlert } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";

interface ProtectedRouteProps {
  children: ReactNode;
  requiredRole?: "admin" | "user";
}

function TelaCentral({ children }: { children: ReactNode }) {
  return (
    <div className="min-h-screen flex items-center justify-center bg-background p-4">
      {children}
    </div>
  );
}

export function ProtectedRoute({
  children,
  requiredRole,
}: ProtectedRouteProps) {
  const { user, isLoading, isAdmin } = useAuth();
  // Ficha 07-01: sem este portão, uma sessão AAL1 de conta com 2FA ativado
  // entrava no sistema — o `MFAVerify` do login nem chegava a renderizar.
  const { decisao, fatorId, revalidar } = useMfaGate();

  if (isLoading) {
    return (
      <TelaCentral>
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </TelaCentral>
    );
  }

  if (!user) {
    return <Navigate to="/auth" replace />;
  }

  if (decisao === "carregando") {
    return (
      <TelaCentral>
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </TelaCentral>
    );
  }

  if (decisao === "exigir_segundo_fator" && fatorId) {
    return (
      <TelaCentral>
        <div className="w-full max-w-md">
          <MFAVerify
            factorId={fatorId}
            onSuccess={revalidar}
            onCancel={() => {
              // Cancelar o segundo fator não pode deixar a sessão AAL1 viva.
              void supabase.auth.signOut();
            }}
          />
        </div>
      </TelaCentral>
    );
  }

  if (decisao === "indeterminado") {
    // Nem o nível da sessão nem a lista de fatores responderam. Antes, falha
    // na consulta era tratada como "conta sem 2FA" e liberava — a saída
    // silenciosa da ficha 07-01. Aqui não se libera nem se tranca para sempre:
    // o usuário tenta de novo ou sai.
    return (
      <TelaCentral>
        <div className="max-w-md space-y-4 text-center">
          <ShieldAlert className="mx-auto h-10 w-10 text-warning" />
          <h1 className="text-lg font-semibold">
            Não foi possível confirmar sua verificação em duas etapas
          </h1>
          <p className="text-sm text-muted-foreground">
            O acesso fica bloqueado até a confirmação, para não liberar uma
            sessão sem o segundo fator. Verifique sua conexão e tente de novo.
          </p>
          <div className="flex justify-center gap-2">
            <Button onClick={revalidar}>Tentar de novo</Button>
            <Button
              variant="outline"
              onClick={() => {
                void supabase.auth.signOut();
              }}
            >
              Sair
            </Button>
          </div>
        </div>
      </TelaCentral>
    );
  }

  if (requiredRole === "admin" && !isAdmin) {
    return <Navigate to="/" replace />;
  }

  return <>{children}</>;
}
