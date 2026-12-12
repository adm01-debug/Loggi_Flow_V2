// Reexport do destinatario na RTE (fonte: edge _shared).
export {
  documentoSoDigitos,
  registrosDeCliente,
  idDoClienteRte,
  clienteRteExato,
  mensagemSemDestinatario,
} from '../../../supabase/functions/_shared/destinatarioRte.ts';
export type { ClienteRte } from '../../../supabase/functions/_shared/destinatarioRte.ts';
