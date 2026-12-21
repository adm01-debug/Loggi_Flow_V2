/* eslint-disable max-lines -- arquivo legado grande; a supressao de
   sonarjs/cognitive-complexity saiu em 2026-12-02 porque a simplificacao do
   confirmPasskeyPresence (ficha 07-02) derrubou a complexidade abaixo do
   limite e o proprio lint passou a acusar a supressao como inutil. */
import { useState, useCallback } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/auth/useAuth";
import { assertGravou } from "@/lib/conflitoVersao";
import { registrarEventoSeguranca } from "@/lib/registrarEventoSeguranca";
import { toast } from "sonner";

interface WebAuthnCredential {
  id: string;
  user_id: string;
  credential_id: string;
  public_key: string;
  counter: number;
  device_type: string | null;
  transports: string[] | null;
  friendly_name: string | null;
  created_at: string;
  last_used_at: string | null;
}

// Helper functions for base64url encoding/decoding
function base64URLEncode(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  let str = "";
  for (const byte of bytes) {
    str += String.fromCharCode(byte);
  }
  return btoa(str).replace(/\+/g, "-").replace(/\//g, "_").replace(/=/g, "");
}

function base64URLDecode(base64url: string): ArrayBuffer {
  const base64 = base64url.replace(/-/g, "+").replace(/_/g, "/");
  const padding = "=".repeat((4 - (base64.length % 4)) % 4);
  const binary = atob(base64 + padding);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes.buffer;
}

function generateChallenge(): string {
  const array = new Uint8Array(32);
  crypto.getRandomValues(array);
  return base64URLEncode(array.buffer);
}

function getDeviceType(): string {
  const ua = navigator.userAgent;
  if (/android/i.test(ua)) return "Android";
  if (/iPad|iPhone|iPod/.test(ua)) return "iOS";
  if (/Windows/.test(ua)) return "Windows";
  if (/Mac/.test(ua)) return "macOS";
  if (/Linux/.test(ua)) return "Linux";
  return "Unknown";
}

export function useWebAuthn() {
  const { user } = useAuth();
  const [isLoading, setIsLoading] = useState(false);
  const [credentials, setCredentials] = useState<WebAuthnCredential[]>([]);
  const [isSupported, setIsSupported] = useState<boolean | null>(null);

  // Check if WebAuthn is supported
  const checkSupport = useCallback(async () => {
    if (!window.PublicKeyCredential) {
      setIsSupported(false);
      return false;
    }

    try {
      const available =
        await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable();
      setIsSupported(available);
      return available;
    } catch {
      setIsSupported(false);
      return false;
    }
  }, []);

  // Fetch user's registered credentials
  const fetchCredentials = useCallback(async () => {
    if (!user) return;

    try {
      const { data, error } = await supabase
        .from("webauthn_credentials")
        .select("*")
        .eq("user_id", user.id)
        .order("created_at", { ascending: false });

      if (error) throw error;
      setCredentials(data || []);
    } catch {
      // Silent fail - credentials list is non-critical
    }
  }, [user]);

  // Register a new passkey
  const registerPasskey = useCallback(
    async (friendlyName?: string) => {
      if (!user) {
        toast.error("Você precisa estar logado para registrar uma passkey");
        return false;
      }

      const supported = await checkSupport();
      if (!supported) {
        toast.error("Seu dispositivo não suporta autenticação biométrica");
        return false;
      }

      setIsLoading(true);

      try {
        // Generate and store challenge
        const challenge = generateChallenge();

        const { error: challengeError } = await supabase
          .from("webauthn_challenges")
          .insert({
            user_id: user.id,
            challenge,
            type: "registration",
          });

        if (challengeError) throw challengeError;

        // Create credential options
        const publicKeyCredentialCreationOptions: PublicKeyCredentialCreationOptions =
          {
            challenge: base64URLDecode(challenge),
            rp: {
              name: "Loggi Flow",
              id: window.location.hostname,
            },
            user: {
              id: new TextEncoder().encode(user.id),
              name: user.email || "user",
              displayName: user.email?.split("@")[0] || "User",
            },
            pubKeyCredParams: [
              { alg: -7, type: "public-key" }, // ES256
              { alg: -257, type: "public-key" }, // RS256
            ],
            authenticatorSelection: {
              authenticatorAttachment: "platform",
              userVerification: "required",
              residentKey: "preferred",
            },
            timeout: 60000,
            attestation: "none",
          };

        // Create credential
        const credential = (await navigator.credentials.create({
          publicKey: publicKeyCredentialCreationOptions,
        })) as PublicKeyCredential;

        if (!credential) {
          throw new Error("Falha ao criar credencial");
        }

        const response =
          credential.response as AuthenticatorAttestationResponse;

        // Extract public key
        const publicKeyBuffer = response.getPublicKey?.();
        const publicKey = publicKeyBuffer
          ? base64URLEncode(publicKeyBuffer)
          : base64URLEncode(response.attestationObject);

        // Get transports if available
        const transports = response.getTransports?.() || [];

        // Store credential in database
        const { error: insertError } = await supabase
          .from("webauthn_credentials")
          .insert({
            user_id: user.id,
            credential_id: base64URLEncode(credential.rawId),
            public_key: publicKey,
            counter: 0,
            device_type: getDeviceType(),
            transports,
            friendly_name:
              friendlyName ||
              `${getDeviceType()} - ${new Date().toLocaleDateString()}`,
          });

        if (insertError) throw insertError;

        // Pela edge, que enriquece com o IP real e é quem alerta quando a
        // severidade exige; o insert direto daqui não acionava nada.
        await registrarEventoSeguranca({
          event_type: "passkey_registered",
          description: `Nova passkey registrada: ${friendlyName || getDeviceType()}`,
          severity: "info",
          user_id: user.id,
        });

        toast.success("Passkey registrada com sucesso!");
        await fetchCredentials();
        return true;
      } catch (error: unknown) {
        if (error instanceof Error) {
          if (error.name === "NotAllowedError") {
            toast.error("Registro cancelado pelo usuário");
          } else if (error.name === "SecurityError") {
            toast.error("Erro de segurança. Verifique se está usando HTTPS");
          } else {
            toast.error("Erro ao registrar passkey");
          }
        }
        return false;
      } finally {
        setIsLoading(false);
      }
    },
    [user, checkSupport, fetchCredentials],
  );

  /**
   * Confirma a **presença** do dono da passkey — NÃO é login.
   *
   * Antes isto se chamava `authenticateWithPasskey`, aceitava um e-mail, buscava
   * a credencial **por `credential_id` em todos os usuários** e devolvia o
   * `user_id` encontrado, **sem verificar a assinatura** (`response.signature`
   * nunca era lido). Nada autenticava: o retorno era o id de quem tivesse aquela
   * credencial no banco. Como login, isso seria bypass — e o formato convidava o
   * próximo agente a ligar no `Auth.tsx`.
   *
   * O único chamador (`BiometricConsentModal`) foi removido em 2026-12-10 (ficha
   * 03-07): a "autorização" que ele produzia não destravava nada de real em
   * `IntelligentLogisticsWidget` — só mudava o rótulo do próprio botão. Esta
   * função continua aqui, correta e sem chamador, para quem precisar de
   * confirmação de presença de verdade (sem virar login):
   *   - exige sessão (`user`) e recusa sem ela;
   *   - procura a credencial **restrita ao usuário da sessão**, para não poder
   *     resolver no id de outra pessoa;
   *   - devolve só `credentialId` — não há `userId` para alguém "virar".
   *
   * Login por passkey de verdade exige edge function com challenge guardado no
   * servidor, verificação da assinatura contra a chave pública e emissão de
   * sessão; nada disso existe aqui. Ficha: docs/pendencias/07-02-passkeys.md
   */
  const confirmPasskeyPresence = useCallback(async () => {
    if (!user) {
      toast.error("Entre na sua conta antes de confirmar a biometria");
      return null;
    }

    const supported = await checkSupport();
    if (!supported) {
      toast.error("Seu dispositivo não suporta autenticação biométrica");
      return null;
    }

    setIsLoading(true);

    try {
      // Generate challenge
      const challenge = generateChallenge();

      const { error: challengeError } = await supabase
        .from("webauthn_challenges")
        .insert({
          challenge,
          user_id: user.id,
          type: "authentication",
        });

      if (challengeError) throw challengeError;

      // Só as credenciais DESTE usuário entram em `allowCredentials`: o
      // navegador nem oferece passkey de outra pessoa.
      let allowCredentials: PublicKeyCredentialDescriptor[] | undefined;
      const { data: userCredentials } = await supabase
        .from("webauthn_credentials")
        .select("credential_id, transports")
        .eq("user_id", user.id);

      if (userCredentials && userCredentials.length > 0) {
        allowCredentials = userCredentials.map((cred) => ({
          type: "public-key" as const,
          id: base64URLDecode(cred.credential_id),
          transports:
            (cred.transports as AuthenticatorTransport[]) || undefined,
        }));
      }

      // Create authentication options
      const publicKeyCredentialRequestOptions: PublicKeyCredentialRequestOptions =
        {
          challenge: base64URLDecode(challenge),
          rpId: window.location.hostname,
          userVerification: "required",
          timeout: 60000,
          allowCredentials,
        };

      // Get credential
      const credential = (await navigator.credentials.get({
        publicKey: publicKeyCredentialRequestOptions,
      })) as PublicKeyCredential;

      if (!credential) {
        throw new Error("Autenticação falhou");
      }

      const credentialId = base64URLEncode(credential.rawId);

      // Restrito ao usuário da sessão. O embed
      // `profiles!webauthn_credentials_user_id_fkey(email)` saiu: a FK aponta
      // para `auth.users(id)`, não para `profiles`, então aquele join nunca
      // devolveu e-mail nenhum.
      const { data: storedCredential, error: findError } = await supabase
        .from("webauthn_credentials")
        .select("id, user_id, credential_id")
        .eq("credential_id", credentialId)
        .eq("user_id", user.id)
        .maybeSingle();

      if (findError || !storedCredential) {
        throw new Error("Credencial não encontrada para este usuário");
      }

      // Update counter and last_used_at
      const response = credential.response as AuthenticatorAssertionResponse;
      const authenticatorData = new Uint8Array(response.authenticatorData);
      const counter = new DataView(authenticatorData.buffer).getUint32(
        33,
        false,
      );

      await supabase
        .from("webauthn_credentials")
        .update({
          counter,
          last_used_at: new Date().toISOString(),
        })
        .eq("id", storedCredential.id);

      // O evento dizia "Login realizado com passkey", que nunca foi verdade.
      await registrarEventoSeguranca({
        event_type: "passkey_presence_confirmed",
        description: "Presenca confirmada por passkey (nao e login)",
        severity: "info",
        user_id: storedCredential.user_id,
      });

      toast.success("Biometria confirmada!");

      // Sem `userId` de propósito: não há identidade a devolver, porque nada
      // aqui autentica — a sessão já é a do próprio usuário.
      return { credentialId: storedCredential.credential_id };
    } catch (error: unknown) {
      if (error instanceof Error) {
        if (error.name === "NotAllowedError") {
          toast.error("Autenticação cancelada");
        } else {
          toast.error("Erro na autenticação biométrica");
        }
      }
      return null;
    } finally {
      setIsLoading(false);
    }
  }, [checkSupport, user]);

  // Delete a passkey
  const deletePasskey = useCallback(
    async (credentialId: string) => {
      if (!user) return false;

      setIsLoading(true);

      try {
        const { error, count } = await supabase
          .from("webauthn_credentials")
          .delete({ count: "exact" })
          .eq("id", credentialId)
          .eq("user_id", user.id);

        if (error) throw error;
        assertGravou(count, "Remover a passkey");

        // Remoção de passkey é `warning`: some um fator de verificação da
        // conta. Pela edge, para o registro sair com IP e passar pelo mesmo
        // caminho dos demais eventos.
        await registrarEventoSeguranca({
          event_type: "passkey_deleted",
          description: "Passkey removida",
          severity: "warning",
          user_id: user.id,
        });

        toast.success("Passkey removida com sucesso");
        await fetchCredentials();
        return true;
      } catch {
        toast.error("Erro ao remover passkey");
        return false;
      } finally {
        setIsLoading(false);
      }
    },
    [user, fetchCredentials],
  );

  // Rename a passkey
  const renamePasskey = useCallback(
    async (credentialId: string, newName: string) => {
      if (!user) return false;

      try {
        const { error, count } = await supabase
          .from("webauthn_credentials")
          .update({ friendly_name: newName }, { count: "exact" })
          .eq("id", credentialId)
          .eq("user_id", user.id);

        if (error) throw error;
        assertGravou(count, "Renomear a passkey");

        toast.success("Nome atualizado");
        await fetchCredentials();
        return true;
      } catch {
        toast.error("Erro ao renomear passkey");
        return false;
      }
    },
    [user, fetchCredentials],
  );

  return {
    isLoading,
    isSupported,
    credentials,
    checkSupport,
    fetchCredentials,
    registerPasskey,
    confirmPasskeyPresence,
    deletePasskey,
    renamePasskey,
  };
}
