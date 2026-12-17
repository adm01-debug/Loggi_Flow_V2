import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/auth/useAuth";
import { QUERY_STALE_TIME } from "@/lib/queryConfig";

/**
 * Histórico de upload de comprovante de entrega (`delivery_receipt_audit`).
 *
 * Quem grava: `src/components/shipping/DeliveryReceiptUpload.tsx` — uma linha por
 * tentativa (`upload_status` = success | failed, `ocr_status` = pending | processed |
 * failed | not_implemented). Não vai para `audit_logs`: a tabela é própria, e até aqui nenhuma tela a lia.
 *
 * Leitura: policy `Admins view delivery receipt audit` (SELECT, `has_role(admin)`).
 * Nenhum DDL foi preciso. Quem não é admin recebe lista vazia do RLS, por isso o hook
 * só roda para admin.
 */

export type FiltroComprovante = "todos" | "falhas";

export interface RegistroComprovante {
  id: string;
  criadoEm: string;
  entregaId: string;
  numeroEntrega: string | null;
  arquivo: string;
  tamanhoBytes: number | null;
  tipoArquivo: string | null;
  statusUpload: string;
  statusOcr: string | null;
  /** `true` só quando `upload_status` é `failed` (regra única: marcação e filtro). */
  falhou: boolean;
  /** `true` quando `erro` deve ser destacado: upload falhou ou `ocr_status` é `failed`. */
  destacarErro: boolean;
  erro: string | null;
  usuario: string | null;
}

export interface LinhaComprovante {
  id: string;
  created_at: string;
  delivery_id: string;
  file_name: string;
  file_size: number | null;
  file_type: string | null;
  upload_status: string;
  ocr_status: string | null;
  error_message: string | null;
  user_id: string | null;
  entregas: { numero_entrega: string | null } | null;
}

const LIMITE = 200;

const rotuloStatusUpload: Record<string, string> = {
  success: "Enviado",
  failed: "Falhou",
};

const rotuloStatusOcr: Record<string, string> = {
  pending: "OCR pendente",
  processed: "OCR concluído",
  failed: "OCR falhou",
  // A edge `ocr-receipt-processor` grava este status (e uma `error_message`
  // informativa) em todo upload bem-sucedido: não é erro.
  not_implemented: "OCR não executado",
};

export function rotuloUpload(status: string): string {
  return rotuloStatusUpload[status] ?? status;
}

export function rotuloOcr(status: string | null): string {
  if (!status) return "—";
  return rotuloStatusOcr[status] ?? status;
}

export function mapearRegistro(
  linha: LinhaComprovante,
  nomes: Map<string, string>,
): RegistroComprovante {
  const falhou = linha.upload_status === "failed";
  return {
    id: linha.id,
    criadoEm: linha.created_at,
    entregaId: linha.delivery_id,
    numeroEntrega: linha.entregas?.numero_entrega ?? null,
    arquivo: linha.file_name,
    tamanhoBytes: linha.file_size,
    tipoArquivo: linha.file_type,
    statusUpload: linha.upload_status,
    statusOcr: linha.ocr_status,
    falhou,
    destacarErro: falhou || linha.ocr_status === "failed",
    erro: linha.error_message,
    usuario: linha.user_id ? (nomes.get(linha.user_id) ?? null) : null,
  };
}

async function buscarNomes(ids: string[]): Promise<Map<string, string>> {
  const nomes = new Map<string, string>();
  if (ids.length === 0) return nomes;
  // Nome é só apoio: se a leitura de perfis falhar, a linha segue sem o nome.
  const { data } = await supabase
    .from("profiles")
    .select("id, full_name, email")
    .in("id", ids)
    .limit(ids.length);
  for (const p of data ?? []) {
    const nome = p.full_name || p.email;
    if (nome) nomes.set(p.id, nome);
  }
  return nomes;
}

/**
 * @param filtro "falhas" traz só uploads que falharam.
 * @param entregaId quando informado, restringe a uma entrega (histórico da ficha).
 */
export function useReceiptAudit(
  filtro: FiltroComprovante = "todos",
  entregaId?: string,
) {
  const { isAdmin } = useAuth();
  return useQuery({
    queryKey: ["receipt-audit", filtro, entregaId ?? null],
    queryFn: async (): Promise<RegistroComprovante[]> => {
      let query = supabase
        .from("delivery_receipt_audit")
        .select(
          "id, created_at, delivery_id, file_name, file_size, file_type, upload_status, ocr_status, error_message, user_id, entregas(numero_entrega)",
        )
        .order("created_at", { ascending: false })
        .limit(LIMITE);

      if (filtro === "falhas") query = query.eq("upload_status", "failed");
      if (entregaId) query = query.eq("delivery_id", entregaId);

      const { data, error } = await query;
      if (error) throw error;

      const linhas = (data ?? []) as unknown as LinhaComprovante[];
      const ids = [
        ...new Set(
          linhas.map((l) => l.user_id).filter((i): i is string => !!i),
        ),
      ];
      const nomes = await buscarNomes(ids);
      return linhas.map((l) => mapearRegistro(l, nomes));
    },
    staleTime: QUERY_STALE_TIME.LOGS,
    enabled: isAdmin,
  });
}
