/**
 * Leitor YAML do subset usado em `docs/api/openapi.yaml` (etapa 079).
 *
 * Existe para o gerador poder **conferir por chave** o que ele mesmo escreveu,
 * em vez de comparar o arquivo byte a byte (que acusaria formatação, não
 * conteúdo). Não é um parser completo: cobre mapa, lista, `{a: 1, b: 2}` em
 * fluxo, `[a, b]` em fluxo, escalar com ou sem aspas, `|`/`>` de bloco e `#`
 * de comentário fora de aspas. O que não cobre, o gerador nunca escreve.
 *
 * Se o arquivo passar a usar algo fora do subset, `lerYaml` lança com a linha —
 * melhor do que devolver metade da árvore e o gate dar verde falso.
 */

function indentacao(linha) {
  return linha.length - linha.trimStart().length;
}

function semComentario(texto) {
  let dentro = null;
  for (let i = 0; i < texto.length; i++) {
    const c = texto[i];
    if (dentro) {
      if (c === '\\') i++;
      else if (c === dentro) dentro = null;
    } else if (c === '"' || c === "'") {
      dentro = c;
    } else if (c === '#' && (i === 0 || /\s/.test(texto[i - 1]))) {
      return texto.slice(0, i).trimEnd();
    }
  }
  return texto.trimEnd();
}

function escalar(bruto, linha) {
  const t = bruto.trim();
  if (t === '' || t === '~' || t === 'null') return null;
  if (t === 'true') return true;
  if (t === 'false') return false;
  if (/^-?\d+$/.test(t)) return Number(t);
  if (/^-?\d+\.\d+$/.test(t)) return Number(t);
  if ((t.startsWith("'") && t.endsWith("'")) || (t.startsWith('"') && t.endsWith('"'))) {
    return t.slice(1, -1);
  }
  if (t.startsWith('[') && t.endsWith(']')) {
    const dentro = t.slice(1, -1).trim();
    return dentro ? dividirFluxo(dentro).map((p) => escalar(p, linha)) : [];
  }
  if (t.startsWith('{') && t.endsWith('}')) {
    const dentro = t.slice(1, -1).trim();
    const obj = {};
    if (dentro) {
      for (const parte of dividirFluxo(dentro)) {
        // O `:` separador é o primeiro FORA de aspas: a descrição
        // `{ description: Leitura aceita (ou duplicada, por idempotência) }`
        // tem dois-pontos nenhum, mas `{'200': { description: 'a: b' }}` tem.
        const pos = posicaoDoSeparador(parte);
        if (pos < 0) throw new Error(`YAML linha ${linha}: mapa em fluxo sem ':': ${parte}`);
        obj[escalar(parte.slice(0, pos), linha)] = escalar(parte.slice(pos + 1), linha);
      }
    }
    return obj;
  }
  return t;
}

function dividirFluxo(texto) {
  const partes = [];
  let atual = '';
  let dentro = null;
  let profundidade = 0;
  for (const c of texto) {
    if (dentro) {
      // Aspas: o conteudo entra literal (as aspas ficam, e `escalar` as tira).
      atual += c;
      if (c === dentro) dentro = null;
      continue;
    }
    if (c === '"' || c === "'") {
      dentro = c;
      atual += c;
    } else if (c === '{' || c === '[') {
      profundidade++;
      atual += c;
    } else if (c === '}' || c === ']') {
      profundidade--;
      atual += c;
    } else if (c === ',' && profundidade === 0) {
      partes.push(atual.trim());
      atual = '';
    } else {
      atual += c;
    }
  }
  if (profundidade !== 0 || dentro) throw new Error('fluxo com chave/colchete/aspa sem par');
  if (atual.trim()) partes.push(atual.trim());
  return partes;
}

/**
 * Posicao do `:` que separa chave e valor, ignorando os que estao dentro de
 * aspas ou de um valor em fluxo (`{'200': { description: 'a: b' }}`).
 *
 * A chave pode chegar com ou sem aspas; as aspas so entram na conta para o
 * `:` interno de `'a: b'` nao ser escolhido.
 */
function posicaoDoSeparador(parte) {
  let achado = -1;
  let dentro = null;
  let profundidade = 0;
  for (let i = 0; i < parte.length; i++) {
    const c = parte[i];
    if (dentro) {
      if (c === dentro) dentro = null;
      continue;
    }
    if (c === '"' || c === "'") dentro = c;
    else if (c === '{' || c === '[') profundidade++;
    else if (c === '}' || c === ']') profundidade--;
    else if (c === ':' && profundidade === 0 && achado < 0) achado = i;
  }
  return achado;
}

export function lerYaml(texto) {
  const cruas = texto.split('\n');
  const linhas = [];
  for (let i = 0; i < cruas.length; i++) {
    const semCr = cruas[i].replace(/\r$/, '');
    const limpa = semComentario(semCr);
    if (limpa.trim() === '' || limpa.trim() === '---') continue;
    linhas.push({ n: i + 1, ind: indentacao(limpa), txt: limpa.trim(), raw: semCr });
  }

  let pos = 0;
  function blocoLiteral(indentPai, sinal) {
    const partes = [];
    while (pos < linhas.length && linhas[pos].ind > indentPai) {
      partes.push(linhas[pos].raw.slice(indentPai + 2));
      pos++;
    }
    return sinal === '>' ? partes.join(' ').trim() : partes.join('\n') + '\n';
  }

  function no(indentMin) {
    if (pos >= linhas.length) return null;
    const primeiro = linhas[pos];
    if (primeiro.ind < indentMin) return null;
    if (primeiro.txt.startsWith('- ')) {
      const arr = [];
      while (pos < linhas.length && linhas[pos].ind === primeiro.ind && linhas[pos].txt.startsWith('- ')) {
        const resto = linhas[pos].txt.slice(2).trim();
        const n = linhas[pos].n;
        pos++;
        if (resto === '') arr.push(no(primeiro.ind + 1));
        else if (/^[^'"{\[][^:]*:(\s|$)/.test(resto)) {
          // Item de lista que é mapa em várias linhas: `- chave: valor`.
          linhas.splice(pos, 0, { n, ind: primeiro.ind + 2, txt: resto, raw: ' '.repeat(primeiro.ind + 2) + resto });
          arr.push(no(primeiro.ind + 1));
        } else arr.push(escalar(resto, n));
      }
      return arr;
    }
    const obj = {};
    while (pos < linhas.length && linhas[pos].ind === primeiro.ind) {
      const { n, txt } = linhas[pos];
      const m = /^("(?:[^"]*)"|'(?:[^']*)'|[^:]+):(\s|$)(.*)$/.exec(txt);
      if (!m) throw new Error(`YAML linha ${n}: esperava "chave: valor", veio "${txt}"`);
      const chave = escalar(m[1], n);
      const resto = m[3].trim();
      pos++;
      if (resto === '|' || resto === '>' || resto === '|-' || resto === '>-') {
        obj[chave] = blocoLiteral(primeiro.ind, resto[0]);
      } else if (resto === '') {
        obj[chave] = no(primeiro.ind + 1);
      } else {
        obj[chave] = escalar(resto, n);
      }
    }
    return obj;
  }

  const raiz = no(0);
  if (pos < linhas.length) throw new Error(`YAML linha ${linhas[pos].n}: indenta\u00e7\u00e3o inesperada`);
  return raiz;
}
