import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/auth/useAuth";
import {
  type DecisaoGateMfa,
  type NivelAal,
  decidirGateMfa,
  decidirPorFatores,
  idDaSessaoDoToken,
} from "@/lib/gateMfa";

interface ResultadoGate {
  decisao: DecisaoGateMfa;
  fatorId: string | null;
}

interface FatorLido {
  /** Id do fator TOTP verificado — o único tipo que o `MFAVerify` desafia. */
  totpId: string | null;
  /** Há fator verificado de qualquer tipo (totp, phone, webauthn, ...). */
  temFator: boolean | null;
  erro?: unknown;
}

async function lerFatorVerificado(): Promise<FatorLido> {
  try {
    const { data, error } = await supabase.auth.mfa.listFactors();
    if (error) return { totpId: null, temFator: null, erro: error };
    const totp = data?.totp?.find((f) => f.status === "verified");
    // `all` traz todo fator da conta, inclusive os tipos que o SDK separa em
    // outros baldes (phone, webauthn, recovery_code) e os que ele não reconhece.
    // `getAuthenticatorAssuranceLevel` eleva `nextLevel` por QUALQUER fator
    // verificado, então olhar só `totp` fazia o portão concluir "não tem fator"
    // para uma conta que tem — e trancar a conta para sempre.
    const qualquerVerificado = (data?.all ?? []).some(
      (f) => f.status === "verified",
    );
    return { totpId: totp?.id ?? null, temFator: !!totp || qualquerVerificado };
  } catch (erro) {
    return { totpId: null, temFator: null, erro };
  }
}

/**
 * Chegou-se a "precisa do segundo fator" sem id de fator TOTP para pedir o
 * código. Trancar aqui é lockout permanente, então a decisão depende de ter ou
 * não resposta do servidor.
 */
function semFatorParaPedirCodigo(fator: FatorLido): ResultadoGate {
  if (fator.erro || fator.temFator === null) {
    // A lista de fatores não respondeu, mas o nível afirmou que falta elevar:
    // há evidência de 2FA. Bloqueia oferecendo nova tentativa.
    return { decisao: "indeterminado", fatorId: null };
  }
  // A lista respondeu e não há TOTP verificado: ou a conta não tem fator algum
  // (contradizendo o nível, que é calculado em cima de `user.factors` do
  // localStorage), ou o fator é de um tipo que esta tela não sabe verificar
  // (phone/webauthn). Nos dois casos trancar seria lockout permanente de uma
  // conta que nunca poderia digitar código nenhum.
  return { decisao: "liberado", fatorId: null };
}

async function avaliarGate(): Promise<ResultadoGate> {
  let primeira: DecisaoGateMfa;
  try {
    const { data, error } =
      await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
    primeira = decidirGateMfa({
      currentLevel: data?.currentLevel as NivelAal,
      nextLevel: data?.nextLevel as NivelAal,
      erro: error,
    });
  } catch (erro) {
    primeira = decidirGateMfa({ currentLevel: null, nextLevel: null, erro });
  }

  if (primeira === "liberado") return { decisao: "liberado", fatorId: null };

  // Exigir ou desempatar: nos dois casos precisamos do id do fator para
  // mostrar o campo do código.
  const fator = await lerFatorVerificado();

  if (primeira === "exigir_segundo_fator") {
    return fator.totpId
      ? { decisao: "exigir_segundo_fator", fatorId: fator.totpId }
      : semFatorParaPedirCodigo(fator);
  }

  // `falha_transitoria`: o nível não respondeu e a lista de fatores desempata.
  const segunda = decidirPorFatores({
    temFatorVerificado: fator.temFator,
    erro: fator.erro,
  });
  if (segunda === "exigir_segundo_fator") {
    return fator.totpId
      ? { decisao: "exigir_segundo_fator", fatorId: fator.totpId }
      : semFatorParaPedirCodigo(fator);
  }
  return { decisao: segunda, fatorId: null };
}

/**
 * Teto de espera da primeira avaliação, em ms.
 *
 * `getAuthenticatorAssuranceLevel()` sem jwt chama `getSession()`, que dispara
 * refresh **por rede** quando o token está perto de expirar — o mesmo
 * `getSession()` que `useAuth.tsx:15-24` documenta como "5s+ no cold load". Sem
 * teto, uma rede ruim deixaria quem já está autenticado olhando um spinner de
 * tela cheia para sempre. Esgotado o prazo, o portão trata como
 * `falha_transitoria`: nada foi afirmado sobre 2FA, então segue.
 */
const PRAZO_AVALIACAO_MS = 4000;

/**
 * Recuo entre tentativas enquanto a avaliação fica em dúvida, em ms (a última
 * entrada repete).
 *
 * Dúvida (`falha_transitoria`) libera a navegação — o portão é de experiência,
 * não de acesso a dado (ver o topo de `@/lib/gateMfa`) — mas NÃO pode virar
 * veredito da sessão: era isso que transformava uma janela de rede ruim de 4s no
 * início da sessão em "entra, e entra pelo resto da sessão, sem nunca mais
 * tentar". Enquanto não houver resposta do servidor, o portão volta a tentar; a
 * primeira resposta conclusiva (inclusive `exigir_segundo_fator`) passa a valer
 * e pede o código.
 */
const RECUO_MS = [1_000, 3_000, 8_000, 20_000, 60_000];

