import { useSyncExternalStore } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { descreverFalha } from "@/lib/mensagensErro";
import { useAuth } from "@/hooks/auth/useAuth";
import { toast } from "sonner";

import {
  CHAVE_SAUDE,
  SESSAO_LEGIVEL,
  getSnapshot,
  meApi,
  setMeAvailable,
  subscribe,
} from "@/hooks/logistics/melhorEnvioStore";
import { useFeatureFlags } from "@/hooks/security/useFeatureFlags";
import { isFlagDisabled, type FeatureFlagRow } from "@/lib/featureFlagValue";
import { QUERY_STALE_TIME } from "@/lib/queryConfig";

export function useMelhorEnvio() {
  const queryClient = useQueryClient();
  const { user } = useAuth();
  const enabled = !!user?.id;

  // Todas as instâncias observam o mesmo snapshot — não importa quantos
  // componentes usem o hook na mesma página.
  const tokenDisponivel = useSyncExternalStore(
    subscribe,
    getSnapshot,
    () => false,
  );

  // `melhor_envio_enabled` esta no banco (hoje ligada) e nenhum codigo a lia:
  // com a integracao desligada nas configuracoes a tela seguia cotando e
  // comprando frete pela API do Melhor Envio. Desligada, a integracao passa a
  // contar como indisponivel — e e isso que as consultas abaixo observam.
  const { flags, isLoading: carregandoFlags } = useFeatureFlags();
  const integracaoAtiva = !isFlagDisabled(
    flags as FeatureFlagRow[],
    "melhor_envio_enabled",
  );
  const meAvailable = tokenDisponivel && integracaoAtiva;

  // Chave fixa: o React Query deduplica, então só uma chamada sai por página.
  useQuery({
    queryKey: CHAVE_SAUDE,
    queryFn: async () => {
      try {
        // `meApi` já trata circuito aberto e token ausente.
        await meApi("infoUsuario", {});
        setMeAvailable(true);
        return { ok: true };
      } catch {
        setMeAvailable(false);
        return { ok: false };
      }
    },
    // Só dispara com usuário logado e sessionStorage legível (sem isso a
    // primeira chamada tomava 500 e o usuário via erro antes de usar a tela).
    // Tambem espera as flags: sem isto o health check batia na API antes de
    // saber se a integracao esta ligada.
    enabled: enabled && SESSAO_LEGIVEL && integracaoAtiva && !carregandoFlags,
    staleTime: 60 * 60 * 1000,
    retry: false,
    meta: { silent: true },
  });

  const api = (action: string, params: Record<string, unknown> = {}) => {
    if (carregandoFlags) {
      throw new Error("Verificando se a integração Melhor Envio está ativa");
    }
    if (!integracaoAtiva) {
      throw new Error("Integração Melhor Envio desativada nas configurações");
    }
    return meApi(action, params);
  };

  // === COTAÇÃO ===
  const calcularFrete = useMutation({
    mutationFn: (params: {
      from: { postal_code: string };
      to: { postal_code: string };
      products?: Array<{
        id?: string;
        width: number;
        height: number;
        length: number;
        weight: number;
        insurance_value: number;
        quantity: number;
      }>;
      volumes?: Array<{
        width: number;
        height: number;
        length: number;
        weight: number;
      }>;
      options?: {
        receipt?: boolean;
        own_hand?: boolean;
        insurance_value?: number;
      };
    }) => api("calcularFrete", params as unknown as Record<string, unknown>),
    onError: (e) => toast.error("Erro na cotação: " + e.message),
  });

  // === CARRINHO ===
  const inserirCarrinho = useMutation({
    mutationFn: (params: Record<string, unknown>) =>
      api("inserirCarrinho", params),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["me-carrinho"] });
      toast.success("Frete adicionado ao carrinho!");
    },
    onError: (e) => toast.error("Erro ao inserir no carrinho: " + e.message),
  });

  const inserirLogisticaReversa = useMutation({
    mutationFn: (params: Record<string, unknown>) =>
      api("inserirLogisticaReversa", params),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["me-carrinho"] });
      toast.success("Logística reversa adicionada!");
    },
    onError: (e) => toast.error("Erro: " + e.message),
  });

  const listarCarrinho = useQuery({
    queryKey: ["me-carrinho"],
    queryFn: () => api("listarCarrinho"),
    enabled: enabled && meAvailable,
    retry: false,
    staleTime: QUERY_STALE_TIME.DYNAMIC,
  });

  const exibirItemCarrinho = useMutation({
    mutationFn: (id: string) => api("exibirItemCarrinho", { id }),
    onError: (e) => toast.error("Erro: " + descreverFalha(e, "Consultar o item do carrinho")),
  });

  const removerItemCarrinho = useMutation({
    mutationFn: (id: string) => api("removerItemCarrinho", { id }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["me-carrinho"] });
      toast.success("Item removido do carrinho!");
    },
    onError: (e) => toast.error("Erro: " + e.message),
  });

  const comprarFretes = useMutation({
    // E106: o servidor confere o valor da compra contra a politica de frete (teto
    // do dono, no banco) e recusa acima dele. O front manda o total que ja mostrou
    // na tela ? a decisao continua no servidor.
    mutationFn: (params: string[] | { orders: string[]; valor: number }) =>
      api(
        "comprarFretes",
        Array.isArray(params)
          ? { orders: params }
          : { orders: params.orders, valor: params.valor },
      ),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["me-carrinho"] });
      queryClient.invalidateQueries({ queryKey: ["me-etiquetas"] });
      toast.success("Fretes comprados com sucesso!");
    },
    onError: (e) => toast.error("Erro na compra: " + e.message),
  });

  // === ETIQUETAS ===
  const gerarEtiquetas = useMutation({
    mutationFn: (orders: string[]) => api("gerarEtiquetas", { orders }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["me-etiquetas"] });
      toast.success("Etiquetas geradas!");
    },
    onError: (e) => toast.error("Erro: " + e.message),
  });

  const imprimirEtiquetas = useMutation({
    mutationFn: (params: { orders: string[]; mode?: string }) =>
      api("imprimirEtiquetas", params),
    onError: (e) => toast.error("Erro: " + e.message),
  });

  const imprimirEtiquetasArquivo = useMutation({
    mutationFn: (id: string) => api("imprimirEtiquetasArquivo", { id }),
    onError: (e) => toast.error("Erro: " + descreverFalha(e, "Buscar o arquivo da etiqueta")),
  });

  const preVisualizarEtiquetas = useMutation({
    mutationFn: (orders: string[]) => api("preVisualizarEtiquetas", { orders }),
    onError: (e) => toast.error("Erro: " + descreverFalha(e, "Gerar a pré-visualização da etiqueta")),
  });

  // === PESQUISA E CANCELAMENTO ===
  const pesquisarEtiqueta = useMutation({
    mutationFn: (params: { status?: string; q?: string; page?: string }) =>
      api("pesquisarEtiqueta", params),
    onError: (e) => toast.error("Erro: " + descreverFalha(e, "Pesquisar a etiqueta")),
  });

  const listarEtiquetas = useQuery({
    queryKey: ["me-etiquetas"],
    queryFn: () => api("listarEtiquetas", { per_page: "50" }),
    enabled: enabled && meAvailable,
    retry: false,
    staleTime: QUERY_STALE_TIME.LOGS,
  });

  const infoEtiqueta = useMutation({
    mutationFn: (id: string) => api("infoEtiqueta", { id }),
    onError: (e) => toast.error("Erro: " + descreverFalha(e, "Consultar a etiqueta")),
  });

  const verificarCancelamento = useMutation({
    mutationFn: (orders: string[]) => api("verificarCancelamento", { orders }),
    onError: (e) => toast.error("Erro: " + descreverFalha(e, "Verificar o cancelamento")),
  });

  const cancelarEtiquetas = useMutation({
    mutationFn: (params: { orders: string[]; description?: string }) =>
      api("cancelarEtiquetas", params),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["me-etiquetas"] });
      toast.success("Etiqueta(s) cancelada(s)!");
    },
    onError: (e) => toast.error("Erro: " + e.message),
  });

  // === RASTREAMENTO ===
  const rastrearEnvios = useMutation({
    mutationFn: (orders: string[]) => api("rastrearEnvios", { orders }),
    onError: (e) => toast.error("Erro: " + e.message),
  });

  // === TRANSPORTADORAS ===
  const listarTransportadoras = useQuery({
    queryKey: ["me-transportadoras"],
    queryFn: () => api("listarTransportadoras"),
    enabled: enabled && meAvailable,
    retry: false,
    staleTime: 10 * 60 * 1000,
  });

  const infoTransportadora = useMutation({
    mutationFn: (id: string) => api("infoTransportadora", { id }),
    onError: (e) => toast.error("Erro: " + descreverFalha(e, "Consultar a transportadora")),
  });

  const listarServicos = useQuery({
    queryKey: ["me-servicos"],
    queryFn: () => api("listarServicos"),
    enabled: enabled && meAvailable,
    retry: false,
    staleTime: 10 * 60 * 1000,
  });

  const infoServico = useMutation({
    mutationFn: (id: string) => api("infoServico", { id }),
    onError: (e) => toast.error("Erro: " + descreverFalha(e, "Consultar o serviço")),
  });

  const listarAgencias = useMutation({
    mutationFn: (params: { company?: string; state?: string; city?: string }) =>
      api("listarAgencias", params),
    onError: (e) => toast.error("Erro: " + descreverFalha(e, "Listar as agências")),
  });

  const infoAgencia = useMutation({
    mutationFn: (id: string) => api("infoAgencia", { id }),
    onError: (e) => toast.error("Erro: " + descreverFalha(e, "Consultar a agência")),
  });

  // === USUÁRIO ===
  const infoUsuario = useQuery({
    queryKey: ["me-usuario"],
    queryFn: () => api("infoUsuario"),
    enabled: enabled && meAvailable,
    retry: false,
    staleTime: QUERY_STALE_TIME.STATIC,
  });

  const enderecosUsuario = useQuery({
    queryKey: ["me-enderecos-usuario"],
    queryFn: () => api("enderecosUsuario"),
    enabled: enabled && meAvailable,
    retry: false,
    staleTime: QUERY_STALE_TIME.STATIC,
  });

  const saldoUsuario = useQuery({
    queryKey: ["me-saldo"],
    queryFn: () => api("saldoUsuario"),
    enabled: enabled && meAvailable,
    retry: false,
    staleTime: QUERY_STALE_TIME.LOGS,
  });

  const inserirSaldo = useMutation({
    mutationFn: (params: Record<string, unknown>) =>
      api("inserirSaldo", params),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["me-saldo"] });
      toast.success("Saldo adicionado!");
    },
    onError: (e) => toast.error("Erro: " + e.message),
  });

  // === LOJAS ===
  const listarLojas = useQuery({
    queryKey: ["me-lojas"],
    queryFn: () => api("listarLojas"),
    enabled: enabled && meAvailable,
    retry: false,
    staleTime: QUERY_STALE_TIME.STATIC,
  });

  const cadastrarLoja = useMutation({
    mutationFn: (params: Record<string, unknown>) =>
      api("cadastrarLoja", params),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["me-lojas"] });
      toast.success("Loja cadastrada!");
    },
    onError: (e) => toast.error("Erro: " + e.message),
  });

  const visualizarLoja = useMutation({
    mutationFn: (id: string) => api("visualizarLoja", { id }),
    onError: (e) => toast.error("Erro: " + descreverFalha(e, "Consultar a loja")),
  });

  const cadastrarEnderecoLoja = useMutation({
    mutationFn: (params: {
      company_id: string;
      address: Record<string, unknown>;
    }) => api("cadastrarEnderecoLoja", params),
    onSuccess: () => toast.success("Endereço cadastrado!"),
    onError: (e) => toast.error("Erro: " + e.message),
  });

  const listarEnderecosLoja = useMutation({
    mutationFn: (company_id: string) =>
      api("listarEnderecosLoja", { company_id }),
    onError: (e) => toast.error("Erro: " + descreverFalha(e, "Listar os endereços da loja")),
  });

  const cadastrarTelefonesLoja = useMutation({
    mutationFn: (params: {
      company_id: string;
      phones: Record<string, unknown>;
    }) => api("cadastrarTelefonesLoja", params),
    onSuccess: () => toast.success("Telefones cadastrados!"),
    onError: (e) => toast.error("Erro: " + e.message),
  });

  const listarTelefonesLoja = useMutation({
    mutationFn: (company_id: string) =>
      api("listarTelefonesLoja", { company_id }),
    onError: (e) => toast.error("Erro: " + descreverFalha(e, "Listar os telefones da loja")),
  });

  return {
    // Status
    meAvailable,
    integracaoAtiva,
    // Cotação
    calcularFrete,
    // Carrinho
    inserirCarrinho,
    inserirLogisticaReversa,
    listarCarrinho,
    exibirItemCarrinho,
    removerItemCarrinho,
    comprarFretes,
    // Etiquetas
    gerarEtiquetas,
    imprimirEtiquetas,
    imprimirEtiquetasArquivo,
    preVisualizarEtiquetas,
    // Pesquisa/Cancelamento
    pesquisarEtiqueta,
    listarEtiquetas,
    infoEtiqueta,
    verificarCancelamento,
    cancelarEtiquetas,
    // Rastreamento
    rastrearEnvios,
    // Transportadoras
    listarTransportadoras,
    infoTransportadora,
    listarServicos,
    infoServico,
    listarAgencias,
    infoAgencia,
    // Usuário
    infoUsuario,
    enderecosUsuario,
    saldoUsuario,
    inserirSaldo,
    // Lojas
    listarLojas,
    cadastrarLoja,
    visualizarLoja,
    cadastrarEnderecoLoja,
    listarEnderecosLoja,
    cadastrarTelefonesLoja,
    listarTelefonesLoja,
  };
}
