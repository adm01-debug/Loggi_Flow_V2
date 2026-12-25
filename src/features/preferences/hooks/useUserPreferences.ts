import { useEffect, useCallback, useMemo } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useLocalStorage } from "@/hooks/common/useLocalStorage";
import { useAuth } from "@/hooks/auth/useAuth";
import { supabase } from "@/integrations/supabase/client";
import type { Json } from "@/integrations/supabase/types";
import { QUERY_STALE_TIME } from "@/lib/queryConfig";
import { UserPreferences, AccessibilitySettings } from "../types";
import { densityCssVars } from "../densityTokens";
import { toast } from "sonner";
import { descreverFalha } from "@/lib/mensagensErro";

const PREFERENCES_STORAGE_KEY = "logiflow-user-prefs";

const DEFAULT_PREFERENCES: UserPreferences = {
  density: "standard",
  theme: "system",
  accessibility: {
    highContrast: false,
    reducedMotion: false,
    fontSize: "md",
    dyslexicFont: false,
  },
  language: "pt-BR",
  gamification: {
    showParticles: true,
    soundEffects: true,
    accentColor: "#0ea5e9",
    animationSpeed: "normal",
    vibrationIntensity: "low",
  },
};

/** Preferências salvas antes de um campo novo existir ficam com o padrão do campo. */
function mesclar(
  salvas: Partial<UserPreferences> | null | undefined,
): UserPreferences {
  if (!salvas) return DEFAULT_PREFERENCES;
  const gamification = {
    ...DEFAULT_PREFERENCES.gamification,
    ...(salvas.gamification ?? {}),
  };
  if (gamification.accentColor === "#ea384c") {
    gamification.accentColor = DEFAULT_PREFERENCES.gamification.accentColor;
  }
  return {
    ...DEFAULT_PREFERENCES,
    ...salvas,
    accessibility: {
      ...DEFAULT_PREFERENCES.accessibility,
      ...(salvas.accessibility ?? {}),
    },
    gamification,
  };
}

const TEXTO_CLARO = "0 0% 100%";
const TEXTO_ESCURO = "222 47% 4%";

/** "#rrggbb" → "H S% L%", o formato que hsl(var(--primary)) espera. */
function hexParaHsl(hex: string): string | null {
  const m = /^#([0-9a-f]{6})$/i.exec(hex);
  if (!m) return null;
  const n = parseInt(m[1], 16);
  const r = ((n >> 16) & 255) / 255;
  const g = ((n >> 8) & 255) / 255;
  const b = (n & 255) / 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) / 2;
  const d = max - min;
  let h = 0;
  let s = 0;
  if (d !== 0) {
    s = d / (1 - Math.abs(2 * l - 1));
    if (max === r) h = ((g - b) / d) % 6;
    else if (max === g) h = (b - r) / d + 2;
    else h = (r - g) / d + 4;
    h = Math.round(h * 60);
    if (h < 0) h += 360;
  }
  return `${h} ${Math.round(s * 100)}% ${Math.round(l * 100)}%`;
}

function luminancia(r: number, g: number, b: number): number {
  const canal = (c: number) =>
    c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  return 0.2126 * canal(r) + 0.7152 * canal(g) + 0.0722 * canal(b);
}

/** Entre branco e o quase preto do fundo, o que dá mais contraste sobre a cor. */
function textoSobreCor(hex: string): string {
  const n = parseInt(hex.slice(1), 16);
  const fundo = luminancia(
    ((n >> 16) & 255) / 255,
    ((n >> 8) & 255) / 255,
    (n & 255) / 255,
  );
  const escuro = luminancia(5 / 255, 8 / 255, 15 / 255);
  const contrasteClaro = 1.05 / (fundo + 0.05);
  const contrasteEscuro = (fundo + 0.05) / (escuro + 0.05);
  return contrasteClaro >= contrasteEscuro ? TEXTO_CLARO : TEXTO_ESCURO;
}

/**
 * Etapa 192: a preferência acompanha o usuário, não o navegador. O localStorage
 * continua como cache (funciona deslogado e antes da resposta do banco); a linha
 * em `user_panel_preferences.ui_preferences` é a fonte de verdade entre máquinas.
 */
