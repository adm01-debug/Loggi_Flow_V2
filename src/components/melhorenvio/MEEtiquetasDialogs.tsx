import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { ConfirmDialog } from "@/components/common/ConfirmDialog";
import { MEDetailDialog } from "./MEDetailDialog";

type Registro = Record<string, unknown> | null;

interface Props {
  previewUrl: string | null;
  aoFecharPreview: () => void;
  cancelarAberto: boolean;
  aoMudarCancelar: (aberto: boolean) => void;
  quantidadeSelecionada: number;
  aoConfirmarCancelamento: () => void;
  detalhe: Registro;
  aoFecharDetalhe: () => void;
  verificacao: Registro;
  aoFecharVerificacao: () => void;
}

/** Modais da aba de etiquetas (extraidos por max-lines). */
export function MEEtiquetasDialogs({
  previewUrl,
  aoFecharPreview,
  cancelarAberto,
  aoMudarCancelar,
  quantidadeSelecionada,
  aoConfirmarCancelamento,
  detalhe,
  aoFecharDetalhe,
  verificacao,
  aoFecharVerificacao,
}: Props) {
  return (
    <>
      <ConfirmDialog
        open={cancelarAberto}
        onOpenChange={aoMudarCancelar}
        title="Cancelar etiquetas"
        description={`Tem certeza que deseja cancelar ${quantidadeSelecionada} etiqueta(s)? Esta ação não pode ser desfeita.`}
        confirmText="Cancelar Etiquetas"
        type="danger"
        onConfirm={aoConfirmarCancelamento}
      />

      {previewUrl && (
        <Dialog open onOpenChange={aoFecharPreview}>
          <DialogContent className="max-w-4xl max-h-[80vh]">
            <DialogHeader>
              <DialogTitle>Pré-visualização da Etiqueta</DialogTitle>
            </DialogHeader>
            <iframe
              src={previewUrl}
              className="w-full h-[60vh] border rounded"
              title="Pré-visualização"
            />
          </DialogContent>
        </Dialog>
      )}

      <MEDetailDialog
        open={!!detalhe}
        onOpenChange={aoFecharDetalhe}
        title="Detalhes da Etiqueta"
        data={detalhe}
      />

      {verificacao && (
        <MEDetailDialog
          open
          onOpenChange={aoFecharVerificacao}
          title="Verificação de Cancelamento"
          data={verificacao}
        />
      )}
    </>
  );
}
