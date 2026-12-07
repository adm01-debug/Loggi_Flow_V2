import { useCallback } from "react";
import type { DateRange } from "react-day-picker";
import { useUrlState } from "./useUrlState";

export interface PeriodoNaUrlOptions {
  /** Nome do parametro da data inicial. Padrao: `de`. */
  chaveDe?: string;
  /** Nome do parametro da data final. Padrao: `ate`. */
  chaveAte?: string;
}

const FORMATO = /^\d{4}-\d{2}-\d{2}$/;

/**
 * Etapa 176 do plano de UX: o periodo dos paineis mora no endereco (`?de=&ate=`).
 *
 * Grava `AAAA-MM-DD` (o formato do link, sem fuso): o periodo escolhido viaja
 * em relatorio compartilhado e o Voltar desfaz a troca. Periodo igual ao padrao
 * sai do endereco; `de` sozinho vale como um dia; data invalida cai no padrao em
 * vez de deixar o painel vazio.
 */
export function usePeriodoNaUrl(
  padrao: DateRange,
  opcoes: PeriodoNaUrlOptions = {},
): readonly [DateRange, (periodo: DateRange | undefined) => void] {
  const chaveDe = opcoes.chaveDe ?? "de";
  const chaveAte = opcoes.chaveAte ?? "ate";

  const [de, , gravar] = useUrlState(chaveDe, "");
  const [ate] = useUrlState(chaveAte, "");

  const inicio = lerData(de);
  const fim = lerData(ate);

  const periodo: DateRange =
    inicio === null && fim === null
      ? padrao
      : { from: inicio ?? padrao.from, to: fim ?? inicio ?? padrao.to };

  const definir = useCallback(
    (proximo: DateRange | undefined) => {
      if (!proximo?.from) {
        gravar({ [chaveDe]: "", [chaveAte]: "" });
        return;
      }
      const from = proximo.from;
      const to = proximo.to ?? proximo.from;
      gravar({
        [chaveDe]: mesmoDia(from, padrao.from) && mesmoDia(to, padrao.to)
          ? ""
          : formatar(from),
        [chaveAte]: mesmoDia(from, padrao.from) && mesmoDia(to, padrao.to)
          ? ""
          : formatar(to),
      });
    },
    [chaveDe, chaveAte, gravar, padrao],
  );

  return [periodo, definir] as const;
}

function formatar(data: Date): string {
  const ano = data.getFullYear();
  const mes = String(data.getMonth() + 1).padStart(2, "0");
  const dia = String(data.getDate()).padStart(2, "0");
  return `${ano}-${mes}-${dia}`;
}

/** `null` quando o texto nao e uma data valida do formato `AAAA-MM-DD`. */
function lerData(texto: string): Date | null {
  if (!FORMATO.test(texto)) return null;
  const [ano, mes, dia] = texto.split("-").map(Number);
  const data = new Date(ano, mes - 1, dia);
  if (
    data.getFullYear() !== ano ||
    data.getMonth() !== mes - 1 ||
    data.getDate() !== dia
  ) {
    return null;
  }
  return data;
}

function mesmoDia(a: Date | undefined, b: Date | undefined): boolean {
  if (!a || !b) return false;
  return formatar(a) === formatar(b);
}

export default usePeriodoNaUrl;
