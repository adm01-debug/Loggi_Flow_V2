import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { Route, Truck, Upload, Loader2 } from "lucide-react";
import { ErrorState } from "@/components/common/ErrorState";
import { PageHeader } from "@/components/common/PageHeader";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { RotaSearchFilter } from "@/components/transportadoras/RotaSearchFilter";
import { RotaResultsList } from "@/components/transportadoras/RotaResultsList";
import { RotaFormDialog } from "@/components/transportadoras/RotaFormDialog";
import { BulkRouteImport } from "@/components/transportadoras/BulkRouteImport";
import { ConfirmDialog } from "@/components/common/ConfirmDialog";
import {
  useTransportadoraRotas,
  RotaFilter,
  TransportadoraRota,
} from "@/hooks/logistics/useTransportadoraRotas";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";

export default function RotasTransportadoras() {
  const navigate = useNavigate();
  const [activeFilters, setActiveFilters] = useState<RotaFilter>({
    apenas_ativas: true,
  });
  const [searchResults, setSearchResults] = useState<
    TransportadoraRota[] | null
  >(null);
  const [rotaEmEdicao, setRotaEmEdicao] = useState<TransportadoraRota | null>(
    null,
  );
  const [rotaParaExcluir, setRotaParaExcluir] =
    useState<TransportadoraRota | null>(null);

  const { rotas, isLoading, error, addRota, updateRota, deleteRota } =
    useTransportadoraRotas(activeFilters);

  // Fetch transportadoras for the form
  const { data: transportadoras = [] } = useQuery({
    queryKey: ["transportadoras-list"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("transportadoras_publicas")
        .select("id, nome_fantasia")
        .is("deleted_at", null)
        .eq("homologada", true)
        .order("nome_fantasia")
        .limit(200);

      if (error) throw error;
      return (data ?? []).flatMap((t) =>
        t.id != null && t.nome_fantasia != null
          ? [{ id: t.id, nome_fantasia: t.nome_fantasia }]
          : [],
      );
    },
  });

  const handleSearch = (filters: RotaFilter) => {
    setActiveFilters(filters);
    setSearchResults(null); // Use main query results
  };

  const handleClear = () => {
    setActiveFilters({ apenas_ativas: true });
    setSearchResults(null);
  };

  const handleSelectRota = (rota: TransportadoraRota) => {
    // Antes so aparecia um toast e a selecao morria aqui. A tela de
    // transportadoras ja abre a edicao por `?transportadora=<id>` (etapa 065),
    // entao e por ali que o operador continua o trabalho.
    const nome = rota.transportadora?.nome_fantasia ?? "transportadora";
    toast.success(`Abrindo ${nome}`);
    navigate(`/transportadoras?transportadora=${rota.transportadora_id}`);
  };

  const displayedRotas = searchResults || rotas;

  const descreveRota = (rota: TransportadoraRota) =>
    `${rota.transportadora?.nome_fantasia ?? "transportadora"}: ${
      rota.origem_cidade || rota.origem_estado
    } → ${rota.destino_cidade || rota.destino_estado}`;

  if (isLoading) {
    return (
      <>
        <div className="flex min-h-[50vh] items-center justify-center">
          <Loader2 className="h-8 w-8 animate-spin text-primary" />
        </div>
      </>
    );
  }

  if (error) {
    return (
      <>
        <div className="flex min-h-[50vh] items-center justify-center">
          <ErrorState
            title="Erro ao carregar rotas de transportadoras"
            description="Não foi possível carregar as rotas. Tente novamente em instantes."
            onRetry={() => window.location.reload()}
          />
        </div>
      </>
    );
  }

  return (
    <>
      <PageHeader
        as="h1"
        title="Rotas de Transportadoras"
        description="Busque e gerencie as rotas e praças atendidas por cada transportadora"
        icon={Route}
        actions={
          <RotaFormDialog
            transportadoras={transportadoras}
            onSubmit={(data) => addRota.mutate(data)}
            isLoading={addRota.isPending}
          />
        }
      />

      <Tabs defaultValue="buscar" className="space-y-6">
        <TabsList>
          <TabsTrigger value="buscar" className="gap-2">
            <Route className="h-4 w-4" />
            Buscar Rotas
          </TabsTrigger>
          <TabsTrigger value="gerenciar" className="gap-2">
            <Truck className="h-4 w-4" />
            Gerenciar Rotas
          </TabsTrigger>
          <TabsTrigger value="importar" className="gap-2">
            <Upload className="h-4 w-4" />
            Importação em Massa
          </TabsTrigger>
        </TabsList>

        <TabsContent value="buscar" className="space-y-6">
          <RotaSearchFilter
            onSearch={handleSearch}
            onClear={handleClear}
            isLoading={isLoading}
          />

          <RotaResultsList
            rotas={displayedRotas}
            isLoading={isLoading}
            onSelectRota={handleSelectRota}
          />
        </TabsContent>

        <TabsContent value="gerenciar" className="space-y-6">
          <div className="flex items-center justify-between">
            <p className="text-sm text-muted-foreground">
              {rotas.length} rota(s) cadastrada(s)
            </p>
            <RotaFormDialog
              transportadoras={transportadoras}
              onSubmit={(data) => addRota.mutate(data)}
              isLoading={addRota.isPending}
            />
          </div>

          <RotaResultsList
            rotas={rotas}
            isLoading={isLoading}
            onEditRota={setRotaEmEdicao}
            onDeleteRota={setRotaParaExcluir}
          />
        </TabsContent>
        <TabsContent value="importar" className="space-y-6">
          <BulkRouteImport />
        </TabsContent>
      </Tabs>

      {/* `key` remonta o formulario a cada rota escolhida: os campos nascem do
          estado inicial do dialogo, que sem isso ficaria com a rota anterior. */}
      {rotaEmEdicao && (
        <RotaFormDialog
          key={rotaEmEdicao.id}
          transportadoras={transportadoras}
          rota={rotaEmEdicao}
          open
          onOpenChange={(aberto) => {
            if (!aberto) setRotaEmEdicao(null);
          }}
          isLoading={updateRota.isPending}
          onSubmit={(data) => {
            updateRota.mutate({ ...data, id: rotaEmEdicao.id });
            setRotaEmEdicao(null);
          }}
        />
      )}

      <ConfirmDialog
        open={!!rotaParaExcluir}
        onOpenChange={(aberto) => {
          if (!aberto) setRotaParaExcluir(null);
        }}
        type="danger"
        title="Excluir rota"
        description={
          rotaParaExcluir
            ? `${descreveRota(rotaParaExcluir)}. A exclusão é definitiva: esta tabela não guarda histórico de remoção.`
            : ""
        }
        confirmText="Excluir"
        isLoading={deleteRota.isPending}
        onConfirm={() => {
          if (!rotaParaExcluir) return;
          deleteRota.mutate(rotaParaExcluir.id);
          setRotaParaExcluir(null);
        }}
      />
    </>
  );
}
