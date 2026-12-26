import * as React from "react";
import * as TabsPrimitive from "@radix-ui/react-tabs";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";
import { m } from "framer-motion";

const Tabs = TabsPrimitive.Root;

const tabsListVariants = cva("inline-flex items-center justify-center", {
  variants: {
    variant: {
      default: "rounded-xl bg-muted/50 p-1.5 gap-1",
      pills: "gap-2",
      underline: "border-b border-border gap-0",
      segment: "rounded-full bg-muted p-1 gap-0.5",
    },
  },
  defaultVariants: {
    variant: "default",
  },
});

interface TabsListProps
  extends
    React.ComponentPropsWithoutRef<typeof TabsPrimitive.List>,
    VariantProps<typeof tabsListVariants> {}

const TabsList = React.forwardRef<
  React.ElementRef<typeof TabsPrimitive.List>,
  TabsListProps
>(({ className, variant, ...props }, ref) => (
  <TabsPrimitive.List
    ref={ref}
    className={cn(tabsListVariants({ variant }), className)}
    {...props}
  />
));

/**
 * Lista usada como segmentador: os gatilhos filtram a mesma tela e nao ha
 * `TabsContent` montado.
 *
 * O Radix pinta `aria-controls="radix-:rX:-content-<valor>"` em todo gatilho,
 * apontando para um painel que so existe se houver `TabsContent` daquele valor.
 * Sem painel o id nao resolve e o axe reprova `aria-valid-attr-value` (critico)
 * em cada gatilho. O atributo e removido por DOM porque o Radix o reescreve a
 * cada render — limpar uma vez no mount nao resolveria.
 */
const TabsListSegmentada = React.forwardRef<
  React.ElementRef<typeof TabsPrimitive.List>,
  TabsListProps
>((props, ref) => {
  const proprio = React.useRef<React.ElementRef<
    typeof TabsPrimitive.List
  > | null>(null);
  const apontarPara = React.useCallback(
    (no: React.ElementRef<typeof TabsPrimitive.List> | null) => {
      proprio.current = no;
      if (typeof ref === "function") ref(no);
      else if (ref) (ref as React.MutableRefObject<typeof no>).current = no;
    },
    [ref],
  );

  React.useEffect(() => {
    const lista = proprio.current;
    if (!lista) return;
    const limpar = () => {
      lista.querySelectorAll<HTMLElement>("[aria-controls]").forEach((el) => {
        const alvo = el.getAttribute("aria-controls");
        if (alvo && !document.getElementById(alvo))
          el.removeAttribute("aria-controls");
      });
    };
    limpar();
    const observador = new MutationObserver(limpar);
    observador.observe(lista, {
      subtree: true,
      childList: true,
      attributes: true,
      attributeFilter: ["aria-controls"],
    });
    return () => observador.disconnect();
  }, []);

  return <TabsList ref={apontarPara} {...props} />;
});
TabsListSegmentada.displayName = "TabsListSegmentada";
TabsList.displayName = TabsPrimitive.List.displayName;

const tabsTriggerVariants = cva(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap font-medium transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50",
  {
    variants: {
      variant: {
        default: [
          "rounded-lg px-4 py-2 text-sm text-foreground/70",
          "hover:text-foreground hover:bg-background/50",
          "data-[state=active]:bg-background data-[state=active]:text-foreground data-[state=active]:shadow-md",
        ].join(" "),
        pills: [
          "rounded-full px-4 py-2 text-sm text-muted-foreground border border-transparent",
          "hover:text-foreground hover:bg-muted",
          "data-[state=active]:bg-primary data-[state=active]:text-primary-foreground hover:data-[state=active]:bg-primary hover:data-[state=active]:text-primary-foreground data-[state=active]:border-primary data-[state=active]:shadow-md",
        ].join(" "),
        underline: [
          "relative px-4 py-3 text-sm text-muted-foreground rounded-none",
          "hover:text-foreground",
          "data-[state=active]:text-primary",
          "after:absolute after:bottom-0 after:left-0 after:right-0 after:h-0.5 after:bg-transparent after:transition-colors",
          "data-[state=active]:after:bg-primary",
        ].join(" "),
        segment: [
          "rounded-full px-4 py-1.5 text-sm text-muted-foreground",
          "hover:text-foreground",
          "data-[state=active]:bg-background data-[state=active]:text-foreground data-[state=active]:shadow-sm",
        ].join(" "),
      },
    },
    defaultVariants: {
      variant: "default",
    },
  },
);

interface TabsTriggerProps
  extends
    React.ComponentPropsWithoutRef<typeof TabsPrimitive.Trigger>,
    VariantProps<typeof tabsTriggerVariants> {
  icon?: React.ReactNode;
  badge?: React.ReactNode;
}

const TabsTrigger = React.forwardRef<
  React.ElementRef<typeof TabsPrimitive.Trigger>,
  TabsTriggerProps
>(({ className, variant, icon, badge, children, ...props }, ref) => (
  <TabsPrimitive.Trigger
    ref={ref}
    className={cn(tabsTriggerVariants({ variant }), className)}
    {...props}
  >
    {icon}
    {children}
    {badge}
  </TabsPrimitive.Trigger>
));
TabsTrigger.displayName = TabsPrimitive.Trigger.displayName;

const TabsContent = React.forwardRef<
  React.ElementRef<typeof TabsPrimitive.Content>,
  React.ComponentPropsWithoutRef<typeof TabsPrimitive.Content> & {
    animated?: boolean;
  }
>(({ className, animated = true, children, ...props }, ref) => {
  return (
    <TabsPrimitive.Content
      ref={ref}
      className={cn(
        "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2",
        className,
      )}
      {...props}
    >
      {animated ? (
        <m.div
          initial={{ opacity: 0, y: 8, filter: "blur(4px)" }}
          animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
          exit={{ opacity: 0, y: -8, filter: "blur(4px)" }}
          transition={{ duration: 0.3, ease: [0.23, 1, 0.32, 1] }}
        >
          {children}
        </m.div>
      ) : (
        children
      )}
    </TabsPrimitive.Content>
  );
});
TabsContent.displayName = TabsPrimitive.Content.displayName;

export { Tabs, TabsList, TabsListSegmentada, TabsTrigger, TabsContent };
