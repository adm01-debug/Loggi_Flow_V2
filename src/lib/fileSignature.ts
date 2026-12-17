// Signatures: PDF: 25504446, PNG: 89504E47, JPEG: FFD8FF, WEBP: 52494646
const SIGNATURES: Record<string, string[]> = {
  "application/pdf": ["25504446"],
  "image/png": ["89504E47"],
  "image/jpeg": ["FFD8FF", "FFD8FFE0", "FFD8FFE1"],
  "image/webp": ["52494646"],
};

/**
 * Confere o cabeçalho hexadecimal do arquivo contra a assinatura do tipo declarado.
 * Tipo sem assinatura conhecida é recusado (não há reserva permissiva).
 */
export function matchesMagicBytes(header: string, type: string): boolean {
  const signatures = SIGNATURES[type];
  if (!signatures) return false;

  return signatures.some((sig) => header.startsWith(sig));
}

/** Assinaturas de contêiner binário que uma planilha ou CSV pode trazer. */
const CONTAINER_SIGNATURES = {
  /** ZIP local file header `PK\x03\x04` — formato real de todo .xlsx. */
  zip: "504B0304",
  /** OLE2 Compound File — formato real do .xls antigo. */
  ole: "D0CF11E0A1B11AE1",
  pdf: "25504446",
} as const;

export type ContainerKind = keyof typeof CONTAINER_SIGNATURES;

/**
 * Lê os primeiros `bytes` do arquivo e devolve o cabeçalho em hexadecimal maiúsculo.
 * Cada byte sempre ocupa 2 dígitos (`0x0a` → `"0A"`), sem o que um byte menor que
 * `0x10` deslocaria o cabeçalho e invalidaria a comparação.
 */
export async function readHeaderHex(file: Blob, bytes = 8): Promise<string> {
  const slice = file.slice(0, bytes);
  // FileReader em vez de Blob.arrayBuffer(): o jsdom usado nos testes nao
  // implementa arrayBuffer() no Blob devolvido por slice().
  const buffer = await new Promise<ArrayBuffer>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as ArrayBuffer);
    reader.onerror = () =>
      reject(reader.error ?? new Error("Falha ao ler o arquivo"));
    reader.readAsArrayBuffer(slice);
  });

  return Array.from(new Uint8Array(buffer))
    .map((byte) => byte.toString(16).padStart(2, "0"))
    .join("")
    .toUpperCase();
}

/** Identifica o contêiner binário pelo cabeçalho, ou `null` se for texto/desconhecido. */
export function detectContainer(header: string): ContainerKind | null {
  const entry = Object.entries(CONTAINER_SIGNATURES).find(([, signature]) =>
    header.startsWith(signature),
  );
  return entry ? (entry[0] as ContainerKind) : null;
}

/** `true` quando o cabeçalho é de um arquivo que o `xlsx` sabe abrir (.xlsx ou .xls). */
export function isSpreadsheetHeader(header: string): boolean {
  const container = detectContainer(header);
  return container === "zip" || container === "ole";
}

const CONTAINER_LABEL: Record<ContainerKind, string> = {
  zip: "ZIP/.xlsx",
  ole: "Excel antigo (.xls)",
  pdf: "PDF",
};

/**
 * Recusa planilha cujo conteúdo real não é .xlsx nem .xls, mesmo que a extensão diga que é.
 * @throws Error com mensagem para o usuário final.
 */
export async function assertSpreadsheetFile(file: Blob): Promise<void> {
  const header = await readHeaderHex(file);
  if (isSpreadsheetHeader(header)) return;

  const container = detectContainer(header);
  throw new Error(
    container
      ? `O arquivo é ${CONTAINER_LABEL[container]}, não uma planilha .xlsx/.xls. Verifique se a extensão foi trocada.`
      : "O conteúdo do arquivo não é uma planilha .xlsx/.xls válida (cabeçalho desconhecido). Verifique se a extensão foi trocada.",
  );
}

/**
 * Recusa CSV cujo conteúdo real é binário (planilha, PDF) — a extensão `.csv` foi trocada.
 * @throws Error com mensagem para o usuário final.
 */
export async function assertTextFile(file: Blob): Promise<void> {
  const header = await readHeaderHex(file);
  const container = detectContainer(header);
  if (!container) return;

  throw new Error(
    `O arquivo é ${CONTAINER_LABEL[container]}, não um CSV de texto. Salve como CSV ou importe como planilha.`,
  );
}
