import { supabase } from "@/integrations/supabase/client";

function arrayBufferToBase64(buffer: ArrayBuffer | null): string {
  if (!buffer) return "";
  const bytes = new Uint8Array(buffer);
  let binary = "";
  for (let i = 0; i < bytes.byteLength; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

/**
 * Grava (ou atualiza) a assinatura push do navegador no Supabase.
 * Fica fora do hook para o React Compiler nao tratar a escrita como mutacao
 * de variavel do componente.
 */
export async function salvarAssinaturaNoBanco(
  sub: PushSubscription,
  userId: string,
): Promise<void> {
  const p256dh = arrayBufferToBase64(sub.getKey("p256dh"));
  const auth = arrayBufferToBase64(sub.getKey("auth"));

  await supabase.from("push_subscriptions").upsert(
    {
      user_id: userId,
      endpoint: sub.endpoint,
      p256dh,
      auth,
      device_name:
        navigator.userAgent.split(")")[0].split("(")[1] || "Unknown Device",
      device_type: /Mobi|Android/i.test(navigator.userAgent)
        ? "mobile"
        : "desktop",
    },
    { onConflict: "user_id, endpoint" },
  );
}
