import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "@/hooks/auth/useAuth";
import { useDestinoPosLogin } from "@/hooks/auth/useDestinoPosLogin";
import { consumeSessionExpired } from "@/services/api/authService";
import { useToast } from "@/hooks/ui/use-toast";
import { PageBackButton } from "@/components/common/PageBackButton";
import { Loader2 } from "lucide-react";
import { motion } from "framer-motion";
import { AnimatedBackground, AuthHeroSection } from "./auth/AuthHeroSection";
import { AuthFormPanel } from "./auth/AuthFormPanel";
import { AuthForgotPassword } from "./auth/AuthForgotPassword";
import {
  getClientIP,
  validateLoginIP,
  logLoginAttempt,
  loginSchema,
  signupSchema,
} from "./auth/authUtils";

export default function Auth() {
  const [isLoading, setIsLoading] = useState(false);
  const [loginEmail, setLoginEmail] = useState("");
  const [loginPassword, setLoginPassword] = useState("");
  const [signupEmail, setSignupEmail] = useState("");
  const [signupPassword, setSignupPassword] = useState("");
  const [signupFullName, setSignupFullName] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [showForgotPassword, setShowForgotPassword] = useState(false);
  const [ipBlocked, setIpBlocked] = useState<string | null>(null);
  const [lockoutEndsAt, setLockoutEndsAt] = useState<Date | null>(null);
  const [lockoutRemaining, setLockoutRemaining] = useState<number>(0);
  const [clientIP, setClientIP] = useState<string | null>(null);
  const [isPasswordPwned, setIsPasswordPwned] = useState(false);
  const [showLoginPassword, setShowLoginPassword] = useState(false);
  const [showSignupPassword, setShowSignupPassword] = useState(false);
  const [activeTab, setActiveTab] = useState("login");

  const { signIn, signUp, user, isLoading: authLoading } = useAuth();
  const navigate = useNavigate();
  const destinoPosLogin = useDestinoPosLogin();
  const { toast } = useToast();

  useEffect(() => {
    getClientIP().then(setClientIP);
  }, []);

  useEffect(() => {
    if (!lockoutEndsAt) return;
    const updateRemaining = () => {
      const remaining = Math.max(
        0,
        Math.ceil((lockoutEndsAt.getTime() - Date.now()) / 1000),
      );
      setLockoutRemaining(remaining);
      if (remaining <= 0) {
        setIpBlocked(null);
        setLockoutEndsAt(null);
      }
    };
    updateRemaining();
    const interval = setInterval(updateRemaining, 1000);
    return () => clearInterval(interval);
  }, [lockoutEndsAt]);

  // O portao de 2FA mora no ProtectedRoute (useMfaGate), nao aqui. Nenhuma
  // guarda nesta tela funcionava: signInWithPassword notifica SIGNED_IN antes de
  // resolver, o useAuth faz setUser e este efeito roda antes de o handleLogin
  // terminar seus awaits — a guarda de segundo fator que existia aqui sempre via
  // o estado vazio, a tela de codigo do login nunca renderizava e seu onSuccess
  // era codigo morto. Entra-se em "/" e la o portao pede o codigo.
  useEffect(() => {
    if (!authLoading && user)
      navigate(destinoPosLogin(), { replace: true });
  }, [user, authLoading, navigate, destinoPosLogin]);

  // Etapa 178: quem caiu por tempo precisa saber por que voltou ao login.
  useEffect(() => {
    if (consumeSessionExpired())
      toast({
        title: "Sessão expirada",
        description: "Entre de novo que voltamos para a tela onde você estava.",
      });
  }, [toast]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrors({});
    setIpBlocked(null);
    const validation = loginSchema.safeParse({
      email: loginEmail,
      password: loginPassword,
    });
    if (!validation.success) {
      const fieldErrors: Record<string, string> = {};
      validation.error.issues.forEach((err) => {
        if (err.path[0])
          fieldErrors[`login_${String(err.path[0])}`] = err.message;
      });
      setErrors(fieldErrors);
      return;
    }
    setIsLoading(true);
    const ipValidation = await validateLoginIP(loginEmail, clientIP);
    if (!ipValidation.allowed) {
      setIsLoading(false);
      setIpBlocked(ipValidation.reason || "Acesso bloqueado");
      if (ipValidation.lockout_ends_at)
        setLockoutEndsAt(new Date(ipValidation.lockout_ends_at));
      toast({
        title: "Acesso Bloqueado",
        description: ipValidation.reason || "Seu IP foi bloqueado.",
        variant: "destructive",
      });
      return;
    }
    const { error } = await signIn(loginEmail, loginPassword);
    if (error) {
      await logLoginAttempt(loginEmail, clientIP, false, error.message);
      setIsLoading(false);
      toast({
        title: "Credenciais inválidas",
        description: "Email ou senha incorretos.",
        variant: "destructive",
      });
      return;
    }

    // Quem exige o segundo fator e o ProtectedRoute: a sessao criada aqui e
    // AAL1 e o useMfaGate pede o codigo na primeira rota protegida. Sondar o
    // nivel aqui tambem, como se fazia antes, so produzia dano: qualquer falha
    // de rede no caminho marcava duvida, chamava signOut e a conta nao
    // entrava — e quando o fator verificado nao era TOTP, nunca mais entraria.
    await logLoginAttempt(loginEmail, clientIP, true);
    setIsLoading(false);
    toast({ title: "Login realizado com sucesso!" });
    // Etapa 024: com `replace`, o Voltar depois de entrar nao cai no login.
    // Etapa 042: sessao expirada devolve a pessoa para a rota onde ela estava.
    navigate(destinoPosLogin(), { replace: true });
    // O efeito acima é a navegação normal. Este é a rede de segurança: a tela
    // de login nunca pode ficar de pé para quem já tem sessão — se o evento de
    // auth chegar antes (ou depois) do efeito rodar, o usuário ficava preso
    // aqui com a credencial aceita.
    setTimeout(() => navigate(destinoPosLogin(), { replace: true }), 0);
  };

  const handleSignup = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrors({});
    if (isPasswordPwned) {
      toast({
        title: "Senha comprometida",
        description: "Esta senha foi encontrada em vazamentos.",
        variant: "destructive",
      });
      return;
    }
    const validation = signupSchema.safeParse({
      email: signupEmail,
      password: signupPassword,
      fullName: signupFullName,
    });
    if (!validation.success) {
      const fieldErrors: Record<string, string> = {};
      validation.error.issues.forEach((err) => {
        if (err.path[0])
          fieldErrors[`signup_${String(err.path[0])}`] = err.message;
      });
      setErrors(fieldErrors);
      return;
    }
    setIsLoading(true);
    const { error } = await signUp(signupEmail, signupPassword, signupFullName);
    setIsLoading(false);
    if (error) {
      toast({
        title: error.message.includes("User already registered")
          ? "Usuário já cadastrado"
          : "Erro ao criar conta",
        description: error.message,
        variant: "destructive",
      });
    } else {
      toast({ title: "Conta criada com sucesso!" });
      navigate("/", { replace: true });
    }
  };

  const handlePasswordStrengthChange = (
    _isStrong: boolean,
    isPwned: boolean,
  ) => {
    setIsPasswordPwned(isPwned);
  };

  if (authLoading) {
    return (
      <div className="min-h-[100dvh] flex items-center justify-center bg-background">
        <motion.div
          initial={{ scale: 0.8, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          transition={{ type: "spring" }}
        >
          <Loader2 className="h-12 w-12 animate-spin text-primary" />
        </motion.div>
      </div>
    );
  }

  if (showForgotPassword) {
    return <AuthForgotPassword onBack={() => setShowForgotPassword(false)} />;
  }

  return (
    <div className="min-h-[100dvh] flex flex-col lg:flex-row bg-background relative overflow-hidden">
      {/* ADR 0016 / etapa 026: fora do MainLayout nao existe Header nem
          MobileBottomNav, entao o Voltar desta tela e o PageBackButton. */}
      <div className="absolute top-4 left-4 z-20">
        <PageBackButton />
      </div>
      <AnimatedBackground />
      <AuthHeroSection />
      <AuthFormPanel
        activeTab={activeTab}
        setActiveTab={setActiveTab}
        loginEmail={loginEmail}
        setLoginEmail={setLoginEmail}
        loginPassword={loginPassword}
        setLoginPassword={setLoginPassword}
        showLoginPassword={showLoginPassword}
        setShowLoginPassword={setShowLoginPassword}
        signupEmail={signupEmail}
        setSignupEmail={setSignupEmail}
        signupPassword={signupPassword}
        setSignupPassword={setSignupPassword}
        signupFullName={signupFullName}
        setSignupFullName={setSignupFullName}
        showSignupPassword={showSignupPassword}
        setShowSignupPassword={setShowSignupPassword}
        isLoading={isLoading}
        errors={errors}
        ipBlocked={ipBlocked}
        lockoutRemaining={lockoutRemaining}
        handleLogin={handleLogin}
        handleSignup={handleSignup}
        onForgotPassword={() => setShowForgotPassword(true)}
        onPasswordStrengthChange={handlePasswordStrengthChange}
      />
    </div>
  );
}
