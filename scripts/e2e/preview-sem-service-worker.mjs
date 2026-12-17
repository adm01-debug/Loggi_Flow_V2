// Servidor do build para o E2E, igual ao `vite preview`, mas sem entregar o
// service worker.
//
// Por que: o plugin PWA registra o service worker no primeiro acesso, ele assume
// o controle da pagina e a aplicacao recarrega a tela. Acontece alguns segundos
// depois de abrir — no meio do preenchimento da cotacao, que voltava toda para
// "Selecione", e anulando cada assercao do Playwright feita na pagina anterior.
//
// Servindo 404 nos arquivos do service worker o registro falha e a pagina fica
// estavel. O comportamento de PWA continua valendo em producao.
import { preview } from "vite";

const servidor = await preview({
  preview: { host: "127.0.0.1", port: 8099, strictPort: true },
});

servidor.middlewares.use((req, res, next) => {
  const url = (req.url ?? "").split("?")[0];
  if (url === "/sw.js" || url === "/push-sw.js" || url.startsWith("/workbox-")) {
    res.statusCode = 404;
    res.end();
    return;
  }
  next();
});

servidor.printUrls();

process.on("SIGTERM", () => process.exit(0));
process.on("SIGINT", () => process.exit(0));
