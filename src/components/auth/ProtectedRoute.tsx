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

  // Sessão AAL1 com fator já verificado: o `MFAVerify` substitui a página por
  // spinner até o código entrar. Não decidir antes disso devolvia a tela de
  // proteção vazia enquanto o portão reavaliava (o `Auth` só troca de rota
  // quando a sessão sobe a AAL2).
  if (decisao === "carregando" && fatorId) {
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
    // Só chega aqui quem tem evidência de 2FA: o nível da sessão afirmou que
    // falta elevar e a lista de fatores não respondeu, então não há id com que
    // pedir o código. Falha de rede sem essa evidência é "falha_transitoria" e
    // NÃO cai neste bloco — tirar o acesso de quem já está autenticado porque a
    // rede oscilou trancava justamente quem não tem 2FA.
    return (
      <TelaCentral>
        <div className="max-w-md space-y-4 text-center">
          <ShieldAlert className="mx-auto h-10 w-10 text-warning" />
          <h1 className="text-lg font-semibold">
            Não foi possível confirmar sua verificação em duas etapas
          </h1>
          <p className="text-sm text-muted-foreground">
            Sua conta tem verificação em duas etapas e não conseguimos carregar
            o fator para pedir o código. Verifique sua conexão e tente de novo.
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

  // `decisao === "falha_transitoria"` cai aqui de propósito: não se falou com o
  // servidor (ou a consulta estourou o prazo), então nada foi afirmado sobre 2FA
  // e quem já está autenticado segue — rede ruim não pode virar bloqueio nem
  // spinner infinito, e este portão é de experiência, não a barreira de acesso
  // (ver o topo de `@/lib/gateMfa`). Passar aqui NÃO encerra o assunto: a dúvida
  // não é veredito da sessão, o `MfaGateProvider` continua tentando com recuo e
  // a primeira resposta conclusiva passa a valer — inclusive pedir o código.
  // O "carregando" acima só aparece na primeira avaliação da sessão: o provider
  // fica acima do roteador, então o remonte de cada navegação não volta a ele.
  if (requiredRole === "admin" && !isAdmin) {
    return <Navigate to="/" replace />;
  }

  return <>{children}</>;
}
