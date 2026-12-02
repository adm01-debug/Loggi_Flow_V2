import { describe, expect, it } from "vitest";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";

const fonte = (rel: string) => readFileSync(join(process.cwd(), rel), "utf8");

// O vite-plugin-pwa gera dist/sw.js pelo workbox. Enquanto os handlers de Web
// Push moravam em public/sw.js, o arquivo gerado sobrescrevia o copiado e o
// sw.js publicado ficava SEM nenhum handler 'push' (medido no build:
// `grep -c 'addEventListener("push"' dist/sw.js` = 0). Resultado: notificação
// push nunca chegava em produção, embora o hook registrasse /sw.js.
describe("service worker de push sobrevive ao build", () => {
  it("os handlers de push moram em public/push-sw.js, não em public/sw.js", () => {
    expect(existsSync(join(process.cwd(), "public/push-sw.js"))).toBe(true);
    // public/sw.js de volta = colisão de nome com o sw gerado pelo workbox.
    expect(existsSync(join(process.cwd(), "public/sw.js"))).toBe(false);
  });

  it("push-sw.js trata push e notificationclick", () => {
    const sw = fonte("public/push-sw.js");
    expect(sw).toContain('addEventListener("push"');
    expect(sw).toContain('addEventListener("notificationclick"');
  });

  it("o VitePWA importa o push-sw.js no service worker gerado", () => {
    const config = fonte("vite.config.ts");
    expect(config).toMatch(/importScripts:\s*\["\/push-sw\.js"\]/);
  });

  it("o hook registra o /sw.js, que é o único service worker do escopo", () => {
    const hook = fonte("src/hooks/notifications/usePushNotifications.tsx");
    expect(hook).toContain("register('/sw.js')");
  });
});
