import type { RefObject } from "react";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { ESTADOS_BRASIL } from "./estadosBrasil";

interface CampoEstadoProps {
  valor: string;
  onEscolher: (uf: string) => void;
  triggerRef: RefObject<HTMLButtonElement>;
  /** Mensagem da etapa 088: erro no proprio campo, nunca so no toast. */
  erro?: string;
  erroId: string;
}

export function CampoEstado({
  valor,
  onEscolher,
  triggerRef,
  erro,
  erroId,
}: CampoEstadoProps) {
  return (
    <>
      <Label htmlFor="campo-estado-estado">Estado</Label>
      <Select value={valor} onValueChange={onEscolher}>
        <SelectTrigger id="campo-estado-estado"
          ref={triggerRef}
          aria-invalid={Boolean(erro)}
          aria-describedby={erro ? erroId : undefined}
          className={erro ? "border-destructive" : undefined}
        >
          <SelectValue placeholder="UF" />
        </SelectTrigger>
        <SelectContent>
          {ESTADOS_BRASIL.map((uf) => (
            <SelectItem key={uf} value={uf}>
              {uf}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      {erro && (
        <p id={erroId} role="alert" className="text-xs text-destructive mt-1">
          {erro}
        </p>
      )}
    </>
  );
}
