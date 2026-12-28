import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type { useMEAgenciaPostagem } from "@/hooks/logistics/useMEAgenciaPostagem";
import { MEFormField } from "./MEFormField";

export const SEM_AGENCIA = "sem-agencia";

interface MEAgenciaPostagemProps {
  agencia: ReturnType<typeof useMEAgenciaPostagem>;
  /** Id escolhido (ou o padrão), ou `SEM_AGENCIA`. */
  valor: string;
  onChange: (valor: string) => void;
  ufOrigem: string;
}

export function MEAgenciaPostagem({
  agencia,
  valor,
  onChange,
  ufOrigem,
}: MEAgenciaPostagemProps) {
  const { agencias, padrao, salvarPadrao, podeSalvarPadrao } = agencia;
  const opcoes = (agencias.data ?? []).map((a) => ({
    id: Number(a.id),
    name: a.name,
  }));
  // o padrão continua escolhível mesmo quando a lista da cidade não o traz
  if (padrao.data && !opcoes.some((o) => o.id === padrao.data?.id)) {
    opcoes.unshift(padrao.data);
  }
  const escolhida = opcoes.find((o) => String(o.id) === valor);

  return (
    <div className="space-y-1">
      <MEFormField label="Agência de postagem">
        <Select value={valor} onValueChange={onChange}>
          {/* o htmlFor do MEFormField não chega ao gatilho do Select */}
          <SelectTrigger aria-label="Agência de postagem">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={SEM_AGENCIA}>Sem agência</SelectItem>
            {opcoes.map((o) => (
              <SelectItem key={o.id} value={String(o.id)}>
                {o.name}
                {o.id === padrao.data?.id ? " (padrão)" : ""}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </MEFormField>

      {ufOrigem.trim().length !== 2 && (
        <p className="text-xs text-muted-foreground">
          Informe a UF do remetente para listar as agências.
        </p>
      )}
      {(agencias.isFetching || padrao.isLoading) && (
        <p className="text-xs text-muted-foreground">Carregando agências…</p>
      )}
      {agencias.isSuccess && agencias.data.length === 0 && (
        <p className="text-xs text-muted-foreground">
          Nenhuma agência listada para esta transportadora na cidade do
          remetente.
        </p>
      )}
      {(agencias.isError || padrao.isError) && (
        <p className="text-xs text-destructive">
          {padrao.isError
            ? "Não foi possível ler a agência padrão. Tente de novo ou escolha uma agência."
            : "Não foi possível listar as agências."}{" "}
          <Button
            variant="link"
            size="sm"
            className="h-auto p-0 text-xs"
            onClick={() => {
              if (padrao.isError) padrao.refetch();
              if (agencias.isError) agencias.refetch();
            }}
          >
            Tentar novamente
          </Button>
        </p>
      )}
      {podeSalvarPadrao && escolhida && escolhida.id !== padrao.data?.id && (
        <Button
          variant="outline"
          size="sm"
          disabled={salvarPadrao.isPending}
          onClick={() => salvarPadrao.mutate(escolhida)}
        >
          Definir como agência padrão
        </Button>
      )}
    </div>
  );
}
