/**
 * Primitivas comuns dos contratos (etapa 031).
 *
 * Cada regra aqui existe para recusar dado que o banco recusaria depois — e no
 * banco o erro chega longe do formulario. Os `code` das mensagens sao estaveis:
 * o front mostra o texto e agrupa pelo codigo.
 *
 * - `cnpjSchema`: 14 digitos com os digitos verificadores calculados, nao so o
 *   tamanho. CNPJ inventado com 14 numeros passa por regex e trava a emissao.
 * - `cpfCnpjSchema`: aceita os dois documentos que a operacao recebe.
 * - `cepSchema`: `00000-000` ou `00000000`, guardado com hifen.
 * - `phoneBrSchema`: normaliza para E.164 (`+5511...`), que e o que o Zapp Web e
 *   a Evolution aceitam; sem o `55` a mensagem nao sai.
 * - `moneySchema`: centavos inteiros. Real em float carrega `0.1 + 0.2` e
 *   fecha uma conciliacao com 1 centavo de sobra.
 */
// Etapa 081: o mesmo zod que o app importa (`"zod"`, v4 no `package.json`). O
// codigo nao usa API removida no v4; importar a URL do Deno impediria o Vite de
// empacotar este arquivo no front, que e o objetivo do alias `@contracts/*`.
import { z } from "zod";

export const uuidSchema = z.string().uuid({ message: "UUID invalido" });

/** So os digitos, para conferir documento. */
export function apenasDigitos(valor: string): string {
  return valor.replace(/\D/g, "");
}

/**
 * Digitos verificadores do CNPJ no formato numerico (14 digitos). Vale para o
 * CNPJ alfanumerico tambem: ele usa a mesma conta sobre os valores convertidos.
 */
export function cnpjValido(valor: string): boolean {
  const digitos = apenasDigitos(valor);
  if (digitos.length !== 14) return false;
  if (/^(\d)\1{13}$/.test(digitos)) return false;

  const pesos1 = [5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2];
  const pesos2 = [6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2];

  const calcula = (base: string, pesos: number[]): number => {
    const soma = base
      .split("")
      .reduce((acc, d, i) => acc + Number(d) * pesos[i], 0);
    const resto = soma % 11;
    return resto < 2 ? 0 : 11 - resto;
  };

  const dv1 = calcula(digitos.slice(0, 12), pesos1);
  if (dv1 !== Number(digitos[12])) return false;
  const dv2 = calcula(digitos.slice(0, 13), pesos2);
  return dv2 === Number(digitos[13]);
}

/** CPF: 11 digitos com os dois verificadores. */
export function cpfValido(valor: string): boolean {
  const digitos = apenasDigitos(valor);
  if (digitos.length !== 11) return false;
  if (/^(\d)\1{10}$/.test(digitos)) return false;

  const dv = (base: string): number => {
    const soma = base
      .split("")
      .reduce((acc, d, i) => acc + Number(d) * (base.length + 1 - i), 0);
    const resto = (soma * 10) % 11;
    return resto === 10 ? 0 : resto;
  };

  if (dv(digitos.slice(0, 9)) !== Number(digitos[9])) return false;
  return dv(digitos.slice(0, 10)) === Number(digitos[10]);
}

export const cnpjSchema = z
  .string()
  .transform(apenasDigitos)
  .refine(cnpjValido, { message: "CNPJ invalido (digito verificador)" });

export const cpfCnpjSchema = z
  .string()
  .transform(apenasDigitos)
  .refine((d) => (d.length === 11 ? cpfValido(d) : cnpjValido(d)), {
    message: "CPF/CNPJ invalido",
  });

export const cepSchema = z
  .string()
  .transform(apenasDigitos)
  .refine((d) => d.length === 8, { message: "CEP deve ter 8 digitos" })
  .transform((d) => `${d.slice(0, 5)}-${d.slice(5)}`);

/** Telefone brasileiro em E.164. Aceita `(11) 99999-9999`, `5511...`, `+5511...`. */
export const phoneBrSchema = z
  .string()
  .transform(apenasDigitos)
  .refine(
    (d) =>
      d.length === 11 ||
      d.length === 10 ||
      ((d.length === 12 || d.length === 13) && d.startsWith("55")),
    { message: "Telefone deve ter DDD + numero" },
  )
  .transform(
    (d) => `+55${d.startsWith("55") && d.length > 11 ? d.slice(2) : d}`,
  );

export const emailSchema = z.string().trim().toLowerCase().email({
  message: "E-mail invalido",
});

/** Dinheiro em centavos inteiros, nao negativo. */
export const moneySchema = z
  .number()
  .int({ message: "Valor deve estar em centavos inteiros" })
  .nonnegative({ message: "Valor nao pode ser negativo" });

/** ISO-8601 com fuso, o formato que o Postgres `timestamptz` guarda. */
export const dataHoraSchema = z
  .string()
  .datetime({ offset: true, message: "Data/hora ISO-8601 com fuso" });
