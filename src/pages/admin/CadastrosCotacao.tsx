import { Box, MapPin } from "lucide-react";
import {
  SecaoCadastro,
  type Campo,
} from "@/components/cadastros-cotacao/SecaoCadastro";
import type { ResponsiveColumn } from "@/components/common/ResponsiveTable";
import {
  useCadastroDeOrigens,
  useCaixasPadrao,
} from "@/hooks/logistics/useCadastrosCotacao";
import {
  validarCaixa,
  validarOrigem,
  type CaixaPadrao,
  type OrigemDespacho,
} from "@/lib/cadastrosCotacao";
import { maskCEP, maskCNPJ } from "@/lib/formatters";
import { ESTADOS_BRASIL } from "@/pages/cotacao-multicanal/estadosBrasil";

const CAMPOS_ORIGEM: Campo[] = [
  { nome: "nome", rotulo: "Nome", placeholder: "Galpão São Paulo" },
  { nome: "uf", rotulo: "UF", opcoes: ESTADOS_BRASIL },
  {
    nome: "cep",
    rotulo: "CEP",
    mascara: maskCEP,
    inputMode: "numeric",
    placeholder: "00000-000",
  },
  {
    nome: "cnpj",
    rotulo: "CNPJ do remetente",
    mascara: maskCNPJ,
    inputMode: "numeric",
    placeholder: "00.000.000/0000-00",
  },
];

const COLUNAS_ORIGEM: ResponsiveColumn<OrigemDespacho>[] = [
  {
    key: "nome",
    header: "Origem",
    priority: 1,
    render: (o) => <span className="font-medium">{o.nome}</span>,
  },
  { key: "uf", header: "UF", priority: 1, render: (o) => o.uf },
  { key: "cep", header: "CEP", priority: 1, render: (o) => maskCEP(o.cep) },
  {
    key: "cnpj",
    header: "CNPJ",
    priority: 2,
    render: (o) => maskCNPJ(o.cnpj),
  },
];

const CAMPOS_CAIXA: Campo[] = [
  { nome: "nome", rotulo: "Nome", placeholder: "Caixa P" },
  { nome: "comprimento_cm", rotulo: "Comprimento (cm)", inputMode: "decimal" },
  { nome: "largura_cm", rotulo: "Largura (cm)", inputMode: "decimal" },
  { nome: "altura_cm", rotulo: "Altura (cm)", inputMode: "decimal" },
  {
    nome: "peso_kg",
    rotulo: "Peso da caixa cheia, em kg (opcional)",
    inputMode: "decimal",
  },
  {
    nome: "itens_por_caixa",
    rotulo: "Itens que cabem (opcional, para sugerir pela quantidade)",
    inputMode: "numeric",
  },
];

const COLUNAS_CAIXA: ResponsiveColumn<CaixaPadrao>[] = [
  {
    key: "nome",
    header: "Caixa",
    priority: 1,
    render: (c) => <span className="font-medium">{c.nome}</span>,
  },
  {
    key: "medidas",
    header: "C × L × A (cm)",
    priority: 1,
    render: (c) => `${c.comprimento_cm} × ${c.largura_cm} × ${c.altura_cm}`,
  },
  {
    key: "peso",
    header: "Peso cheio (kg)",
    priority: 2,
    render: (c) => c.peso_kg ?? "—",
  },
  {
    key: "itens",
    header: "Itens",
    priority: 2,
    render: (c) => c.itens_por_caixa ?? "—",
  },
];

const texto = (valor: string | number | null) =>
  valor === null ? "" : String(valor);

const origemParaFormulario = (o: OrigemDespacho) => ({
  nome: o.nome,
  uf: o.uf,
  cep: maskCEP(o.cep),
  cnpj: maskCNPJ(o.cnpj),
});

const caixaParaFormulario = (c: CaixaPadrao) => ({
  nome: c.nome,
  comprimento_cm: texto(c.comprimento_cm),
  largura_cm: texto(c.largura_cm),
  altura_cm: texto(c.altura_cm),
  peso_kg: texto(c.peso_kg),
  itens_por_caixa: texto(c.itens_por_caixa),
});

/** `/admin/cadastros-cotacao` — E137 (origens) e E138 (caixas padrão). */
export default function CadastrosCotacao() {
  const origens = useCadastroDeOrigens();
  const caixas = useCaixasPadrao();

  return (
    <div className="mx-auto max-w-5xl space-y-8 pb-12">
      <header className="space-y-2 px-2">
        <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">
          Origens e Caixas
        </h1>
        <p className="max-w-3xl text-sm text-muted-foreground">
          O que for cadastrado aqui vale para todos os computadores na cotação
          de frete. Só administradores alteram.
        </p>
      </header>

      <SecaoCadastro
        titulo="Origens de despacho"
        descricao="CEP e CNPJ de cada local de onde a empresa despacha."
        icone={MapPin}
        tabela="origens_despacho"
        cadastro={origens}
        campos={CAMPOS_ORIGEM}
        colunas={COLUNAS_ORIGEM}
        validar={validarOrigem}
        paraFormulario={origemParaFormulario}
        rotuloNovo="Nova origem"
        textoVazio="Cadastre todas as origens de uma vez: a partir da primeira, a cotação usa só o que estiver aqui."
      />

      <SecaoCadastro
        titulo="Caixas padrão"
        descricao="Medidas que a cotação preenche quando a caixa é escolhida."
        icone={Box}
        tabela="caixas_padrao"
        cadastro={caixas}
        campos={CAMPOS_CAIXA}
        colunas={COLUNAS_CAIXA}
        validar={validarCaixa}
        paraFormulario={caixaParaFormulario}
        rotuloNovo="Nova caixa"
        textoVazio="Cadastre as caixas que a empresa mais usa."
      />
    </div>
  );
}
