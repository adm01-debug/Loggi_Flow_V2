import { useQuery, type UseQueryResult } from "@tanstack/react-query";
import { Loader2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

type Linha = {
  user_id: string;
  nome: string;
  email: string;
  admin: boolean;
  tem_2fa: boolean;
};

function Lista({ data, isLoading, isError, refetch }: UseQueryResult<Linha[]>) {
  if (isLoading) {
    return (
      <Loader2
        className="h-5 w-5 animate-spin"
        aria-label="Carregando usuários"
      />
    );
  }
  if (isError) {
    return (
      <div className="flex items-center gap-3">
        <p className="text-sm text-destructive">
          Não foi possível listar os usuários.
        </p>
        <Button variant="outline" size="sm" onClick={() => void refetch()}>
          Tentar de novo
        </Button>
      </div>
    );
  }
  if (!data?.length) {
    return (
      <p className="text-sm text-muted-foreground">
        Nenhum usuário encontrado.
      </p>
    );
  }
  const semProtecao = data.filter((u) => u.admin && !u.tem_2fa).length;
  return (
    <>
      {semProtecao > 0 && (
        <p className="text-sm text-destructive">
          Administradores sem 2FA: {semProtecao}
        </p>
      )}
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Usuário</TableHead>
            <TableHead>Papel</TableHead>
            <TableHead>2FA</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {data.map((u) => (
            <TableRow key={u.user_id}>
              <TableCell>
                <div>{u.nome || u.email}</div>
                {u.nome && (
                  <div className="text-xs text-muted-foreground">{u.email}</div>
                )}
              </TableCell>
              <TableCell>{u.admin ? "Admin" : "Usuário"}</TableCell>
              <TableCell>
                <Badge variant={u.tem_2fa ? "default" : "outline"}>
                  {u.tem_2fa ? "Ativo" : "Não ativou"}
                </Badge>
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </>
  );
}

export function CoberturaSegundoFator() {
  const consulta = useQuery({
    queryKey: ["cobertura-segundo-fator"],
    queryFn: async (): Promise<Linha[]> => {
      const { data, error } = await supabase.rpc("admin_listar_segundo_fator");
      if (error) throw error;
      return data ?? [];
    },
  });

  return (
    <Card>
      <CardHeader>
        <CardTitle>Quem usa 2FA</CardTitle>
        <CardDescription>
          Para quem ativou, o servidor só libera dados depois do código do
          autenticador. Quem não ativou entra apenas com a senha.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <Lista {...consulta} />
      </CardContent>
    </Card>
  );
}
