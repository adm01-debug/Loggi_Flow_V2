/**
 * Baixa manual de entrega: quem recebeu a mercadoria.
 *
 * `public.entregas.recebedor` (text) só era preenchido pelos webhooks de transportadora
 * (rodonaves-webhook e carrier-webhook-receiver). Na baixa manual — menu de Envios e
 * arrasto no Kanban — o campo ficava vazio e o WhatsApp/rastreamento público saía sem
 * o nome de quem recebeu.
 */
export const RECEBEDOR_MAX = 120;

export type ResultadoRecebedor =
  { ok: true; valor: string } | { ok: false; erro: string };

/** Aplica trim e confere obrigatoriedade e tamanho máximo. */
export function validarRecebedor(nome: string): ResultadoRecebedor {
  const valor = nome.trim();
  if (!valor) return { ok: false, erro: "Informe o nome de quem recebeu." };
  if (valor.length > RECEBEDOR_MAX) {
    return {
      ok: false,
      erro: `O nome deve ter no máximo ${RECEBEDOR_MAX} caracteres.`,
    };
  }
  return { ok: true, valor };
}

/**
 * Campos gravados junto com `status = 'entregue'`. Lança se o nome for inválido,
 * para que a baixa nunca grave `entregue` sem recebedor, mesmo fora do diálogo.
 */
export function camposBaixaEntrega(recebedor: string | undefined): {
  data_entrega_efetiva: string;
  recebedor: string;
} {
  const r = validarRecebedor(recebedor ?? "");
  if (!r.ok) throw new Error(r.erro);
  return {
    data_entrega_efetiva: new Date().toISOString(),
    recebedor: r.valor,
  };
}