const DUVIDA: ResultadoGate = { decisao: "falha_transitoria", fatorId: null };

/** Nunca rejeita e nunca fica pendente além do prazo. */
async function avaliarComPrazo(): Promise<ResultadoGate> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      avaliarGate(),
      new Promise<ResultadoGate>((resolve) => {
        timer = setTimeout(() => resolve(DUVIDA), PRAZO_AVALIACAO_MS);
      }),
    ]);
  } catch {
    // `avaliarGate` hoje engole todo erro; se um dia deixar escapar, isto evita
    // que a promessa sem `.catch` deixe o portão preso em "carregando".
    return DUVIDA;
  } finally {
    clearTimeout(timer);
  }
}

export interface PortaoMfa {
  decisao: DecisaoGateMfa | "carregando";
  fatorId: string | null;
  /** Força nova avaliação da sessão atual (botão "tentar de novo", MFAVerify). */
  revalidar: () => void;
}

const ContextoPortaoMfa = createContext<PortaoMfa | null>(null);

/**
 * Avalia o portão de 2FA uma vez por sessão de autenticação (ficha 07-01) — e
 * de novo, com recuo, enquanto a avaliação ficar em dúvida (ver `RECUO_MS`).
 *
 * Mora acima do roteador de propósito. `src/App.tsx` envolve as `<Routes>` num
 * div com `key={location.pathname}`: toda navegação desmonta e remonta a árvore
 * inteira, e com ela o `ProtectedRoute`. Com a decisão no estado do
 * `ProtectedRoute`, cada troca de rota reavaliava o portão e substituía a página
 * por um spinner de tela cheia. Aqui o estado não remonta, então a navegação
 * reaproveita a decisão sem consultar nada — e sem precisar de cache de módulo,
 * que foi a tentativa anterior: um `Map` no módulo chaveado por `user.id`
 * sobrevivia ao logout (o logout é SPA, não recarrega a página) e a sessão AAL1
 * de um login seguinte herdava o "liberado" da sessão anterior.
 *
 * A chave é a sessão, não o usuário: ver `idDaSessaoDoToken`.
 */
export function MfaGateProvider({ children }: { children: ReactNode }) {
  const { user, session, isLoading: carregandoAuth } = useAuth();
  const [tentativa, setTentativa] = useState(0);
  const [avaliado, setAvaliado] = useState<
    (ResultadoGate & { chave: string }) | null
  >(null);

  const chave = user
    ? `${user.id}|${idDaSessaoDoToken(session?.access_token)}|${tentativa}`
    : "";

  const revalidar = useCallback(() => setTentativa((n) => n + 1), []);

  useEffect(() => {
    if (carregandoAuth || !chave) return;
    let cancelado = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let duvidas = 0;

    const tentar = () => {
      void avaliarComPrazo().then((r) => {
        if (cancelado) return;
        setAvaliado({ chave, ...r });
        if (r.decisao !== "falha_transitoria") return;
        // Ninguém respondeu: segue (não tranca) e marca nova tentativa com
        // recuo. Sem isto a dúvida ficava decidida até o próximo login.
        const espera = RECUO_MS[Math.min(duvidas, RECUO_MS.length - 1)];
        duvidas += 1;
        timer = setTimeout(tentar, espera);
      });
    };
    tentar();

    return () => {
      cancelado = true;
      clearTimeout(timer);
    };
  }, [chave, carregandoAuth]);

  // Decisão de OUTRA chave não vale para esta: nada de herdar a resposta da
  // sessão anterior enquanto a nova é avaliada.
  const atual = avaliado?.chave === chave ? avaliado : null;

  let decisao: DecisaoGateMfa | "carregando";
  if (carregandoAuth) {
    decisao = "carregando";
  } else if (!user) {
    // Sem sessão não há 2FA a exigir: o ProtectedRoute manda para /auth.
    decisao = "liberado";
  } else {
    decisao = atual?.decisao ?? "carregando";
  }

  const valor = useMemo<PortaoMfa>(
    () => ({ decisao, fatorId: atual?.fatorId ?? null, revalidar }),
    [decisao, atual, revalidar],
  );

  return (
    <ContextoPortaoMfa.Provider value={valor}>
      {children}
    </ContextoPortaoMfa.Provider>
  );
}

/**
 * Portão de 2FA de toda rota protegida (ficha 07-01).
 *
 * Antes disto o 2FA era decorativo: `src/pages/Auth.tsx` navegava para `/` assim
 * que a sessão existia (AAL1) e `ProtectedRoute` nunca olhava o nível da
 * sessão — quem tinha 2FA ativado entrava sem digitar o código. Agora o portão
 * vive aqui, mas só bloqueia quando há código a pedir: a primeira avaliação não
 * segura a navegação (o `Auth` já entrou, e uma rede lenta travava a rota).
 *
 * Só lê a decisão do `MfaGateProvider`; quem não estiver dentro dele recebe erro
 * em vez de um "liberado" silencioso — liberar por omissão foi o defeito (c) da
 * ficha.
 */
// eslint-disable-next-line react-refresh/only-export-components
export function useMfaGate(): PortaoMfa {
  const valor = useContext(ContextoPortaoMfa);
  if (!valor) {
    throw new Error(
      "useMfaGate exige <MfaGateProvider> acima na árvore (ver src/App.tsx).",
    );
  }
  return valor;
}
