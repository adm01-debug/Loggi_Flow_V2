// Texto de falha da criptografia (etapa 068), fora do componente para o Fast Refresh.
/**
 * Traduz o `code` do catálogo (etapa 068) para o que o admin precisa fazer.
 * O texto técnico da edge não ajuda quem está na tela.
 */
export function mensagemDaFalha(erro: unknown): string {
  const corpo = erro as {
    context?: { code?: string; fields?: { path: string; message: string }[] };
  };
  const code = corpo?.context?.code;
  const campo = corpo?.context?.fields?.[0]?.path;
  switch (code) {
    case "VALIDATION_FAILED":
      if (campo === "value") {
        return "Valor inválido: use um texto de até 8.192 caracteres (ou um cifrado gerado aqui).";
      }
      if (campo === "action") return "Operação desconhecida.";
      return "Valor inválido para esta operação.";
    case "UNAUTHORIZED":
      return "Sessão expirada. Entre novamente para usar a criptografia.";
    case "RATE_LIMITED":
      return "Muitas tentativas. Aguarde um minuto e tente de novo.";
    default:
      return "Não foi possível concluir a operação. Tente novamente.";
  }
}
/**
 * `secure-store` (AES-GCM, FIELD_ENCRYPTION_KEY) existe desde a etapa P11
 * para cifrar/decifrar PII sob demanda e nenhuma tela o chamava — a
 * capacidade ficava restrita a testes e documentação de API.
 */
