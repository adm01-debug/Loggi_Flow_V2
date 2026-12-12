export interface EnderecoCep {
  rua?: string;
  bairro?: string;
  cidade?: string;
  uf?: string;
  cep: string;
}

export async function buscarViaCep(cep: string): Promise<EnderecoCep | null> {
  const resposta = await fetch(`https://viacep.com.br/ws/${cep}/json/`);
  if (!resposta.ok) return null;
  const dados = await resposta.json();
  if (!dados || dados.erro) return null;
  return {
    rua: dados.logradouro || undefined,
    bairro: dados.bairro || undefined,
    cidade: dados.localidade || undefined,
    uf: dados.uf || undefined,
    cep,
  };
}

export async function buscarBrasilApi(cep: string): Promise<EnderecoCep | null> {
  const resposta = await fetch(`https://brasilapi.com.br/api/cep/v1/${cep}`);
  if (!resposta.ok) return null;
  const dados = await resposta.json();
  if (!dados || !dados.city) return null;
  return {
    rua: dados.street || undefined,
    bairro: dados.neighborhood || undefined,
    cidade: dados.city || undefined,
    uf: dados.state || undefined,
    cep,
  };
}

export async function buscarEnderecoPorCep(
  cep: string,
): Promise<EnderecoCep | null> {
  const viaCep = await buscarViaCep(cep).catch(() => null);
  if (viaCep) return viaCep;
  return buscarBrasilApi(cep).catch(() => null);
}
