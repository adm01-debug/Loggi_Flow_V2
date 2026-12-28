import { useTheme } from "next-themes";
import { Toaster as Sonner, toast } from "sonner";
import type { ComponentProps } from "react";

type ToasterProps = ComponentProps<typeof Sonner>;

const Toaster = ({ ...props }: ToasterProps) => {
  const { theme = "system" } = useTheme();

  return (
    <Sonner
      theme={theme as ToasterProps["theme"]}
      className="toaster group"
      closeButton
      mobileOffset={{
        bottom: "calc(4rem + env(safe-area-inset-bottom) + 8px)",
      }}
      toastOptions={{
        closeButtonAriaLabel: "Fechar aviso",
        classNames: {
          toast:
            "group toast group-[.toaster]:bg-background group-[.toaster]:text-foreground group-[.toaster]:border-border group-[.toaster]:shadow-lg [@media(pointer:coarse)]:!pl-10",
          description: "group-[.toast]:text-muted-foreground",
          // Sem isto o botao segue o tema do sistema, e nao o do app.
          closeButton:
            "group-[.toaster]:!bg-background group-[.toaster]:!text-foreground group-[.toaster]:!border-border",
          actionButton:
            "group-[.toast]:bg-primary group-[.toast]:text-primary-foreground",
          cancelButton:
            "group-[.toast]:bg-muted group-[.toast]:text-muted-foreground",
        },
      }}
      {...props}
    />
  );
};

export { Toaster, toast };
