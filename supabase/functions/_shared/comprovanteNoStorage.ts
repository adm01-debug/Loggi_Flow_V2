/**
 * Etapa 065: guarda o comprovante da Rodonaves que o `deliveryreceipt` devolve
 * em base64. Toda a IO vem injetada (upload, URL assinada, auditoria, update
 * da entrega) para o fluxo ser testavel sem Storage nem rede.
 */

import {
  type RespostaComprovante,
  caminhoDoComprovante,
  comprovanteBloqueado,
  decodificarComprovante,
  nomeInformado,
} from "./comprovanteRodonaves.ts";

export interface DepsComprovante {
  buscarComprovante: () => Promise<RespostaComprovante | null>;
  upload: (
    caminho: string,
    bytes: Uint8Array,
    contentType: string,
  ) => Promise<{ error: unknown }>;
  urlAssinada: (caminho: string) => Promise<string | null>;
  registrarAuditoria: (linha: {
    delivery_id: string;
    file_name: string;
    file_size: number;
    file_type: string;
    storage_path: string;
    upload_status: string;
    error_message: string | null;
    origem: string;
  }) => Promise<{ error: unknown }>;
  atualizarEntrega: (url: string) => Promise<{ error: unknown }>;
  agora?: () => number;
}

export type ResultadoComprovante =
  | { estado: "salvo"; caminho: string; url: string }
  | { estado: "sem_conteudo" }
  | { estado: "bloqueado" }
  | { estado: "falhou"; motivo: string };

export async function guardarComprovanteDaEntrega(
  entregaId: string,
  deps: DepsComprovante,
): Promise<ResultadoComprovante> {
  let resposta: RespostaComprovante | null;
  try {
    resposta = await deps.buscarComprovante();
  } catch (erro) {
    return { estado: "falhou", motivo: motivoDe(erro, "falha ao consultar") };
  }

  if (comprovanteBloqueado(resposta)) return { estado: "bloqueado" };

  const decodificado = decodificarComprovante(resposta);
  if (!decodificado) return { estado: "sem_conteudo" };

  const agora = deps.agora ? deps.agora() : Date.now();
  const caminho = caminhoDoComprovante(entregaId, decodificado.extensao, agora);
  const nome = nomeInformado(resposta) ?? `comprovante.${decodificado.extensao}`;

  const { error: uploadError } = await deps.upload(
    caminho,
    decodificado.bytes,
    decodificado.contentType,
  );
  if (uploadError) {
    await deps.registrarAuditoria({
      delivery_id: entregaId,
      file_name: nome,
      file_size: decodificado.bytes.length,
      file_type: decodificado.contentType,
      storage_path: caminho,
      upload_status: "failed",
      error_message: motivoDe(uploadError, "upload falhou"),
      origem: "rodonaves-webhook",
    });
    return { estado: "falhou", motivo: motivoDe(uploadError, "upload falhou") };
  }

  const url = await deps.urlAssinada(caminho);
  if (!url) {
    return { estado: "falhou", motivo: "url assinada indisponivel" };
  }

  const { error: updateError } = await deps.atualizarEntrega(url);
  if (updateError) {
    return {
      estado: "falhou",
      motivo: motivoDe(updateError, "falha ao gravar a URL"),
    };
  }

  // Auditoria e best-effort: o comprovante ja esta salvo e linkado na entrega.
  await deps.registrarAuditoria({
    delivery_id: entregaId,
    file_name: nome,
    file_size: decodificado.bytes.length,
    file_type: decodificado.contentType,
    storage_path: caminho,
    upload_status: "success",
    error_message: null,
    origem: "rodonaves-webhook",
  });

  return { estado: "salvo", caminho, url };
}

function motivoDe(erro: unknown, padrao: string): string {
  if (erro instanceof Error) return erro.message;
  if (typeof erro === "string") return erro;
  const objeto = erro as { message?: unknown } | null;
  if (objeto && typeof objeto.message === "string") return objeto.message;
  return padrao;
}
