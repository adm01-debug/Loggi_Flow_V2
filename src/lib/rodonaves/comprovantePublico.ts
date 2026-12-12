// Reexport da regra de validade do link assinado (fonte: edge _shared).
export {
  DIAS_VALIDADE_LINK,
  validadeDoLinkAssinado,
  linkDoComprovanteVencido,
  mensagemDeValidadeDoLink,
} from "../../../supabase/functions/_shared/linkComprovante.ts";
