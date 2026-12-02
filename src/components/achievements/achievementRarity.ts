import type { LucideIcon } from "lucide-react";

export interface AchievementBadgeData {
  id: string;
  name: string;
  description: string;
  icon: LucideIcon;
  rarity: "common" | "rare" | "epic" | "legendary";
  xpReward: number;
  coinsReward: number;
  unlocked: boolean;
  unlockedAt?: Date;
  progress?: number;
  maxProgress?: number;
}

export const rarityConfig = {
  common: {
    border: "border-muted-foreground/30",
    bg: "bg-muted/30",
    glow: "",
    label: "Comum",
    labelColor: "text-muted-foreground",
  },
  rare: {
    border: "border-info/50",
    bg: "bg-info/10",
    glow: "shadow-[0_0_15px_hsl(var(--info)/0.3)]",
    label: "Raro",
    labelColor: "text-info",
  },
  epic: {
    border: "border-primary/50",
    bg: "bg-primary/10",
    glow: "shadow-[0_0_20px_hsl(var(--primary)/0.4)]",
    label: "Épico",
    labelColor: "text-primary",
  },
  legendary: {
    border: "border-coins/50",
    bg: "bg-coins/10",
    glow: "shadow-[0_0_25px_hsl(var(--coins)/0.5)]",
    label: "Lendário",
    labelColor: "text-coins",
  },
};
