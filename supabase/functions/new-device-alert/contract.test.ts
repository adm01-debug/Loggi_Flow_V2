/**
 * Etapa 065: `new-device-alert` aceitava qualquer corpo e interpolava
 * `device_info.*` direto no HTML do e-mail.
 *
 * `browser: "<a href='https://atacante'>Clique</a>"` virava link dentro de um
 * e-mail nosso — phishing com a nossa marca. `user_id`/`user_email` não são
 * aceitos do corpo: saem das claims.
 */
import { assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";
import { escaparHtml, validarAlerta } from "./index.ts";

const VALIDO = {
  device_info: {
    browser: "Chrome 120",
    os: "Windows 11",
    device_type: "desktop",
    ip_address: "203.0.113.9",
  },
  login_time: "2026-12-19T12:00:00.000Z",
};

Deno.test("corpo válido passa", () => {
  const r = validarAlerta(VALIDO);
  assertEquals(r.ok, true);
  if (r.ok) assertEquals(r.alerta.device_info.browser, "Chrome 120");
});

Deno.test("html em browser não sobrevive ao escape", () => {
  const r = validarAlerta({
    ...VALIDO,
    device_info: { ...VALIDO.device_info, browser: "<a href='https://atacante'>Clique</a>" },
  });
  assertEquals(r.ok, true);
  if (r.ok) {
    const escapado = escaparHtml(r.alerta.device_info.browser);
    assertEquals(escapado.includes("<"), false);
    assertEquals(escapado.includes(">"), false);
    assertEquals(escapado.startsWith("&lt;a"), true);
  }
});

Deno.test("escaparHtml cobre aspas e e-comercial", () => {
  assertEquals(escaparHtml(`a&b"c'd<e>`), "a&amp;b&quot;c&#39;d&lt;e&gt;");
});

Deno.test("ip inválido é recusado", () => {
  for (const ip of ["", "abc", "999.1.1.1"]) {
    const r = validarAlerta({
      ...VALIDO,
      device_info: { ...VALIDO.device_info, ip_address: ip },
    });
    assertEquals(r.ok, false, ip);
  }
});

Deno.test("campos do aparelho vazios ou gigantes são recusados", () => {
  assertEquals(
    validarAlerta({ ...VALIDO, device_info: { ...VALIDO.device_info, os: "  " } }).ok,
    false,
  );
  assertEquals(
    validarAlerta({
      ...VALIDO,
      device_info: { ...VALIDO.device_info, browser: "x".repeat(121) },
    }).ok,
    false,
  );
});

Deno.test("login_time inválido é recusado", () => {
  for (const t of ["", "ontem", 12345, null]) {
    assertEquals(validarAlerta({ ...VALIDO, login_time: t }).ok, false, String(t));
  }
});

Deno.test("device_info ausente é recusado", () => {
  assertEquals(validarAlerta({ login_time: VALIDO.login_time }).ok, false);
  assertEquals(validarAlerta({ ...VALIDO, device_info: [] }).ok, false);
});

Deno.test("corpo que não é objeto é recusado", () => {
  for (const corpo of [null, "texto", 7]) {
    assertEquals(validarAlerta(corpo).ok, false);
  }
});

Deno.test("location é opcional e aparece quando enviada", () => {
  const sem = validarAlerta(VALIDO);
  assertEquals(sem.ok && sem.alerta.device_info.location, undefined);
  const com = validarAlerta({
    ...VALIDO,
    device_info: { ...VALIDO.device_info, location: "São Paulo, BR" },
  });
  assertEquals(com.ok && com.alerta.device_info.location, "São Paulo, BR");
});