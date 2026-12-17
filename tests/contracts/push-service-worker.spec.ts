import { describe, expect, it } from "vitest";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { blocoDe, semEspaco } from "./_fonte";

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

  // Ancorado no ANINHAMENTO, não no texto solto. `importScripts` é opção do
  // generateSW do workbox: fora do bloco `workbox` o vite-plugin-pwa a ignora
  // em silêncio. Medido no build em 2026-12-02, com a chave movida para o nível
  // das opções do VitePWA (`workbox: {}` + `importScripts` ao lado): build
  // passa, e o dist/sw.js sai com ZERO ocorrências de
  // `importScripts("/push-sw.js")` — só a entrada de precache
  // `{url:"push-sw.js"}`, que não executa nada. Com a chave dentro de
  // `workbox`, o mesmo build gera 1. O regex antigo casava igual nos dois
  // casos, então os 7 testes ficavam verdes com o push morto em produção.
  it("o importScripts do push mora DENTRO do bloco workbox do VitePWA", () => {
    const workbox = blocoDe(fonte("vite.config.ts"), "workbox");
    expect(workbox).not.toBe("");
    expect(semEspaco(workbox)).toContain('importScripts:["/push-sw.js"]');
  });

  // Comentário continua sendo texto: sem removê-lo, dois arranjos que matam o
  // push passavam pelo gate. Medidos com `vite build` de verdade em 2026-12-02,
  // nos dois arranjos (`VITE_SUPABASE_URL`/`VITE_SUPABASE_PUBLISHABLE_KEY` de
  // placeholder): `grep -o 'importScripts("/push-sw.js")' dist/sw.js | wc -l` =
  // 1 com a opção DENTRO de `workbox` e 0 com ela ao lado. Logo os dois
  // arranjos abaixo TÊM de reprovar.
  it.each([
    [
      "importScripts comentado dentro e o de verdade fora do workbox",
      (v: string) =>
        v.replace(
          '        importScripts: ["/push-sw.js"],',
          '        // importScripts: ["/push-sw.js"], // movido para fora\n      },\n      importScripts: ["/push-sw.js"],\n      naoUsado: {',
        ),
    ],
    [
      "bloco workbox inteiro comentado linha a linha",
      (v: string) =>
        v.replace(/\n( *)workbox: \{[\s\S]*?\n\1\},/, (bloco) =>
          bloco.replace(/\n/g, "\n// "),
        ),
    ],
  ])("o gate reprova: %s", (_nome, driblar) => {
    const driblado = driblar(fonte("vite.config.ts"));
    expect(driblado).not.toBe(fonte("vite.config.ts"));
    const workbox = blocoDe(driblado, "workbox");
    expect(semEspaco(workbox)).not.toContain('importScripts:["/push-sw.js"]');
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
