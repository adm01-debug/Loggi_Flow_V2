import type { NotificationPermissionState } from "@/hooks/logistics/slaTipos";

// Check if the browser supports notifications
export const isNotificationSupported = () => {
  return "Notification" in window && "serviceWorker" in navigator;
};

// Request notification permission
export async function requestNotificationPermission(): Promise<NotificationPermissionState> {
  if (!isNotificationSupported()) {
    return "denied";
  }

  try {
    const permission = await Notification.requestPermission();
    return permission as NotificationPermissionState;
  } catch {
    return "denied";
  }
}

// Show a browser notification
export function showBrowserNotification(
  title: string,
  options: NotificationOptions & { onClick?: () => void },
) {
  if (!isNotificationSupported() || Notification.permission !== "granted") {
    return null;
  }

  try {
    const notification = new Notification(title, {
      icon: "/favicon.ico",
      badge: "/favicon.ico",
      tag: options.tag || "sla-alert",
      requireInteraction: true,
      ...options,
    });

    notification.onclick = () => {
      window.focus();
      notification.close();
      options.onClick?.();
    };

    // Auto-close after 30 seconds
    const autoCloseTimer = setTimeout(() => notification.close(), 30000);

    return () => {
      clearTimeout(autoCloseTimer);
      notification.close();
    };
  } catch {
    return null;
  }
}

// Play alert sound
// Type for webkit audio context
interface WindowWithWebkit extends Window {
  webkitAudioContext?: typeof AudioContext;
}

export function playAlertSound(type: "critical" | "warning"): () => void {
  let cancelar = () => undefined;

  try {
    const AudioContextClass =
      window.AudioContext || (window as WindowWithWebkit).webkitAudioContext;
    if (!AudioContextClass) return cancelar;
    const audioContext = new AudioContextClass();
    const oscillator = audioContext.createOscillator();
    const gainNode = audioContext.createGain();
    const timers: ReturnType<typeof setTimeout>[] = [];
    let encerrado = false;

    oscillator.connect(gainNode);
    gainNode.connect(audioContext.destination);

    // Fecha o AudioContext: so parar o timer deixaria o contexto aberto
    const encerrarSom = () => {
      if (encerrado) return;
      encerrado = true;
      try {
        oscillator.stop();
      } catch {
        // ja parado pelo temporizador que encerra o som
      }
      void audioContext.close().catch(() => undefined);
    };

    if (type === "critical") {
      // Urgent beep pattern
      oscillator.frequency.value = 880;
      gainNode.gain.value = 0.3;
      oscillator.start();

      timers.push(
        setTimeout(() => {
          oscillator.frequency.value = 660;
        }, 150),
      );

      timers.push(
        setTimeout(() => {
          oscillator.frequency.value = 880;
        }, 300),
      );

      timers.push(setTimeout(encerrarSom, 450));
    } else {
      // Gentle notification
      oscillator.frequency.value = 523;
      gainNode.gain.value = 0.2;
      oscillator.start();

      timers.push(setTimeout(encerrarSom, 200));
    }

    cancelar = () => {
      timers.forEach(clearTimeout);
      encerrarSom();
    };
  } catch {
    // Silent fail on sound playback error
  }

  return cancelar;
}
