# 11.12 — Magic bytes nos importers

- **Origem**: seção 11 (QUALIDADE/CI) da auditoria 2026-11-20.
- **Estado real**: verificar na execução.
- **Status**: RESOLVIDO (2026-12-02)
- **Evidência (2026-11-29)**: src/lib/csvImporter.ts chama `Papa.parse(file, ...)` direto no File, sem checar assinatura. src/lib/excelImporter.ts chama `XLSX.read(data, {type:'array'})` em `importExcel` (:15) e em `getSheetNames` (:59), ambos sem checagem. src/components/common/CSVImporter.tsx também chama `XLSX.read` direto em `processExcel` (linhas ~88-90) e seu `accept` é só extensão (`.csv,.xlsx,.xls`, :136); src/components/common/ExcelImporter.tsx:109 (`accept=.xlsx,.xls`) idem. `grep -n matchesMagicBytes -r src/` mostra que a função só é usada em src/hooks/data/useDocumentUpload.ts:3 e :49; nenhum importer a chama. `git log --oneline 99ca866..HEAD` para csvImporter.ts, excelImporter.ts, CSVImporter.tsx e ExcelImporter.tsx está vazio. O achado correlato A-11 (docs/qa/03-ACHADOS.md:811-834) é sobre `src/services/api/storageService.ts`, um caminho diferente — não resolve este item.
- **Falta (2026-11-29)**: Chamar `matchesMagicBytes` (src/lib/fileSignature.ts) antes do parse em excelImporter.ts (assinatura ZIP 'PK' do xlsx / OLE do xls) e em CSVImporter.tsx antes do XLSX.read; em csvImporter.ts, recusar arquivo cuja assinatura seja binária (ZIP/OLE/PDF). Acrescentar teste com arquivo renomeado (extensão trocada, conteúdo real diferente).
- **Resolução (2026-12-02)**: `src/lib/fileSignature.ts` ganhou `readHeaderHex`, `detectContainer`,
  `isSpreadsheetHeader`, `assertSpreadsheetFile` e `assertTextFile` (assinaturas ZIP `504B0304` do .xlsx,
  OLE2 `D0CF11E0A1B11AE1` do .xls e PDF `25504446`). Chamadas antes de qualquer parse:
  `src/lib/excelImporter.ts` (`importExcel` e `getSheetNames`), `src/lib/csvImporter.ts` (`importCSV`) e
  `src/components/common/CSVImporter.tsx` (`processExcel`, o caminho XLSX local do componente). Com isso
  arquivo renomeado (PDF ou CSV com extensão `.xlsx`, planilha com extensão `.csv`) é recusado com
  mensagem em PT-BR em vez de ir para o `XLSX.read`/`Papa.parse`.
- **Bug corrigido no caminho**: `src/hooks/data/useDocumentUpload.ts` montava o cabeçalho com
  `byte.toString(16)` sem `padStart(2, "0")` — um byte menor que `0x10` encurtava o hex e dava
  falso-negativo na validação. Passou a usar o `readHeaderHex` compartilhado.
- **Teste**: `src/lib/fileSignature.test.ts` 12 casos, incluindo os 3 de extensão trocada
  (`npx vitest run src/lib/fileSignature.test.ts` → 12 passed).
