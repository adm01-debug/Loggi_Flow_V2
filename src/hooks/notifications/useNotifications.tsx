/* eslint-disable sonarjs/constructor-for-side-effects */
import { useCallback } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/auth/useAuth";
import { QUERY_STALE_TIME, QUERY_REFETCH_INTERVAL } from "@/lib/queryConfig";
import { assertGravou } from "@/lib/conflitoVersao";
import { toast } from "sonner";
import { descreverFalha } from "@/lib/mensagensErro";

export interface Notification {
  id: string;
  user_id: string;
  title: string;
  message: string;
  type: "info" | "success" | "warning" | "error" | "achievement";
  read: boolean;
  action_url: string | null;
  metadata: Record<string, unknown>;
  created_at: string;
  read_at: string | null;
}

export function useNotifications() {
  const { user } = useAuth();
  const queryClient = useQueryClient();

  // Fetch notifications
  const { data: notifications = [], isLoading } = useQuery({
    queryKey: ["notifications", user?.id],
    queryFn: async () => {
      if (!user?.id) return [];
      const { data, error } = await supabase
        .from("notifications")
        .select("*")
        .eq("user_id", user.id)
        .order("created_at", { ascending: false })
        .limit(50);
      if (error) throw error;
      return data as Notification[];
    },
    enabled: !!user?.id,
    staleTime: QUERY_STALE_TIME.DYNAMIC,
    refetchInterval: QUERY_REFETCH_INTERVAL.NOTIFICATIONS,
    refetchIntervalInBackground: false,
  });

  // Mark as read mutation
  const markAsReadMutation = useMutation({
    mutationFn: async (notificationId: string) => {
      const { error, count } = await supabase
        .from("notifications")
        .update({ read: true, read_at: new Date().toISOString() }, { count: "exact" })
        .eq("id", notificationId);
      if (error) throw error;
      assertGravou(count, "Marcar a notificação como lida");
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["notifications", user?.id] });
    },
    onError: (e) => toast.error("Erro: " + descreverFalha(e, "marcar a notificação como lida")),
  });

  // Mark all as read mutation
  const markAllAsReadMutation = useMutation({
    mutationFn: async () => {
      if (!user?.id) return;
      const { error } = await supabase
        .from("notifications")
        .update({ read: true, read_at: new Date().toISOString() })
        .eq("user_id", user.id)
        .eq("read", false);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["notifications", user?.id] });
    },
    onError: (e) => toast.error("Erro: " + descreverFalha(e, "marcar as notificações como lidas")),
  });

  // Delete notification mutation
  const deleteNotificationMutation = useMutation({
    mutationFn: async (notificationId: string) => {
      const { error, count } = await supabase
        .from("notifications")
        .delete({ count: "exact" })
        .eq("id", notificationId);
      if (error) throw error;
      assertGravou(count, "Excluir a notificação");
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["notifications", user?.id] });
    },
    onError: (e) => toast.error("Erro: " + descreverFalha(e, "excluir a notificação")),
  });

  // Request browser notification permission
  const requestPermission = useCallback(async () => {
    if (!("Notification" in window)) {
      return false;
    }

    if (window.Notification.permission === "granted") {
      return true;
    }

    if (window.Notification.permission !== "denied") {
      const permission = await window.Notification.requestPermission();
      return permission === "granted";
    }

    return false;
  }, []);

  // Show browser notification
  const showBrowserNotification = useCallback(
    (title: string, options?: NotificationOptions) => {
      if (window.Notification.permission === "granted") {
        new window.Notification(title, options);
      }
    },
    [],
  );

  // Computed values
  const unreadCount = notifications.filter((n) => !n.read).length;
  const unreadNotifications = notifications.filter((n) => !n.read);
  const recentNotifications = notifications.slice(0, 10);

  return {
    notifications,
    unreadNotifications,
    recentNotifications,
    unreadCount,
    isLoading,
    markAsRead: markAsReadMutation.mutate,
    markAllAsRead: markAllAsReadMutation.mutate,
    deleteNotification: deleteNotificationMutation.mutate,
    isMarkingAsRead: markAsReadMutation.isPending,
    requestPermission,
    showBrowserNotification,
  };
}

// Helper hook for notification badge
export function useNotificationBadge() {
  const { unreadCount } = useNotifications();
  return unreadCount;
}
