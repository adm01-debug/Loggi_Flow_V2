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
    expect(hook).toContain('register("/sw.js")');
  });

  // A outra metade do push quebrado (ficha 05-06): o navegador assinava com uma
  // chave VAPID de demonstração, par diferente do que o push-send usa para
  // assinar o envio. Inscrição com chave errada nunca recebe nada.
  it("a chave VAPID vem do servidor, não de constante no front", () => {
    const hook = fonte("src/hooks/notifications/usePushNotifications.tsx");
    expect(hook).toContain('action: "public-key"');
    // A chave de demo pública do web-push não pode voltar para cá.
    expect(hook).not.toContain("BEl62iUYgUivxIkv69yViEuiBIa");
  });

  it("sem chave VAPID no servidor o hook não cria inscrição", () => {
    const hook = fonte("src/hooks/notifications/usePushNotifications.tsx");
    expect(hook).toContain("if (!vapidKey)");
  });

  it("push-send devolve a chave pública e 503 quando não há VAPID", () => {
    const edge = fonte("supabase/functions/push-send/index.ts");
    expect(edge).toContain('body?.action === "public-key"');
    expect(edge).toContain('"vapid_not_configured"');
  });
});
