import {
  Check,
  AlertCircle,
  Package,
  Truck,
  AlertTriangle,
  Info,
  type LucideIcon,
} from "lucide-react";

export const typeConfig: Record<string, { icon: LucideIcon; color: string }> = {
  info: { icon: Info, color: "text-info" },
  success: { icon: Check, color: "text-success" },
  warning: { icon: AlertTriangle, color: "text-warning" },
  error: { icon: AlertCircle, color: "text-destructive" },
  coleta: { icon: Package, color: "text-primary" },
  entrega: { icon: Truck, color: "text-info" },
};

export const PAGE_SIZE_OPTIONS = [10, 15, 25, 50];
