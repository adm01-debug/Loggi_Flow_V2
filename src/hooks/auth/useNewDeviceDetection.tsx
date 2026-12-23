import { useCallback, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/auth/useAuth";
import { toast } from "sonner";
import { invokeEdge } from "@/lib/edgeClient";

interface DeviceInfo {
  browser: string;
  os: string;
  device_type: string;
  fingerprint: string;
}

function parseUserAgent(): DeviceInfo {
  const ua = navigator.userAgent;

  // Detect browser
  let browser = "Unknown";
  if (ua.includes("Firefox")) {
    browser = "Firefox";
  } else if (ua.includes("Edg")) {
    browser = "Microsoft Edge";
  } else if (ua.includes("Chrome")) {
    browser = "Chrome";
  } else if (ua.includes("Safari")) {
    browser = "Safari";
  } else if (ua.includes("Opera") || ua.includes("OPR")) {
    browser = "Opera";
  }

  // Detect OS
  let os = "Unknown";
  if (ua.includes("Windows NT 10")) {
    os = "Windows 10/11";
  } else if (ua.includes("Windows")) {
    os = "Windows";
  } else if (ua.includes("Mac OS X")) {
    os = "macOS";
  } else if (ua.includes("Linux")) {
    os = "Linux";
  } else if (ua.includes("Android")) {
    os = "Android";
  } else if (
    ua.includes("iOS") ||
    ua.includes("iPhone") ||
    ua.includes("iPad")
  ) {
    os = "iOS";
  }

  // Detect device type
  let device_type = "Desktop";
  if (/Mobi|Android/i.test(ua)) {
    device_type = "Mobile";
  } else if (/Tablet|iPad/i.test(ua)) {
    device_type = "Tablet";
  }

  // Generate a simple fingerprint based on available info
  const fingerprint = btoa(
    `${browser}-${os}-${device_type}-${navigator.language}-${screen.width}x${screen.height}`,
  );

  return { browser, os, device_type, fingerprint };
}

/**
 * O IP sai do servidor, nunca de um terceiro chamado pelo navegador (etapa 146).
 * `ipify` era o ultimo resto: um fetch de terceiro no boot de toda sessao, na
 * CSP e no `connect-src`. `new-device-alert` ja grava o IP de quem fez o request
 * em `known_devices.ip_address`, entao o front para de mandar o que nao tem como
 * saber. Sem IP, quem grava `known_devices` cai no campo nulo — o mesmo efeito
 * de antes quando o ipify falhava, mas sem depender dele.
 */

export function useNewDeviceDetection() {
  const { user, session } = useAuth();

  // Token derivado: o compilador infere "session" se o objeto inteiro for usado.
  const accessToken = session?.access_token;

  const checkAndRegisterDevice = useCallback(async () => {
    if (!user?.id || !user?.email) return;

    try {
      const deviceInfo = parseUserAgent();
      const ipAddress = await getClientIP();

      // Check if device is already known
      const { data: existingDevice, error: checkError } = await supabase
        .from("known_devices")
        .select("*")
        .eq("user_id", user.id)
        .eq("device_fingerprint", deviceInfo.fingerprint)
        .maybeSingle();

      if (checkError) {
        return;
      }

      if (existingDevice) {
        // Update last seen
        await supabase
          .from("known_devices")
          .update({
            last_seen_at: new Date().toISOString(),
            ip_address: ipAddress,
          })
          .eq("id", existingDevice.id);

        // Known device updated
        return;
      }

      // Check if user has any devices registered (first login detection)
      const { count } = await supabase
        .from("known_devices")
        .select("*", { count: "exact", head: true })
        .eq("user_id", user.id);

      const isFirstDevice = count === 0;

      // Register new device
      const { error: insertError } = await supabase
        .from("known_devices")
        .insert({
          user_id: user.id,
          device_fingerprint: deviceInfo.fingerprint,
          ip_address: ipAddress,
          browser: deviceInfo.browser,
          os: deviceInfo.os,
          device_type: deviceInfo.device_type,
          is_trusted: isFirstDevice, // First device is automatically trusted
        });

      if (insertError) {
        return;
      }

      // If not first device, send email alert
      if (!isFirstDevice) {
        // Sem e-mail de alerta, o dispositivo seguinte pode nunca saber;
        // a edge devolve `email_sent` para a tela dizer se saiu.
        const respostaAlerta = await invokeEdge(
          "new-device-alert",
          {
            device_info: {
              browser: deviceInfo.browser,
              os: deviceInfo.os,
              device_type: deviceInfo.device_type,
              ip_address: ipAddress,
            },
            login_time: new Date().toISOString(),
          },
          { headers: { Authorization: `Bearer ${accessToken ?? ""}` } },
        );

        {
          // A edge devolve email_sent=false quando o provedor recusa o envio.
          const enviado =
            (respostaAlerta as { email_sent?: boolean } | null)?.email_sent ===
            true;
          toast.info("Novo dispositivo detectado", {
            description: enviado
              ? "Um email de alerta foi enviado para sua conta."
              : "Não foi possível enviar o email de alerta para sua conta.",
          });
        }
      }
    } catch {
      // Silent fail - device detection is non-critical
    }
  }, [user, accessToken]);

  // Run device check on mount when user is authenticated
  useEffect(() => {
    if (user?.id) {
      checkAndRegisterDevice();
    }
  }, [user?.id, checkAndRegisterDevice]);

  return { checkAndRegisterDevice };
}
