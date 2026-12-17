import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { semEspaco } from "./_fonte";

// Ficha 01-05: `coletas`, `cotacoes_frete`, `logistica_reversa` e
// `transportadoras` têm coluna `version` e trigger `increment_version_column`,
// mas nenhuma tela mandava a versão no update — quem salvasse por último
// apagava a edição do outro em silêncio (o PostgREST não reclama de update que
// não casa: zero linha chega igual a sucesso).
//
// O travamento foi aplicado onde o formulário reescreve o registro INTEIRO. Em
// alternância de um campo só (`selecionada`, `homologada`, `status`) ele fica de
// fora de propósito: ali o último clique é a intenção, e o filtro de versão só
// geraria conflito falso entre dois usuários mexendo em campos diferentes.
const fonte = (p: string) =>
  semEspaco(readFileSync(join(process.cwd(), p), "utf8"));

const FORMULARIOS = [
  {
    arquivo: "src/components/coletas/PickupDialog.tsx",
    objeto: "pickup",
  },
  {
    arquivo: "src/pages/Transportadoras.tsx",
    objeto: "selected",
  },
];

describe("travamento otimista nos formulários de registro inteiro", () => {
  for (const { arquivo, objeto } of FORMULARIOS) {
    describe(arquivo, () => {
      const src = fonte(arquivo);

      it("pede a contagem de linhas afetadas", () => {
        expect(src).toContain('{count:"exact"}');
      });

      // Asserção ancorada no ternário inteiro, não em fragmentos soltos: com
      // três `toContain` separados os ramos invertidos (`== null` indo para o
      // caminho COM filtro) passavam verdes e a feature estava morta.
      it("filtra pela versão lida, e só quando existe versão", () => {
        expect(src).toContain(
          `${objeto}.version==null?awaitconsulta:awaitconsulta.eq("version",${objeto}.version)`,
        );
      });

      it("confere a contagem antes de dar o salvamento como feito", () => {
        expect(src).toContain("assertAtualizou(count)");
        expect(src).toContain('from"@/lib/conflitoVersao"');
      });
    });
  }

  // Escritas de várias colunas em `coletas` que não são formulário de registro
  // inteiro, mas calculam o que gravam a partir do que a tela leu — ficaram de
  // fora do travamento na ficha 01-05 e regravavam dado alheio.
  const ESCRITAS_MULTICAMPO = [
    "src/components/coletas/PickupDetailsDialog.tsx",
    "src/components/coletas/PickupConference.tsx",
  ];

  for (const arquivo of ESCRITAS_MULTICAMPO) {
    it(`${arquivo} confere a versão lida antes de gravar`, () => {
      const src = fonte(arquivo);
      expect(src).toContain('{count:"exact"}');
      expect(src).toContain(
        'pickup.version==null?awaitconsulta:awaitconsulta.eq("version",pickup.version)',
      );
      expect(src).toContain("assertAtualizou(count)");
      expect(src).toContain('from"@/lib/conflitoVersao"');
    });
  }

  // O filtro de versão só é defensável se o snapshot aberto aprender a versão
  // nova depois de gravar. `selectedPickup` (Coletas.tsx) é esse snapshot e o
  // banco bumpa `version` em TODA escrita (trigger
  // `tr_increment_coletas_version`): sem releitura, a segunda escrita da mesma
  // ficha afeta 0 linha e o operador leva conflito sem ninguém ter mexido.
  describe("renovação do snapshot aberto depois de gravar", () => {
    it("Coletas.tsx relê a coleta aberta, e não só a lista", () => {
      const src = fonte("src/pages/Coletas.tsx");
      expect(src).toContain("constrecarregarSelecionada=useCallback(async()=>");
      expect(src).toContain("const{data}=awaitrefetch();setSelectedPickup(");
      expect(src).toContain("onStatusUpdate={recarregarSelecionada}");
    });

    it("PickupDetailsDialog espera a releitura, e só depois da engine de regras", () => {
      const src = fonte("src/components/coletas/PickupDetailsDialog.tsx");
      // A engine (`change_status`) grava na mesma linha sem filtro e bumpa a
      // versão outra vez: reler antes dela deixa o snapshot uma versão atrás.
      const engine = src.indexOf(
        'awaitonStatusChange("coleta",pickup.id,patch)',
      );
      // `lastIndexOf` de propósito: existem DUAS releituras no arquivo, e cada uma
      // tem a sua razão. A do caminho de sucesso é a última e tem de vir depois da
      // engine. A outra fica no ramo de conflito, ANTES — ali o conflito já provou
      // que a versão desta tela está velha, e sem reler na hora o 2º clique bate com
      // a MESMA versão e a ficha trava acusando "alterado por outro usuário" sem
      // ninguém ter mexido junto. `indexOf` pegaria essa primeira e inverteria o teste.
      const releituraSucesso = src.lastIndexOf("awaitonStatusUpdate()");
      expect(engine).toBeGreaterThan(-1);
      expect(releituraSucesso).toBeGreaterThan(engine);
      // O ramo de conflito também relê: sem isto a ficha trava para sempre.
      const conflito = src.indexOf("toast.error((conflitoasError).message)");
      expect(conflito).toBeGreaterThan(-1);
      expect(src.indexOf("awaitonStatusUpdate()")).toBeGreaterThan(conflito);
      expect(src.indexOf("awaitonStatusUpdate()")).toBeLessThan(engine);
      expect(src).toContain("onStatusUpdate:()=>void|Promise<void>");
    });

    it("PickupConference espera a releitura antes de devolver a tela", () => {
      const src = fonte("src/components/coletas/PickupConference.tsx");
      expect(src).toContain("awaitPromise.resolve(onSuccess())");
      expect(src).toContain("onSuccess:()=>void|Promise<void>");
    });
  });

  it("a consulta de coletas carrega a coluna version (senão o filtro nunca casa)", () => {
    expect(fonte("src/pages/Coletas.tsx")).toContain("created_at,version,");
  });

  it("o tipo Coleta expõe version", () => {
    expect(fonte("src/components/coletas/types.ts")).toContain(
      "version?:number|null;",
    );
  });
});
