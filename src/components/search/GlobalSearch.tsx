import * as React from "react";
import { useLocation, useNavigate } from "react-router-dom";
import {
  User,
  Truck,
  Package,
  Users,
  Building2,
  Search,
  Plus,
  Moon,
  Sun,
  Activity,
  LogOut,
  Map,
  LayoutGrid,
} from "lucide-react";
import {
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  CommandSeparator,
  CommandShortcut,
} from "@/components/ui/command";
import { useGlobalSearch } from "@/hooks/common/useGlobalSearch";
import { useAuth } from "@/hooks/auth/useAuth";
import { registrarEventoNavegacao } from "@/lib/telemetriaNavegacao";
import { useTheme } from "next-themes";
import { useToast } from "@/hooks/ui/use-toast";
import { EVENTO_ABRIR_BUSCA } from "@/lib/buscaGlobal";
import { rotas } from "@/lib/routes";

/** Compara sem acento e sem caixa, como o usuario digita. */
function normalizar(texto: string) {
  return texto
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}

export function GlobalSearch() {
  const navigate = useNavigate();
  const location = useLocation();
  const origem = `${location.pathname}${location.search}`;
  const { signOut, isAdmin, user } = useAuth();
  const { theme, setTheme } = useTheme();
  const { toast } = useToast();

  const { query, setQuery, results, isOpen, setIsOpen, clearSearch } =
    useGlobalSearch();

  // Etapa 136: a busca so achava registros. Telas do sistema entram como
  // destino direto, com o mesmo nome que o menu e o breadcrumb usam.
  const telasEncontradas = React.useMemo(() => {
    const termo = normalizar(query);
    if (!termo) return [];
    return rotas
      .filter((rota) => !rota.publica && !rota.redirecionaPara)
      .filter((rota) => !rota.path.includes(":"))
      .filter((rota) => (rota.requiresAdmin ? isAdmin : true))
      .filter((rota) => normalizar(rota.label).includes(termo))
      .slice(0, 6);
  }, [query, isAdmin]);

  React.useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if (e.key === "k" && (e.metaKey || e.ctrlKey)) {
        e.preventDefault();
        setIsOpen((open) => !open);
      }
    };

    // Etapa 131: o dialogo tambem abre pelo gatilho do celular.
    const abrir = () => setIsOpen(true);

    document.addEventListener("keydown", down);
    document.addEventListener(EVENTO_ABRIR_BUSCA, abrir);
    return () => {
      document.removeEventListener("keydown", down);
      document.removeEventListener(EVENTO_ABRIR_BUSCA, abrir);
    };
  }, [setIsOpen]);

  // Etapa 039: a busca sai do empilhamento (fecha com `replace`) e o destino
  // recebe a origem, para o Voltar devolver a pessoa a tela de onde buscou.
  const irPara = (url: string) => {
    // Etapa 194: a busca registra termo, tamanho do resultado e a escolha.
    registrarEventoNavegacao(
      {
        tipo: "busca",
        termo: query,
        resultados: results.length,
        escolhido: url,
      },
      user?.id,
    ).catch(() => undefined);
    navigate(url, { state: { from: origem } });
  };

  const handleCommand = (callback: () => void) => {
    callback();
    setIsOpen(false);
    clearSearch();
  };

  return (
    <>
      <button
        id="search"
        type="button"
        aria-haspopup="dialog"
        onClick={() => setIsOpen(true)}
        className="flex items-center gap-2 px-3 py-1.5 text-sm text-muted-foreground border rounded-md hover:bg-accent transition-colors w-full whitespace-nowrap"
      >
        <Search className="h-4 w-4" />
        <span className="flex-1 text-left">Busca rápida...</span>
        <kbd className="pointer-events-none hidden h-5 select-none items-center gap-1 rounded border bg-muted px-1.5 font-mono text-[10px] font-medium opacity-100 sm:flex">
          <span className="text-xs">⌘</span>K
        </kbd>
      </button>

      <CommandDialog open={isOpen} onOpenChange={setIsOpen}>
        <CommandInput
          placeholder="Busque entregas, coletas ou digite um comando..."
          value={query}
          onValueChange={setQuery}
        />
        <CommandList>
          <CommandEmpty>Nenhum resultado encontrado.</CommandEmpty>

          {query.length > 0 && results.length > 0 && (
            <CommandGroup heading="Resultados da Busca">
              {results.map((result) => (
                <CommandItem
                  key={result.id}
                  // Etapa 138: o cmdk filtra pelo texto do item; sem o `value`
                  // composto, o achado por endereco/codigo de rastreio (que so
                  // existe no subtitle) era escondido pelo proprio filtro.
                  value={`${result.title} ${result.subtitle} ${result.id}`}
                  onSelect={() => handleCommand(() => irPara(result.url))}
                >
                  {result.type === "entrega" && (
                    <Truck className="mr-2 h-4 w-4" />
                  )}
                  {result.type === "coleta" && (
                    <Package className="mr-2 h-4 w-4" />
                  )}
                  {result.type === "cliente" && (
                    <Users className="mr-2 h-4 w-4" />
                  )}
                  {result.type === "fornecedor" && (
                    <Building2 className="mr-2 h-4 w-4" />
                  )}
                  <span>{result.title}</span>
                  <span className="ml-2 text-xs text-muted-foreground">
                    {result.subtitle}
                  </span>
                </CommandItem>
              ))}
            </CommandGroup>
          )}

          {telasEncontradas.length > 0 && (
            <CommandGroup heading="Telas">
              {telasEncontradas.map((rota) => (
                <CommandItem
                  key={rota.path}
                  value={`tela ${rota.label} ${rota.path}`}
                  onSelect={() => handleCommand(() => irPara(rota.path))}
                >
                  <LayoutGrid className="mr-2 h-4 w-4" />
                  <span>{rota.label}</span>
                  {rota.section && (
                    <span className="ml-2 text-xs text-muted-foreground">
                      {rota.section}
                    </span>
                  )}
                </CommandItem>
              ))}
            </CommandGroup>
          )}

          {/* Etapa 138: as acoes rapidas abrem o formulario de verdade, nao a
              lista — quem decide isso e a URL (`?coleta=nova`, `?novo-cliente`). */}
          <CommandGroup heading="Ações Rápidas">
            <CommandItem
              onSelect={() =>
                handleCommand(() => irPara("/coletas?coleta=nova"))
              }
            >
              <Plus className="mr-2 h-4 w-4" />
              <span>Nova Coleta</span>
            </CommandItem>
            <CommandItem
              onSelect={() =>
                handleCommand(() => irPara("/envios?envio=novo"))
              }
            >
              <Truck className="mr-2 h-4 w-4" />
              <span>Nova Entrega</span>
            </CommandItem>
            <CommandItem
              onSelect={() =>
                handleCommand(() =>
                  irPara("/clientes?novo-cliente=1"),
                )
              }
            >
              <Users className="mr-2 h-4 w-4" />
              <span>Novo Cliente</span>
            </CommandItem>
            <CommandItem
              onSelect={() =>
                handleCommand(() =>
                  irPara("/fornecedores?novo-fornecedor=1"),
                )
              }
            >
              <Building2 className="mr-2 h-4 w-4" />
              <span>Novo Fornecedor</span>
            </CommandItem>
            <CommandItem
              onSelect={() =>
                handleCommand(() => irPara("/cotacao-frete"))
              }
            >
              <Map className="mr-2 h-4 w-4" />
              <span>Cotar Frete</span>
            </CommandItem>
          </CommandGroup>

          <CommandSeparator />

          <CommandGroup heading="Configurações e Ferramentas">
            <CommandItem
              onSelect={() =>
                handleCommand(() =>
                  setTheme(theme === "dark" ? "light" : "dark"),
                )
              }
            >
              {theme === "dark" ? (
                <Sun className="mr-2 h-4 w-4" />
              ) : (
                <Moon className="mr-2 h-4 w-4" />
              )}
              <span>
                Alternar Tema ({theme === "dark" ? "Claro" : "Escuro"})
              </span>
            </CommandItem>
            <CommandItem
              onSelect={() => handleCommand(() => irPara("/perfil"))}
            >
              <User className="mr-2 h-4 w-4" />
              <span>Meu Perfil</span>
              <CommandShortcut>⌘P</CommandShortcut>
            </CommandItem>
            {isAdmin && (
              <CommandItem
                onSelect={() =>
                  handleCommand(() => irPara("/admin/telemetria"))
                }
              >
                <Activity className="mr-2 h-4 w-4" />
                <span>Telemetria do Sistema</span>
              </CommandItem>
            )}
            <CommandItem
              onSelect={() =>
                handleCommand(() => {
                  signOut();
                  toast({ title: "Sessão encerrada" });
                })
              }
            >
              <LogOut className="mr-2 h-4 w-4" />
              <span>Sair do Sistema</span>
            </CommandItem>
          </CommandGroup>
        </CommandList>
      </CommandDialog>
    </>
  );
}
