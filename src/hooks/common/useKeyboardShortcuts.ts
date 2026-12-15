import { useCallback, useContext, useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { irParaConteudoPrincipal } from "@/lib/focoConteudo";
import { NavigationContext } from "./navigationContext";

export interface ShortcutOptions {
  alt?: boolean;
  ctrl?: boolean;
  meta?: boolean;
  shift?: boolean;
  disabled?: boolean;
}

export interface GlobalShortcut {
  /** Teclas como mostrar na tela. Sequência usa "então": ["G", "então", "D"]. */
  keys: string[];
  description: string;
  category: string;
  /**
   * Etapa 142: atalho que também existe no navegador. A nota diz qual dos dois
   * atende e quando o navegador continua dono da tecla — o guia mostra isso,
   * para a escolha não ser um sequestro silencioso.
   */
  conflito?: string;
}

/**
 * Fonte única dos atalhos **que existem de verdade**. O modal de ajuda
 * (`KeyboardShortcutsHelp`) lê daqui.
 *
 * Antes havia duas listas e nenhuma batia com o código: `shortcutsList` aqui
 * (6 itens) e um array próprio no modal com 13, anunciando Ctrl+B, Ctrl+N,
 * Ctrl+S, Ctrl+E e Delete — nenhum deles implementado. Quem entra numa lista
 * destas tem de ter handler registrado.
 */
export const GLOBAL_SHORTCUTS: GlobalShortcut[] = [
  {
    keys: ["Alt", "←"],
    description: "Voltar para a tela anterior",
    category: "Navegação",
    conflito:
      "O navegador também usa Alt+← para voltar. Aqui ele volta pela pilha do sistema, que respeita os diálogos abertos; sem destino, a tecla fica com o navegador.",
  },
  {
    keys: ["Alt", "→"],
    description: "Avançar",
    category: "Navegação",
    conflito:
      "Só age quando há para onde avançar; quando não há, a tecla fica com o navegador.",
  },
  {
    keys: ["Alt", "H"],
    description: "Ir para o início",
    category: "Navegação",
  },
  {
    keys: ["Alt", "C"],
    description: "Ir direto ao conteúdo principal",
    category: "Navegação",
  },
  {
    keys: ["Alt", "N"],
    description: "Ir para Despachos",
    category: "Navegação",
  },
  {
    keys: ["Alt", "P"],
    description: "Ir para Meu perfil",
    category: "Navegação",
  },
  {
    keys: ["G", "então", "D"],
    description: "Ir para o Dashboard",
    category: "Sequências",
  },
  {
    keys: ["G", "então", "C"],
    description: "Ir para Coletas",
    category: "Sequências",
  },
  {
    keys: ["Ctrl", "K"],
    description: "Abrir a busca global",
    category: "Navegação",
    conflito:
      "No Firefox esta combinação abre a barra de busca do navegador; aqui ela abre a busca do sistema, que acha registro, tela e ação.",
  },
  {
    keys: ["Ctrl", "/"],
    description: "Mostrar estes atalhos",
    category: "Ajuda",
  },
  {
    keys: ["Shift", "?"],
    description: "Mostrar estes atalhos",
    category: "Ajuda",
  },
  {
    keys: ["N"],
    description: "Novo registro da listagem aberta",
    category: "Listagens",
  },
  {
    keys: ["E"],
    description: "Exportar a listagem filtrada",
    category: "Listagens",
  },
  {
    keys: ["F"],
    description: "Levar o foco ao campo de busca da listagem",
    category: "Listagens",
  },
  { keys: ["Esc"], description: "Fechar o diálogo aberto", category: "Geral" },
];

/** Sequências registradas pelo `useGlobalShortcuts`: prefixo G + segunda tecla. */
export const SHORTCUT_SEQUENCE_PREFIX = "g";

/** Janela para digitar a segunda tecla da sequência. */
export const SHORTCUT_SEQUENCE_TIMEOUT_MS = 1500;

/**
 * `true` quando o foco está num campo de digitação — atalho de letra isolada
 * (como a sequência G+D) não pode roubar a tecla de quem está escrevendo.
 */
export function isTypingTarget(target: EventTarget | null): boolean {
  const el = target as HTMLElement | null;
  if (!el || typeof el.tagName !== "string") return false;
  const tag = el.tagName.toUpperCase();
  if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return true;
  return el.isContentEditable === true;
}

export function formatShortcut(key: string, options: ShortcutOptions) {
  const parts = [];
  if (options.meta || options.ctrl) parts.push("⌘");
  if (options.alt) parts.push("Alt");
  if (options.shift) parts.push("Shift");
  parts.push(key.toUpperCase());
  return parts.join(" + ");
}

export function useKeyboardShortcut(
  key: string,
  callback: () => void,
  options: ShortcutOptions = {},
) {
  useEffect(() => {
    if (options.disabled) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (!event.key) return;
      // Etapa 043: com um dialogo aberto, Alt+? (e todo atalho global) não
      // troca de tela: quem sai do dialogo e o proprio dialogo.
      if (
        options.alt &&
        document.querySelector("[role=dialog],[role=alertdialog]")
      ) {
        return;
      }
      // Etapa 132 / ficha #60: Alt+N dentro de um campo de texto navegava e a
      // pessoa perdia o que estava escrevendo. Atalho com Alt também não dispara
      // com o foco num campo editavel (Alt+1..8 das abas de Melhor Envio trocava
      // a tela no meio da digitação); Ctrl+K e Shift+? continuam valendo.
      if ((!options.ctrl || !options.meta) && !options.shift && (options.alt || (!options.ctrl && !options.meta)) && isTypingTarget(event.target)) {
        return;
      }
      const isKeyMatch = event.key.toLowerCase() === key.toLowerCase();
      const isAltMatch = !!options.alt === event.altKey;
      const isCtrlMatch = !!options.ctrl === event.ctrlKey;
      const isMetaMatch = !!options.meta === event.metaKey;
      const isShiftMatch = !!options.shift === event.shiftKey;

      if (
        isKeyMatch &&
        isAltMatch &&
        isCtrlMatch &&
        isMetaMatch &&
        isShiftMatch
      ) {
        event.preventDefault();
        callback();
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [key, callback, options]);
}

/**
 * Sequência de duas teclas (estilo Gmail): pressione `prefix`, depois a segunda
 * tecla dentro de `SHORTCUT_SEQUENCE_TIMEOUT_MS`. Ignora quando o foco está num
 * campo de digitação e quando há modificador (Ctrl/Alt/Meta) pressionado.
 */
export function useKeySequence(
  prefix: string,
  actions: Record<string, () => void>,
  options: { disabled?: boolean } = {},
) {
  // Ref atualizada em efeito, nao no corpo do render: escrever em ref durante o
  // render e impuro e o lint reprova. O objeto `actions` e recriado a cada render,
  // entao este efeito roda sempre — e so uma atribuicao.
  const actionsRef = useRef(actions);
  useEffect(() => {
    actionsRef.current = actions;
  }, [actions]);

  useEffect(() => {
    if (options.disabled) return;

    let armed = false;
    let timer: ReturnType<typeof setTimeout> | undefined;

    const disarm = () => {
      armed = false;
      if (timer) clearTimeout(timer);
      timer = undefined;
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (!event.key) return;
      if (event.ctrlKey || event.altKey || event.metaKey) {
        disarm();
        return;
      }
      if (isTypingTarget(event.target)) {
        disarm();
        return;
      }

      const key = event.key.toLowerCase();

      if (armed) {
        const action = actionsRef.current[key];
        disarm();
        if (action) {
          event.preventDefault();
          action();
        }
        return;
      }

      if (key === prefix.toLowerCase()) {
        armed = true;
        timer = setTimeout(disarm, SHORTCUT_SEQUENCE_TIMEOUT_MS);
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      disarm();
    };
  }, [prefix, options.disabled]);
}

export function useGlobalShortcuts() {
  const navigate = useNavigate();
  // Dependencia opcional: sem NavigationProvider o hook cai em "/", para nao
  // derrubar telas isoladas e testes com mock de react-router-dom.
  const ctx = useContext(NavigationContext);

  // Alt+<- usa o mesmo goBack do header e da bottom nav (pilha interna do app,
  // com o pai da rota como fallback). Era a ultima copia de
  // `window.history.length > 2` em atalho — ver ADR 0016.
  const goBack = useCallback(() => {
    if (ctx) ctx.goBack("atalho");
    else navigate("/");
  }, [ctx, navigate]);

  // Etapa 142: sem destino na pilha a tecla nao e sequestrada em silencio — o
  // navegador assume o Alt+<- nativo.
  useKeyboardShortcut("ArrowLeft", goBack, {
    alt: true,
    disabled: !!ctx && !ctx.canGoBack,
  });

  // Etapa 134: avanca pela pilha do provider; inativo quando nao ha destino.
  useKeyboardShortcut("ArrowRight", () => ctx?.goForward(), {
    alt: true,
    disabled: !ctx?.canGoForward,
  });
  useKeyboardShortcut("h", () => navigate("/"), { alt: true });
  useKeyboardShortcut("n", () => navigate("/despachos"), { alt: true });
  useKeyboardShortcut("p", () => navigate("/perfil"), { alt: true });
  // Etapa 143: pula o menu e o cabeçalho sem sair da tela.
  useKeyboardShortcut("c", irParaConteudoPrincipal, { alt: true });

  // Sequências G+D e G+C, prometidas em docs/INVENTARIO_FUNCIONALIDADES.md e
  // docs/PLANO_MELHORIAS_2026.md e até aqui inexistentes (ficha 01-15).
  useKeySequence(SHORTCUT_SEQUENCE_PREFIX, {
    d: () => navigate("/"),
    c: () => navigate("/coletas"),
  });
}

export function useShortcutsDialog() {
  const [isOpen, setIsOpen] = useState(false);
  return { isOpen, setIsOpen };
}

export function useKeyboardShortcuts() {
  useGlobalShortcuts();
}
