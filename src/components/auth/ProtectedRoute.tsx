import { ReactNode } from "react";
import { Navigate, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "@/hooks/auth/useAuth";
import { rememberRouteBeforeAuth } from "@/services/api/authService";
import { useNavigationHistory } from "@/hooks/common/useNavigationHistory";
import { useMfaGate } from "@/hooks/auth/useMfaGate";
import { MFAVerify } from "@/components/security/MFAVerify";
import { Button } from "@/components/ui/button";
import { ArrowLeft, Home, Loader2, ShieldAlert } from "lucide-react";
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
  const { user, isLoading, isAdmin, rolesPendentes } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const { goBack } = useNavigationHistory();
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
    rememberRouteBeforeAuth(`${location.pathname}${location.search}`);
    return <Navigate to="/auth" replace />;
  }

  // Ficha 07-01: só o desafio bloqueia a rota. Enquanto o portão avalia, a
  // página renderiza — o `Auth` navega para "/" assim que a sessão AAL1 existe
  // e segurar a navegação numa avaliação de rede travava toda tela autenticada.
  // A sessão AAL1 sozinha não lê dado nenhum (o RLS é quem barra), então não há
  // brecha: quando a resposta chega, o `MFAVerify` assume a tela.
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
  // A avaliação em curso ("carregando") também cai aqui: o provider fica acima
  // do roteador e segue tentando com recuo, então a navegação reaproveita a
  // decisão assim que ela chega.
  // Etapa 019 do plano de UX: antes o sem-permissao era jogado em "/" sem
  // explicacao. Quem abria um link de Admin (link antigo, favorito, mensagem
  // de colega) via a tela inicial e achava que o link estava quebrado.
  // Com 2FA os papéis só chegam depois do código: até lá não se nega o acesso.
  if (requiredRole === "admin" && !isAdmin && rolesPendentes) {
    return (
      <TelaCentral>
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </TelaCentral>
    );
  }

  if (requiredRole === "admin" && !isAdmin) {
    return (
      <TelaCentral>
        <div className="max-w-md w-full text-center space-y-4">
          <ShieldAlert className="w-12 h-12 mx-auto text-destructive" />
          <h1 className="text-2xl font-semibold">
            Acesso restrito a administradores
          </h1>
          <p className="text-sm text-muted-foreground">
            Seu usuário está autenticado, mas esta página é exclusiva do perfil
            administrador. Se você precisa dela, peça a um administrador para
            ajustar seu perfil.
          </p>
          <div className="flex flex-col sm:flex-row gap-2 justify-center">
            <Button
              onClick={() => goBack("pagina")}
              variant="outline"
              className="gap-2"
            >
              <ArrowLeft className="w-4 h-4" />
              Voltar para a página anterior
            </Button>
            <Button onClick={() => navigate("/")} className="gap-2">
              <Home className="w-4 h-4" />
              Ir para o Início
            </Button>
          </div>
        </div>
      </TelaCentral>
    );
  }

  return <>{children}</>;
}
