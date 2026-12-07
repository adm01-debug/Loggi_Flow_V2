import { cn } from "@/lib/utils";
import { buttonVariants } from "@/components/ui/button";

interface SkipLink {
  id: string;
  label: string;
}

const defaultLinks: SkipLink[] = [
  { id: "main-content", label: "Ir para conte?do principal" },
  { id: "main-navigation", label: "Ir para navegação" },
  { id: "search", label: "Ir para busca" },
];

interface SkipLinksProps {
  links?: SkipLink[];
}

/**
 * Etapa 060: os atalhos eram <Button onClick> chamando getElementById, o que o
 * leitor de tela nao anuncia como atalho e falhava em silencio quando o alvo
 * nao existia. Agora cada item e uma ancora real (#id), que o navegador move o
 * foco e a rolagem sozinho.
 *
 * Os tres destinos existem hoje: #main-content e #main-navigation em
 * MainLayout e #search no campo de busca do GlobalSearch.
 */
export function SkipLinks({ links = defaultLinks }: SkipLinksProps) {
  return (
    <nav
      aria-label="Links de atalho"
      className="sr-only focus-within:not-sr-only focus-within:fixed focus-within:top-0 focus-within:left-0 focus-within:z-[100] focus-within:p-4 focus-within:bg-background focus-within:shadow-lg"
    >
      <ul className="flex flex-col gap-2">
        {links.map((link) => (
          <li key={link.id}>
            <a
              href={`#${link.id}`}
              className={cn(
                buttonVariants({ variant: "default", size: "sm" }),
                "focus:outline-none focus:ring-2 focus:ring-ring",
              )}
            >
              {link.label}
            </a>
          </li>
        ))}
      </ul>
    </nav>
  );
}
