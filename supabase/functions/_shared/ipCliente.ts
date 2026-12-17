/**
 * IP do cliente para decisoes de seguranca (geobloqueio, blacklist/whitelist,
 * `login_attempts`).
 *
 * Por que nao o que o navegador manda: ate 14/12 o front pegava o IP em
 * `api.ipify.org` e repassava no corpo de `validate-login`. Chamando a function
 * direto, qualquer um informa o IP que quiser: passa por cima do geobloqueio e
 * da lista negra, ou entra na lista branca, sem estar naquele IP. O IP de quem
 * fez o request so existe no header que a plataforma preenche, e e o que passa
 * a valer aqui.
 *
 * Ordem de leitura:
 * 1. `x-real-ip` — quando a plataforma escreve, e um valor unico e nao
 *    controlado pelo cliente; por isso vem primeiro.
 * 2. primeiro item de `x-forwarded-for` — mesmo criterio ja usado em
 *    `_shared/rateLimiter.ts` e `log-security-event`. Ler o ultimo item foi
 *    descartado la por nao estar medido: se a plataforma acrescentar um hop
 *    interno no fim, todos os clientes cairiam no mesmo IP e o geobloqueio
 *    passaria a tratar o mundo inteiro como um pais so.
 * 3. `cf-connecting-ip`, quando o proxy for Cloudflare.
 * Sem header reconhecivel devolve `null` — nunca o texto `"unknown"`, que ja
 * foi gravado em `login_attempts` como se fosse endereco.
 */

const IPV4 =
  /^(25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)(\.(25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)){3}$/;

export function ipValido(bruto: string | null | undefined): string | null {
  if (!bruto) return null;
  const ip = bruto.trim().replace(/^\[|\]$/g, "");
  if (!ip) return null;
  if (IPV4.test(ip)) return ip;
  // IPv6: apenas forma hexadecimal com dois-pontos (inclui IPv4 mapeado).
  if (ip.includes(":") && /^[0-9a-fA-F:.]+$/.test(ip)) return ip;
  return null;
}

export function ipDoRequest(req: Request): string | null {
  const real = ipValido(req.headers.get("x-real-ip"));
  if (real) return real;

  const encaminhado = req.headers.get("x-forwarded-for");
  if (encaminhado) {
    // Primeiro item que seja IP de verdade: entrada vazia ou lixo no comeco da
    // lista nao pode zerar o geobloqueio do request.
    for (const parte of encaminhado.split(",")) {
      const ip = ipValido(parte);
      if (ip) return ip;
    }
  }

  return ipValido(req.headers.get("cf-connecting-ip"));
}
