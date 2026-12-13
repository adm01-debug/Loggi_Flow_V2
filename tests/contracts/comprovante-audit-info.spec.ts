import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const COMPONENTE = join(
  process.cwd(),
  "src/components/shipping/DeliveryReceiptUpload.tsx",
);
const KANBAN = join(process.cwd(), "src/pages/KanbanEntregas.tsx");

describe("comprovante_audit_info: gravado pelo upload, exibido no Kanban", () => {
  const componente = readFileSync(COMPONENTE, "utf8");
  const kanban = readFileSync(KANBAN, "utf8");

  it("DeliveryReceiptUpload aceita auditInfo e mostra quando subiu o arquivo", () => {
    expect(componente).toContain("auditInfo?: ComprovanteAuditInfo | null");
    expect(componente).toContain("auditInfo.uploaded_at");
    expect(componente).toContain("auditInfo.original_name");
  });

  it("a gravacao do upload continua preenchendo uploaded_at e original_name", () => {
    expect(componente).toContain("uploaded_at: new Date().toISOString()");
    expect(componente).toContain("original_name: file.name");
  });

  it("KanbanEntregas busca comprovante_audit_info no select", () => {
    expect(kanban).toContain("comprovante_audit_info");
  });

  it("KanbanEntregas repassa auditInfo para o componente de upload", () => {
    expect(kanban).toContain("auditInfo={entrega.comprovante_audit_info}");
  });
});