export function useUserPreferences() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [locais, setLocais] = useLocalStorage<UserPreferences>(
    PREFERENCES_STORAGE_KEY,
    DEFAULT_PREFERENCES,
  );

  const { data: remotas } = useQuery({
    queryKey: ["user-ui-preferences", user?.id],
    enabled: !!user?.id,
    staleTime: QUERY_STALE_TIME.USER,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("user_panel_preferences")
        .select("ui_preferences")
        .eq("user_id", user!.id)
        .maybeSingle();
      if (error) throw error;

      const salvas = data?.ui_preferences as Partial<UserPreferences> | null;
      if (salvas) return mesclar(salvas);

      // Primeiro acesso deste usuário ao banco: sobe o que já estava neste navegador.
      const iniciais = mesclar(locais);
      const { error: erroSalvar } = await supabase
        .from("user_panel_preferences")
        .upsert(
          { user_id: user!.id, ui_preferences: iniciais as unknown as Json },
          { onConflict: "user_id" },
        );
      if (erroSalvar) throw erroSalvar;
      return iniciais;
    },
  });

  const preferences = useMemo(
    () => mesclar(remotas ?? locais),
    [remotas, locais],
  );

  const { mutate: salvarNoBanco } = useMutation({
    mutationFn: async (proximas: UserPreferences) => {
      if (!user?.id) return;
      const { error } = await supabase
        .from("user_panel_preferences")
        .upsert(
          { user_id: user.id, ui_preferences: proximas as unknown as Json },
          { onConflict: "user_id" },
        );
      if (error) throw error;
    },
    onSuccess: (_data, proximas) => {
      queryClient.setQueryData(["user-ui-preferences", user?.id], proximas);
    },
    onError: (e) =>
      toast.error("Erro: " + descreverFalha(e, "salvar as preferências")),
  });

  const persistir = useCallback(
    (proximas: UserPreferences) => {
      setLocais(proximas);
      if (user?.id) salvarNoBanco(proximas);
    },
    [setLocais, salvarNoBanco, user?.id],
  );

  const updatePreference = useCallback(
    <K extends keyof UserPreferences>(key: K, value: UserPreferences[K]) => {
      persistir({ ...preferences, [key]: value });
    },
    [persistir, preferences],
  );

  const updateAccessibility = useCallback(
    <K extends keyof AccessibilitySettings>(
      key: K,
      value: AccessibilitySettings[K],
    ) => {
      persistir({
        ...preferences,
        accessibility: { ...preferences.accessibility, [key]: value },
      });
    },
    [persistir, preferences],
  );

  const updateGamification = useCallback(
    <K extends keyof UserPreferences["gamification"]>(
      key: K,
      value: UserPreferences["gamification"][K],
    ) => {
      persistir({
        ...preferences,
        gamification: { ...preferences.gamification, [key]: value },
      });
    },
    [persistir, preferences],
  );

  useEffect(() => {
    const root = document.documentElement;

    // Apply Density — inclui --table-padding e --density-font-size, que sao as
    // variaveis que src/components/ui/table.tsx le de fato. Antes so escrevia
    // --ui-padding e --base-font-size (esta ultima sem nenhum leitor), entao a
    // escolha de densidade nao mudava a tabela.
    for (const [name, value] of Object.entries(
      densityCssVars(preferences.density),
    )) {
      root.style.setProperty(name, value);
    }

    // Apply Accessibility: High Contrast
    if (preferences.accessibility.highContrast) {
      root.classList.add("high-contrast");
    } else {
      root.classList.remove("high-contrast");
    }

    // Apply Accessibility: Reduced Motion
    if (preferences.accessibility.reducedMotion) {
      root.classList.add("reduced-motion");
    } else {
      root.classList.remove("reduced-motion");
    }

    // Apply Accessibility: Font Size
    const fontScaleMap: Record<string, string> = {
      sm: "0.9",
      md: "1.0",
      lg: "1.15",
      xl: "1.3",
    };
    // Sem escala conhecida vale o tamanho padrao (`1`), nao o maior: o `?? "1.3"`
    // anterior ampliava a pagina em 30% para qualquer perfil sem `fontSize`
    // gravado — inclusive no primeiro acesso e nos builds de E2E, cujo seed de
    // preferencias nao traz a chave. Com o texto ampliado, os rotulos de 10px do
    // shell e dos widgets passavam do limiar de contraste do axe (medido em
    // webkit, 2026-12-24: `.sm:inline` de "Algo confuso?" a 10.5px sobre
    // `bg-secondary/80`).
    root.style.setProperty(
      "--font-scale",
      fontScaleMap[preferences.accessibility.fontSize] ?? "1",
    );

    // Apply Dyslexic Font
    if (preferences.accessibility.dyslexicFont) {
      root.classList.add("font-dyslexic");
    } else {
      root.classList.remove("font-dyslexic");
    }

    // Apply Theme
    const isDark =
      preferences.theme === "dark" ||
      (preferences.theme === "system" &&
        window.matchMedia("(prefers-color-scheme: dark)").matches);

    if (isDark) {
      root.classList.add("dark");
      root.classList.remove("light");
    } else {
      root.classList.remove("dark");
      root.classList.add("light");
    }

    // Apply Gamification Accent
    const cor = preferences.gamification.accentColor;
    const hsl =
      cor === DEFAULT_PREFERENCES.gamification.accentColor
        ? null
        : hexParaHsl(cor);
    if (hsl) {
      root.style.setProperty("--primary", hsl);
      root.style.setProperty("--primary-foreground", textoSobreCor(cor));
    } else {
      root.style.removeProperty("--primary");
      root.style.removeProperty("--primary-foreground");
    }

    // Apply Animation Speed
    const speedMap = { fast: "0.6", normal: "1.0", smooth: "1.6" };
    const baseSpeed =
      speedMap[preferences.gamification.animationSpeed] || "1.0";
    root.style.setProperty("--animation-speed-scale", baseSpeed);

    // Apply Vibration Intensity
    const vibrationMap = { none: "0", low: "5", high: "15" };
    root.style.setProperty(
      "--vibration-intensity",
      vibrationMap[preferences.gamification.vibrationIntensity] || "5",
    );

    // Global duration adjustments for motion components
    root.style.setProperty(
      "--transition-duration",
      `${0.3 * parseFloat(baseSpeed)}s`,
    );
  }, [preferences]);

  return {
    preferences,
    updatePreference,
    updateAccessibility,
    updateGamification,
  };
}
