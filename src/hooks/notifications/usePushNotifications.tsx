import { useState, useEffect, useCallback } from "react";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";

interface PushSubscriptionData {
  endpoint: string;
  keys: {
    p256dh: string;
    auth: string;
  };
}

/**
 * Chave publica VAPID do SERVIDOR, buscada na edge `push-send`.
 *
 * Antes isto devolvia uma chave de **demonstracao** fixa, par diferente do
 * `VAPID_PUBLIC_KEY`/`VAPID_PRIVATE_KEY` que o `push-send` usa para assinar. A
 * inscricao do navegador ficava presa na chave de demo e **nenhuma notificacao
 * chegava**: push assinado com outra chave e recusado. Ficha
 * docs/pendencias/05-06-push-notifications.md.
 *
 * Devolve `null` quando o servidor nao tem VAPID configurado — e ai NAO se
 * inscreve, em vez de criar inscricao que nunca recebe nada.
 */
const buscarChaveVapid = async (): Promise<string | null> => {
  const { data, error } = await supabase.functions.invoke("push-send", {
    body: { action: "public-key" },
  });
  if (error) return null;
  const chave = (data as { publicKey?: unknown } | null)?.publicKey;
  return typeof chave === "string" && chave.length > 0 ? chave : null;
};

export const usePushNotifications = () => {
  const [permission, setPermission] = useState<NotificationPermission>(() =>
    typeof window !== "undefined" && "Notification" in window
      ? Notification.permission
      : "default",
  );
  const [isSubscribed, setIsSubscribed] = useState(false);
  const [isSupported] = useState(
    () =>
      typeof window !== "undefined" &&
      "Notification" in window &&
      "serviceWorker" in navigator &&
      "PushManager" in window,
  );
  const [isLoading, setIsLoading] = useState(false);
  const [subscription, setSubscription] = useState<PushSubscription | null>(
    null,
  );

  const checkSubscription = useCallback(async () => {
    try {
      const registration = await navigator.serviceWorker.ready;
      const sub = await registration.pushManager.getSubscription();
      setSubscription(sub);
      setIsSubscribed(!!sub);

      // Verify subscription is saved in Supabase
      if (sub) {
        const {
          data: { user },
        } = await supabase.auth.getUser();
        if (user) {
          const { data: existing } = await supabase
            .from("push_subscriptions")
            .select("id")
            .eq("user_id", user.id)
            .eq("endpoint", sub.endpoint)
            .maybeSingle();

          if (!existing) {
            // Re-sync if missing in DB
            await saveSubscriptionToDB(sub, user.id);
          }
        }
      }
    } catch {
      // Silent fail on subscription check
    }
  }, []);

  useEffect(() => {
    if (
      "Notification" in window &&
      "serviceWorker" in navigator &&
      "PushManager" in window
    ) {
      // checkSubscription faz setState; roda depois do render.
      const timer = setTimeout(() => {
        void checkSubscription();
      }, 0);
      return () => clearTimeout(timer);
    }
  }, [checkSubscription]);

  const saveSubscriptionToDB = async (
    sub: PushSubscription,
    userId: string,
  ) => {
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
      {
        onConflict: "user_id, endpoint",
      },
    );

    // Error logged internally
  };

  const requestPermission = useCallback(async (): Promise<boolean> => {
    if (!isSupported) {
      toast.error("Notificações push não são suportadas neste navegador");
      return false;
    }

    setIsLoading(true);
    try {
      const result = await Notification.requestPermission();
      setPermission(result);

      if (result === "granted") {
        toast.success("Permissão concedida para notificações!");
        return true;
      } else if (result === "denied") {
        toast.error("Permissão negada. Você não receberá notificações push.");
        return false;
      } else {
        toast.info("Permissão pendente");
        return false;
      }
    } catch {
      toast.error("Erro ao solicitar permissão");
      return false;
    } finally {
      setIsLoading(false);
    }
  }, [isSupported]);

  const subscribe = useCallback(async (): Promise<boolean> => {
    if (!isSupported) {
      toast.error("Notificações push não são suportadas");
      return false;
    }

    if (permission !== "granted") {
      const granted = await requestPermission();
      if (!granted) return false;
    }

    setIsLoading(true);
    try {
      // Register service worker if not already registered
      const registration = await navigator.serviceWorker.register("/sw.js");
      await navigator.serviceWorker.ready;

      // Subscribe to push notifications with VAPID key
      const vapidKey = await buscarChaveVapid();
      if (!vapidKey) {
        toast.error(
          "Notificações push indisponíveis: o servidor não tem chave VAPID configurada",
        );
        return false;
      }
      const applicationServerKey = urlBase64ToUint8Array(vapidKey);
      const sub = await registration.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: applicationServerKey.buffer as ArrayBuffer,
      });

      // Sync with Supabase
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (user) {
        await saveSubscriptionToDB(sub, user.id);
      }

      setSubscription(sub);
      setIsSubscribed(true);
      toast.success("Inscrito para notificações push!");
      return true;
    } catch {
      // Silent fail
      toast.error("Erro ao ativar notificações push");
      return false;
    } finally {
      setIsLoading(false);
    }
  }, [isSupported, permission, requestPermission]);

  const unsubscribe = useCallback(async (): Promise<boolean> => {
    setIsLoading(true);
    try {
      const registration = await navigator.serviceWorker.ready;
      const sub = await registration.pushManager.getSubscription();

      if (sub) {
        // Remove from DB first
        const {
          data: { user },
        } = await supabase.auth.getUser();
        if (user) {
          await supabase
            .from("push_subscriptions")
            .delete()
            .eq("user_id", user.id)
            .eq("endpoint", sub.endpoint);
        }

        await sub.unsubscribe();
        setSubscription(null);
        setIsSubscribed(false);
        toast.success("Desinscrição realizada com sucesso");
        return true;
      }

      return false;
    } catch {
      toast.error("Erro ao desativar notificações push");
      return false;
    } finally {
      setIsLoading(false);
    }
  }, []);

  const sendLocalNotification = useCallback(
    (title: string, options?: NotificationOptions) => {
      if (!isSupported || permission !== "granted") {
        return;
      }

      navigator.serviceWorker.ready.then((reg) => {
        reg.showNotification(title, {
          icon: "/icons/icon-192.svg",
          badge: "/icons/icon-192.svg",
          ...options,
        });
      });
    },
    [isSupported, permission],
  );

  const sendPushNotification = useCallback(
    async (params: {
      title: string;
      body: string;
      userId?: string;
      url?: string;
    }): Promise<boolean> => {
      try {
        const { data, error } = await supabase.functions.invoke("push-send", {
          body: {
            title: params.title,
            body: params.body,
            userId: params.userId ?? null,
            url: params.url ?? null,
          },
        });
        if (error) {
          console.error("[push-send] erro:", error);
          return false;
        }
        return data?.sent > 0;
      } catch (err) {
        console.error("[push-send] falha inesperada:", err);
        return false;
      }
    },
    [],
  );

  return {
    isSupported,
    permission,
    isSubscribed,
    isLoading,
    subscription,
    requestPermission,
    subscribe,
    unsubscribe,
    sendLocalNotification,
    sendPushNotification,
  };
};

// Helper function to convert VAPID key
function urlBase64ToUint8Array(base64String: string): Uint8Array {
  const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, "+").replace(/_/g, "/");

  const rawData = window.atob(base64);
  const outputArray = new Uint8Array(rawData.length);

  for (let i = 0; i < rawData.length; ++i) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

// Helper function to convert ArrayBuffer to base64
function arrayBufferToBase64(buffer: ArrayBuffer | null): string {
  if (!buffer) return "";
  const bytes = new Uint8Array(buffer);
  let binary = "";
  for (let i = 0; i < bytes.byteLength; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return window.btoa(binary);
}
