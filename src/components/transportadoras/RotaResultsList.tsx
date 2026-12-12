import { useState } from "react";
import {
  Truck,
  MapPin,
  Clock,
  DollarSign,
  Star,
  ChevronDown,
  ChevronUp,
  Phone,
  Mail,
  Pencil,
  Trash2,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";
import { TransportadoraRota } from "@/hooks/logistics/useTransportadoraRotas";
import { formatCurrency } from "@/lib/formatters";
import { buildZappConversaUrl } from "@/lib/zappWeb";

/**
 * Link da conversa com a transportadora no Zapp Web V2, ou `null` quando o
 * whatsapp operacional cadastrado nao e um telefone brasileiro completo.
 */
const zappUrl = (t: TransportadoraRota["transportadora"]) =>
  buildZappConversaUrl(t?.whatsapp_operacional, { ref: t?.id });

interface RotaResultsListProps {
  rotas: TransportadoraRota[];
  isLoading?: boolean;
  onSelectRota?: (rota: TransportadoraRota) => void;
  onEditRota?: (rota: TransportadoraRota) => void;
  onDeleteRota?: (rota: TransportadoraRota) => void;
}

export function RotaResultsList({
  rotas,
  isLoading,
  onSelectRota,
  onEditRota,
  onDeleteRota,
}: RotaResultsListProps) {
  const [expandedId, setExpandedId] = useState<string | null>(null);

  if (isLoading) {
    return (
      <div className="space-y-3">
        {[1, 2, 3].map((i) => (
          <Card key={i} className="animate-pulse">
            <CardContent className="p-4">
              <div className="h-6 bg-muted rounded w-1/3 mb-2" />
              <div className="h-4 bg-muted rounded w-1/2" />
            </CardContent>
          </Card>
        ))}
      </div>
    );
  }

  if (rotas.length === 0) {
    return (
      <Card>
        <CardContent className="p-8 text-center">
          <Truck className="h-12 w-12 mx-auto text-muted-foreground mb-3" />
          <h3 className="text-lg font-medium mb-1">Nenhuma rota encontrada</h3>
          <p className="text-sm text-muted-foreground">
            Tente ajustar os filtros de busca ou cadastre novas rotas para as
            transportadoras.
          </p>
        </CardContent>
      </Card>
    );
  }

  // Group routes by transportadora
  const groupedByTransportadora = rotas.reduce(
    (acc, rota) => {
      const key = rota.transportadora_id;
      if (!acc[key]) {
        acc[key] = {
          transportadora: rota.transportadora,
          rotas: [],
        };
      }
      acc[key].rotas.push(rota);
      return acc;
    },
    {} as Record<
      string,
      {
        transportadora: TransportadoraRota["transportadora"];
        rotas: TransportadoraRota[];
      }
    >,
  );

  const sortedGroups = Object.values(groupedByTransportadora).sort(
    (a, b) =>
      (b.transportadora?.score_performance || 0) -
      (a.transportadora?.score_performance || 0),
  );

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <p className="text-sm text-muted-foreground">
          {rotas.length} rota(s) encontrada(s) em {sortedGroups.length}{" "}
          transportadora(s)
        </p>
      </div>

      {sortedGroups.map((group, index) => {
        const isExpanded = expandedId === group.transportadora?.id;
        const score = group.transportadora?.score_performance || 0;
        const bestRota = group.rotas[0];

        return (
          <Card
            key={group.transportadora?.id}
            className={`transition-all ${index === 0 ? "border-primary/50 bg-primary/5" : ""}`}
          >
            <Collapsible
              open={isExpanded}
              onOpenChange={() =>
                setExpandedId(
                  isExpanded ? null : group.transportadora?.id || null,
                )
              }
            >
              <CardHeader className="pb-2">
                <div className="flex items-start justify-between">
                  <div className="flex items-center gap-3">
                    {index === 0 && (
                      <Badge className="bg-warning text-warning-foreground">
                        <Star className="h-3 w-3 mr-1" />
                        Melhor opção
                      </Badge>
                    )}
                    <div>
                      <CardTitle className="text-lg flex items-center gap-2">
                        <Truck className="h-5 w-5" />
                        {group.transportadora?.nome_fantasia ||
                          "Transportadora"}
                      </CardTitle>
                      <p className="text-sm text-muted-foreground">
                        {group.transportadora?.razao_social}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-3">
                    {/* Performance Score */}
                    <div className="text-right">
                      <div className="flex items-center gap-1">
                        <Star
                          className={`h-4 w-4 ${((): string => {
                            if (score >= 80) {
                              return "text-warning";
                            }
                            if (score >= 50) {
                              return "text-info";
                            }
                            return "text-muted-foreground";
                          })()}`}
                        />
                        <span className="font-bold">{score}</span>
                        <span className="text-xs text-muted-foreground">
                          pts
                        </span>
                      </div>
                      <p className="text-xs text-muted-foreground">
                        Performance
                      </p>
                    </div>

                    {/* Expand button */}
                    <CollapsibleTrigger asChild>
                      <Button
                        variant="ghost"
                        size="sm"
                        aria-label={
                          isExpanded
                            ? "Recolher rotas"
                            : "Ver rotas desta transportadora"
                        }
                      >
                        {isExpanded ? (
                          <ChevronUp className="h-4 w-4" />
                        ) : (
                          <ChevronDown className="h-4 w-4" />
                        )}
                      </Button>
                    </CollapsibleTrigger>
                  </div>
                </div>

                {/* Quick info */}
                <div className="flex flex-wrap items-center gap-4 mt-3 text-sm">
                  <div className="flex items-center gap-1">
                    <MapPin className="h-4 w-4 text-muted-foreground" />
                    <span>
                      {bestRota.origem_cidade || bestRota.origem_estado} →{" "}
                      {bestRota.destino_cidade || bestRota.destino_estado}
                    </span>
                  </div>
                  <div className="flex items-center gap-1">
                    <Clock className="h-4 w-4 text-muted-foreground" />
                    <span>{bestRota.prazo_dias} dias</span>
                  </div>
                  <div className="flex items-center gap-1">
                    <DollarSign className="h-4 w-4 text-muted-foreground" />
                    <span>
                      {formatCurrency(bestRota.taxa_fixa)} +{" "}
                      {formatCurrency(bestRota.preco_por_kg)}/kg
                    </span>
                  </div>
                  <Badge
                    variant={
                      group.transportadora?.homologada ? "default" : "secondary"
                    }
                  >
                    {group.transportadora?.homologada
                      ? "Homologada"
                      : "Não homologada"}
                  </Badge>
                </div>
              </CardHeader>

              <CollapsibleContent>
                <CardContent className="pt-0">
                  {/* All routes for this carrier */}
                  {(group.rotas.length > 1 ||
                    !!onEditRota ||
                    !!onDeleteRota) && (
                    <div className="mt-4">
                      <h4 className="text-sm font-medium mb-2">
                        Todas as rotas ({group.rotas.length})
                      </h4>
                      <div className="space-y-2">
                        {group.rotas.map((rota) => (
                          <div
                            key={rota.id}
                            className="flex items-center justify-between p-3 bg-muted/50 rounded-lg"
                          >
                            <div className="flex items-center gap-4">
                              <div className="text-sm">
                                <span className="font-medium">
                                  {rota.origem_cidade || rota.origem_estado}
                                </span>
                                <span className="mx-2">→</span>
                                <span className="font-medium">
                                  {rota.destino_cidade || rota.destino_estado}
                                </span>
                              </div>
                              {rota.origem_cep_inicio &&
                                rota.destino_cep_inicio && (
                                  <span className="text-xs text-muted-foreground">
                                    CEP: {rota.origem_cep_inicio}-
                                    {rota.origem_cep_fim} →{" "}
                                    {rota.destino_cep_inicio}-
                                    {rota.destino_cep_fim}
                                  </span>
                                )}
                            </div>
                            <div className="flex items-center gap-4 text-sm">
                              <span>{rota.prazo_dias}d</span>
                              <span>
                                {formatCurrency(rota.taxa_fixa)} +{" "}
                                {formatCurrency(rota.preco_por_kg)}/kg
                              </span>
                              {onSelectRota && (
                                <Button
                                  size="sm"
                                  variant="outline"
                                  onClick={() => onSelectRota(rota)}
                                >
                                  Selecionar
                                </Button>
                              )}
                              {onEditRota && (
                                <Button
                                  size="sm"
                                  variant="outline"
                                  className="gap-1"
                                  onClick={() => onEditRota(rota)}
                                >
                                  <Pencil className="h-3.5 w-3.5" />
                                  Editar
                                </Button>
                              )}
                              {onDeleteRota && (
                                <Button
                                  size="sm"
                                  variant="ghost"
                                  aria-label="Excluir rota"
                                  onClick={() => onDeleteRota(rota)}
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </Button>
                              )}
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Contact info from transportadora data */}
                  <div className="mt-4 pt-4 border-t flex items-center gap-4">
                    {group.transportadora?.contato_comercial && (
                      <span className="text-sm text-muted-foreground flex items-center gap-2">
                        <Phone className="h-4 w-4" />
                        {group.transportadora.contato_comercial}
                      </span>
                    )}
                    {/* A conversa sai pelo numero da empresa (Zapp Web V2), nao
                        pelo WhatsApp pessoal de quem clicou: `null` quando o
                        whatsapp cadastrado esta incompleto, e ai o botao nem aparece. */}
                    {zappUrl(group.transportadora) && (
                      <Button
                        variant="outline"
                        size="sm"
                        className="gap-2"
                        onClick={() =>
                          window.open(
                            zappUrl(group.transportadora) as string,
                            "_blank",
                            "noopener,noreferrer",
                          )
                        }
                      >
                        <Phone className="h-4 w-4" />
                        WhatsApp
                      </Button>
                    )}
                    {group.transportadora?.email_comercial ? (
                      <Button
                        variant="outline"
                        size="sm"
                        className="gap-2"
                        onClick={() => {
                          window.location.href = `mailto:${group.transportadora?.email_comercial}`;
                        }}
                      >
                        <Mail className="h-4 w-4" />
                        {group.transportadora.email_comercial}
                      </Button>
                    ) : (
                      <span className="text-xs text-muted-foreground">
                        Contato comercial indisponível
                      </span>
                    )}
                    {onSelectRota && (
                      <Button
                        size="sm"
                        className="ml-auto"
                        onClick={() => onSelectRota(bestRota)}
                      >
                        Selecionar esta transportadora
                      </Button>
                    )}
                  </div>
                </CardContent>
              </CollapsibleContent>
            </Collapsible>
          </Card>
        );
      })}
    </div>
  );
}
