import { assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";
import {
  DIAS_VALIDADE_LINK,
  linkDoComprovanteVencido,
  mensagemDeValidadeDoLink,
  validadeDoLinkAssinado,
} from "./linkComprovante.ts";

function linkComExp(exp: number): string {
  const corpo = btoa(JSON.stringify({ exp }))
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");
  return `https://proj.supabase.co/storage/v1/object/sign/documents/entregas/1.jpg?token=eyJhbGciOiJIUzI1NiJ9.${corpo}.assinatura`;
}

const agora = new Date("2026-12-12T12:00:00Z");
const emSegundos = Math.floor(agora.getTime() / 1000);

Deno.test("validadeDoLinkAssinado le o exp do token", () => {
  const validade = validadeDoLinkAssinado(linkComExp(emSegundos + 86400));
  assertEquals(validade?.toISOString(), new Date((emSegundos + 86400) * 1000).toISOString());
});

Deno.test("validadeDoLinkAssinado devolve null sem token legivel", () => {
  assertEquals(validadeDoLinkAssinado(null), null);
  assertEquals(validadeDoLinkAssinado("https://x/documents/1.jpg"), null);
  assertEquals(validadeDoLinkAssinado("nao-e-url"), null);
});

Deno.test("linkDoComprovanteVencido respeita o prazo", () => {
  assertEquals(linkDoComprovanteVencido(linkComExp(emSegundos - 1), agora), true);
  assertEquals(linkDoComprovanteVencido(linkComExp(emSegundos + 1), agora), false);
  assertEquals(linkDoComprovanteVencido(null, agora), false);
});

Deno.test("mensagemDeValidadeDoLink traduz o prazo", () => {
  assertEquals(mensagemDeValidadeDoLink(null), "Disponivel para visualizacao");
  assertEquals(
    mensagemDeValidadeDoLink(linkComExp(emSegundos - 1), agora),
    "Link vencido — solicite um novo ao atendimento",
  );
  assertEquals(
    mensagemDeValidadeDoLink(linkComExp(emSegundos + 86400), agora),
    "Disponivel ate 13/12/2026",
  );
});

Deno.test("DIAS_VALIDADE_LINK acompanha o prazo gravado no Storage", () => {
  assertEquals(DIAS_VALIDADE_LINK, 365);
});
