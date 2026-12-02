/**
 * Correlação de requisição (`x-request-id`).
 *
 * Sem um id que atravesse navegador → edge function → linha de log, não há como
 * ligar a reclamação de um usuário (ou um erro de tela) à execução que falhou: o
 * diagnóstico de incidente vira caça no escuro. O id entra pelo header
 * `x-request-id`; quando não vem, é gerado aqui.
 */

export const REQUEST_ID_HEADER = "x-request-id";

/**
 * Formato aceito para um id vindo de fora. Restringir é proteção, não capricho:
 * o valor vai para dentro da linha de log, e um texto livre do cliente poderia
 * injetar quebra de linha ou JSON falso no log.
 */
const FORMATO_ACEITO = /^[A-Za-z0-9._:-]{8,64}$/;

/** Um id por `Request`, para o logger e o header de resposta usarem o mesmo valor. */
const porRequest = new WeakMap<Request, string>();

type Armazem = {
  getStore(): string | undefined;
  enterWith(valor: string): void;
  run<T>(valor: string, fn: () => T): T;
};

/**
 * `AsyncLocalStorage` vem da compatibilidade Node do runtime. Se faltar, o
 * logger apenas não recebe o id ambiente — nunca o id de outra requisição, que
 * correlacionaria errado (pior que não correlacionar).
 */
let armazem: Armazem | null = null;
try {
  const { AsyncLocalStorage } = await import("node:async_hooks");
  armazem = new AsyncLocalStorage<string>() as unknown as Armazem;
} catch {
  armazem = null;
}

export function gerarRequestId(): string {
  return crypto.randomUUID();
}

/**
 * Id desta requisição: o recebido no header, se válido; senão um novo.
 * Estável para o mesmo objeto `Request`, chamado quantas vezes for.
 */
export function requestIdDe(req: Request): string {
  const emCache = porRequest.get(req);
  if (emCache) return emCache;

  const recebido = (req.headers.get(REQUEST_ID_HEADER) ?? "").trim();
  const id = FORMATO_ACEITO.test(recebido) ? recebido : gerarRequestId();
  porRequest.set(req, id);
  return id;
}

/**
 * `enterWith` é opcional na compatibilidade Node: há runtime que expõe a classe
 * e lança nesse método. Como `registrarRequestId` é chamado por
 * `getCorsHeaders`, por onde TODA edge function passa, deixar a exceção subir
 * derrubaria as 44 funções por causa de um recurso de diagnóstico. Na primeira
 * falha o caminho ambiente é desligado de vez — o logger volta a sair sem o id,
 * como antes, e `comRequestId` (que usa `run`) continua valendo.
 */
let enterWithUsavel = true;

/**
 * Marca o id da requisição em curso para o logger anexá-lo sozinho, sem que
 * nenhuma função precise passar parâmetro novo. Use quando não há como envolver
 * o handler num callback (é o caso de `getCorsHeaders`).
 *
 * Nunca lança: devolve o id mesmo quando o runtime não sustenta o ambiente.
 */
export function registrarRequestId(req: Request): string {
  const id = requestIdDe(req);
  if (armazem && enterWithUsavel) {
    try {
      armazem.enterWith(id);
    } catch {
      enterWithUsavel = false;
    }
  }
  return id;
}

/** Só para teste: volta ao estado inicial do caminho ambiente. */
export function _reativarAmbienteParaTeste(): void {
  enterWithUsavel = true;
}

/** Executa `fn` com o id desta requisição ativo e o devolve. */
export function comRequestId<T>(req: Request, fn: (requestId: string) => T): T {
  const id = requestIdDe(req);
  return armazem ? armazem.run(id, () => fn(id)) : fn(id);
}

/** Id da requisição em curso, quando houver. */
export function requestIdAtual(): string | undefined {
  return armazem?.getStore();
}
