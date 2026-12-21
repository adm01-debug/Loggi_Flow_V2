import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { Map, Search } from "lucide-react";
import { PageHeader } from "@/components/common/PageHeader";
import { EmptyState } from "@/components/common/EmptyState";
import { Input } from "@/components/ui/input";
import {
  adminItems,
  gamificationItems,
  itensVisiveis,
  menuSections,
  type MenuItem,
} from "@/components/layout/menuSections";
import { useAuth } from "@/hooks/auth/useAuth";
import { cn } from "@/lib/utils";

interface Grupo {
  id: string;
  title: string;
  itens: MenuItem[];
}

// Etapas 061/062: o mapa vem do registro que alimenta a sidebar (menuSections),
// para nao existir uma segunda lista de telas que divirja da navegacao.
const gruposBase: Grupo[] = [
  ...menuSections.map((s) => ({ id: s.id, title: s.title, itens: s.items })),
  { id: "gamification", title: "Gamificação", itens: gamificationItems },
  { id: "admin", title: "Administração", itens: adminItems },
];

function normalizar(texto: string): string {
  return texto
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
}

// Mesma permissao da sidebar: item adminOnly e a secao Administracao so para admin.
function gruposDoPapel(isAdmin: boolean): Grupo[] {
  return gruposBase
    .filter((g) => isAdmin || g.id !== "admin")
    .map((g) => ({ ...g, itens: itensVisiveis(g.itens, isAdmin) }))
    .filter((g) => g.itens.length > 0);
}

export default function MapaSite() {
  const { isAdmin } = useAuth();
  const [busca, setBusca] = useState("");
  const termo = normalizar(busca.trim());

  const grupos = useMemo(() => {
    const visiveis = gruposDoPapel(isAdmin);
    if (!termo) return visiveis;
    return visiveis
      .map((g) => ({
        ...g,
        itens: g.itens.filter(
          (i) =>
            normalizar(i.title).includes(termo) ||
            normalizar(i.url).includes(termo) ||
            normalizar(g.title).includes(termo),
        ),
      }))
      .filter((g) => g.itens.length > 0);
  }, [termo, isAdmin]);

  const total = grupos.reduce((acc, g) => acc + g.itens.length, 0);

  return (
    <>
      <PageHeader
        as="h1"
        title="Mapa do sistema"
        description="Todas as telas do Loggi Flow, agrupadas por área — a saída para quem se perdeu."
        icon={Map}
      />

      <div className="mb-8 max-w-md">
        <label htmlFor="mapa-busca" className="sr-only">
          Buscar tela
        </label>
        <div className="relative">
          <Search
            className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground"
            aria-hidden="true"
          />
          <Input
            id="mapa-busca"
            value={busca}
            onChange={(e) => setBusca(e.target.value)}
            placeholder="Buscar tela pelo nome ou pelo endereço..."
            className="pl-9"
            autoComplete="off"
          />
        </div>
        <p className="mt-2 text-sm text-muted-foreground" aria-live="polite">
          {total} {total === 1 ? "tela encontrada" : "telas encontradas"}
        </p>
      </div>

      {grupos.length === 0 ? (
        <EmptyState
          icon={Search}
          title="Nenhuma tela encontrada"
          description={`Nada corresponde a "${busca}". Tente outro termo.`}
        />
      ) : (
        <div className="grid gap-6 md:grid-cols-2 xl:grid-cols-3">
          {grupos.map((grupo) => (
            <section
              key={grupo.id}
              aria-labelledby={`mapa-${grupo.id}`}
              className="rounded-2xl border border-border/50 bg-card/40 backdrop-blur-sm p-5"
            >
              <h2
                id={`mapa-${grupo.id}`}
                className="text-sm font-bold uppercase tracking-wider text-muted-foreground mb-3"
              >
                {grupo.title}
              </h2>
              <ul className="flex flex-col gap-1">
                {grupo.itens.map((item) => (
                  <li key={item.url}>
                    <Link
                      to={item.url}
                      className={cn(
                        "flex items-center gap-3 px-3 py-2 rounded-lg text-sm",
                        "text-foreground/80 hover:text-primary hover:bg-primary/10 transition-colors",
                        "focus:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                      )}
                    >
                      <item.icon
                        className="w-4 h-4 text-muted-foreground shrink-0"
                        aria-hidden="true"
                      />
                      <span className="truncate">{item.title}</span>
                      <span className="ml-auto text-xs text-muted-foreground/60 truncate hidden sm:inline">
                        {item.url}
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      )}
    </>
  );
}
