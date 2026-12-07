import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const raiz = process.cwd();
const fonte = (rel: string) => readFileSync(join(raiz, rel), "utf8");
const edge = fonte("supabase/functions/evolution-whatsapp/index.ts");
const hook = fonte("src/hooks/integrations/useEvolutionWhatsApp.tsx");
const tela = fonte("src/pages/CotacaoMultiCanal.tsx");
const lista = fonte("src/pages/cotacao-multicanal/CotacaoCarrierList.tsx");

function recorte(texto: string, inicio: string, fim: string) {
  const de = texto.indexOf(inicio);
  expect(de, `marcador ausente: ${inicio}`).toBeGreaterThan(-1);
  const ate = texto.indexOf(fim, de + inicio.length);
  return texto.slice(de, ate === -1 ? undefined : ate);
}

describe("evolution-whatsapp: list_instances", () => {
  it("devolve a lista fechada de conexões da empresa", () => {
    const corpo = recorte(
      edge,
      'case "list_instances":',
      'case "check_status":',
    );
    expect(corpo).toContain("instances: ALLOWED_INSTANCES");
    expect(corpo).toContain("success: true");
  });

  it("não devolve a URL nem a chave da Evolution", () => {
    const corpo = recorte(
      edge,
      'case "list_instances":',
      'case "check_status":',
    );
    expect(corpo).not.toContain("EVOLUTION_API_KEY");
    expect(corpo).not.toContain("EVOLUTION_API_URL");
  });

  it("fica depois do requireRole, que já barra anônimo", () => {
    expect(edge.indexOf('requireRole(req, ["admin", "user"])')).toBeLessThan(
      edge.indexOf('case "list_instances":'),
    );
  });
});

describe("useEvolutionWhatsApp: conexões disponíveis", () => {
  it("consulta list_instances e expõe o resultado", () => {
    expect(hook).toContain("action: 'list_instances'");
    expect(hook).toContain("instancias,");
  });
});

describe("CotacaoMultiCanal: cotação sai pelo WhatsApp da empresa", () => {
  it("o envio usa a mutation do hook e o telefone normalizado", () => {
    const corpo = recorte(
      tela,
      "const enviarCotacaoWhatsappEmpresa",
      "const cotarOuRegistrar",
    );
    expect(corpo).toContain("sendCotacao.mutateAsync(");
    expect(corpo).toContain("paraWhatsappE164(carrier.whatsapp)");
    expect(corpo).toContain("instance: conexaoEscolhida");
    // Sem conexão escolhida ou telefone aproveitável, não chama a Evolution.
    expect(corpo).toContain("if (!conexaoEscolhida)");
    expect(corpo).toContain("if (!phone)");
  });

  it("o envio também registra a cotação como pendente no banco", () => {
    const corpo = recorte(
      tela,
      "const enviarCotacaoWhatsappEmpresa",
      "const cotarOuRegistrar",
    );
    expect(corpo).toContain("registrarCotacaoPendente(");
    expect(corpo).toContain("Cotação enviada pelo WhatsApp da empresa");
  });

  it("o Nexus Blast envia de verdade quando há conexão, e só então cai no pendente", () => {
    const corpo = recorte(
      tela,
      "const cotarOuRegistrar",
      "const handleNexusBlast",
    );
    // O envio real pode ser retornado direto (o chamador usa o resultado) ou
    // aguardado antes de cair no pendente; os dois cumprem o contrato.
    const envio = Math.max(
      corpo.indexOf("await enviarCotacaoWhatsappEmpresa(carrier)"),
      corpo.indexOf("return enviarCotacaoWhatsappEmpresa(carrier)"),
    );
    const pendente = corpo.indexOf("registrarCotacaoPendente(");
    expect(envio).toBeGreaterThan(-1);
    expect(pendente).toBeGreaterThan(envio);
  });

  it("a lista de transportadoras recebe o envio e o estado da conexão", () => {
    expect(tela).toContain("onEnviarWhatsappEmpresa={");
    expect(tela).toContain("envioWhatsappPronto={!!conexaoEscolhida}");
    expect(tela).toContain("enviandoWhatsapp={sendCotacao.isPending}");
  });
});

describe("CotacaoCarrierList: botão Enviar", () => {
  it("só aparece com conexão pronta, telefone no cadastro e handler", () => {
    expect(lista).toContain(
      "carrier.whatsapp && envioWhatsappPronto && onEnviarWhatsappEmpresa",
    );
  });

  it("trava enquanto o envio está em andamento", () => {
    const corpo = recorte(
      lista,
      "onEnviarWhatsappEmpresa(carrier)",
      "</Button>",
    );
    expect(
      recorte(
        lista,
        "envioWhatsappPronto && onEnviarWhatsappEmpresa",
        "</Button>",
      ),
    ).toContain("disabled={enviandoWhatsapp}");
    expect(corpo).toContain("Enviar");
  });
});
