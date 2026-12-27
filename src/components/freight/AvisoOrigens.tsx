import type { SituacaoCadastro } from "@/hooks/logistics/useCadastrosCotacao";

interface AvisoOrigensProps {
  situacao: SituacaoCadastro;
  doBanco: boolean;
}

const USANDO_NAVEGADOR = "Vale o cadastro deste computador.";

/** De onde vêm as origens que a tela está usando (E137). */
export function AvisoOrigens({ situacao, doBanco }: AvisoOrigensProps) {
  let texto = `Nenhuma origem no cadastro da empresa (Administração > Origens e Caixas). ${USANDO_NAVEGADOR}`;
  if (doBanco) texto = "Origens do cadastro da empresa.";
  else if (situacao === "carregando")
    texto = "Carregando as origens da empresa…";
  else if (situacao === "ausente") {
    texto = `O cadastro de origens da empresa ainda não foi ativado no banco. ${USANDO_NAVEGADOR}`;
  } else if (situacao === "erro") {
    texto = `Não foi possível carregar as origens da empresa. ${USANDO_NAVEGADOR}`;
  }
  return <p className="text-xs text-muted-foreground">{texto}</p>;
}
