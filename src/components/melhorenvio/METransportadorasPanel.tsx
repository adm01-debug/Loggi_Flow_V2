import { useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { useMelhorEnvio } from "@/hooks/logistics/useMelhorEnvio";
import { Truck, Loader2, MapPin, Building2, Info } from 'lucide-react';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { ResponsiveTable, type ResponsiveColumn } from '@/components/common/ResponsiveTable';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { TableSkeleton } from '@/components/ui/skeletons';
import { EmptyState } from '@/components/common/EmptyState';
import { MEErrorState } from './MEErrorState';
import { MEDetailDialog } from './MEDetailDialog';
import type { MECompany, MEService, MEAgency } from './types';

export function METransportadorasPanel() {
  const { listarTransportadoras, listarServicos, listarAgencias, infoTransportadora, infoServico, infoAgencia } = useMelhorEnvio();
  const [agencyState, setAgencyState] = useState('');
  const [agencyCity, setAgencyCity] = useState('');
  const [agencyCompany, setAgencyCompany] = useState('');
  const [agencies, setAgencies] = useState<MEAgency[]>([]);
  const [detail, setDetail] = useState<Record<string, unknown> | null>(null);
  const [detailTitle, setDetailTitle] = useState('Detalhes');

  const companies: MECompany[] = Array.isArray(listarTransportadoras.data) ? listarTransportadoras.data as MECompany[] : [];
  const services: MEService[] = Array.isArray(listarServicos.data) ? listarServicos.data as MEService[] : [];

  const handleSearchAgencies = () => {
    const params: Record<string, string> = {};
    if (agencyCompany) params.company = agencyCompany;
    if (agencyState) params.state = agencyState;
    if (agencyCity) params.city = agencyCity;
    listarAgencias.mutate(params, {
      onSuccess: (data) => {
        const d = data as Record<string, unknown>;
        const list: MEAgency[] = (() => {
          if (Array.isArray(d?.data)) return d.data as MEAgency[];
          if (Array.isArray(data)) return data as MEAgency[];
          return [];
        })();
        setAgencies(list);
      },
    });
  };

  const showDetail = (id: string, type: 'transportadora' | 'servico' | 'agencia') => {
    const titleMap = { transportadora: 'Transportadora', servico: 'Serviço', agencia: 'Agência' };
    setDetailTitle(`Detalhes - ${titleMap[type]}`);
    let fn = infoAgencia;
    if (type === 'transportadora') fn = infoTransportadora;
    else if (type === 'servico') fn = infoServico;
    fn.mutate(id, { onSuccess: (data) => setDetail(data as Record<string, unknown>) });
  };


  const UF_LIST = ['AC','AL','AM','AP','BA','CE','DF','ES','GO','MA','MG','MS','MT','PA','PB','PE','PI','PR','RJ','RN','RO','RR','RS','SC','SE','SP','TO'];

  const colunasTransportadoras = (onDetail: (id: string) => void): ResponsiveColumn<MECompany>[] => [
    { key: 'id', header: 'ID', priority: 3, mobileLabel: 'ID', render: (r) => r.id },
    { key: 'nome', header: 'Nome', priority: 1, className: 'font-medium', render: (c) => c.name },
    {
      key: 'imagem', header: 'Imagem', priority: 3, mobileLabel: 'Imagem',
      render: (c) => (c.picture ? <img src={c.picture} alt={c.name} loading="lazy" className="h-8" /> : '-'),
    },
    {
      key: 'acoes', header: '', className: 'w-10', headClassName: 'w-10',
      render: (c) => (
        <Button variant="ghost" size="icon" aria-label={`Detalhes de ${c.name}`} onClick={() => onDetail(String(c.id))}>
          <Info className="w-4 h-4" />
        </Button>
      ),
    },
  ];

  const colunasServicos = (onDetail: (id: string) => void): ResponsiveColumn<MEService>[] => [
    { key: 'id', header: 'ID', priority: 3, mobileLabel: 'ID', render: (r) => r.id },
    { key: 'nome', header: 'Nome', priority: 1, className: 'font-medium', render: (s) => s.name },
    { key: 'transportadora', header: 'Transportadora', priority: 2, mobileLabel: 'Transportadora', render: (s) => s.company?.name || '-' },
    {
      key: 'tipo', header: 'Tipo', priority: 2, mobileLabel: 'Tipo',
      render: (s) => <Badge variant="outline">{s.type || '-'}</Badge>,
    },
    {
      key: 'acoes', header: '', className: 'w-10', headClassName: 'w-10',
      render: (s) => (
        <Button variant="ghost" size="icon" aria-label={`Detalhes de ${s.name}`} onClick={() => onDetail(String(s.id))}>
          <Info className="w-4 h-4" />
        </Button>
      ),
    },
  ];

  const colunasAgencias = (onDetail: (id: string) => void): ResponsiveColumn<MEAgency>[] => [
    { key: 'id', header: 'ID', priority: 3, mobileLabel: 'ID', render: (r) => r.id },
    { key: 'nome', header: 'Nome', priority: 1, className: 'font-medium', render: (a) => a.name },
    { key: 'endereco', header: 'Endereço', priority: 2, mobileLabel: 'Endereço', className: 'text-xs', render: (a) => a.address || '-' },
    { key: 'cidade', header: 'Cidade', priority: 2, mobileLabel: 'Cidade', render: (a) => a.city || '-' },
    {
      key: 'acoes', header: '', className: 'w-10', headClassName: 'w-10',
      render: (a) => (
        <Button variant="ghost" size="icon" aria-label={`Detalhes de ${a.name}`} onClick={() => onDetail(String(a.id))}>
          <Info className="w-4 h-4" />
        </Button>
      ),
    },
  ];

  return (
    <Tabs defaultValue="transportadoras" className="space-y-4">
      <TabsList>
        <TabsTrigger value="transportadoras"><Truck className="w-4 h-4 mr-1" />Transportadoras</TabsTrigger>
        <TabsTrigger value="servicos"><Building2 className="w-4 h-4 mr-1" />Serviços</TabsTrigger>
        <TabsTrigger value="agencias"><MapPin className="w-4 h-4 mr-1" />Agências</TabsTrigger>
      </TabsList>

      <TabsContent value="transportadoras">
        <Card>
          <CardHeader><CardTitle>Transportadoras Disponíveis</CardTitle></CardHeader>
          <CardContent>
            {(() => {
              if (listarTransportadoras.isLoading) return <TableSkeleton rows={5} columns={4} />;
              if (listarTransportadoras.isError) return <MEErrorState onRetry={() => listarTransportadoras.refetch()} />;
              if (companies.length === 0) return <EmptyState variant="delivery" title="Nenhuma transportadora" size="sm" />;
              return (
                <ResponsiveTable
                  data={companies}
                  columns={colunasTransportadoras((id) => showDetail(id, 'transportadora'))}
                  keyExtractor={(c) => String(c.id)}
                  ariaLabel="Transportadoras do Melhor Envio"
                />
              );
            })()}
          </CardContent>
        </Card>

      </TabsContent>

      <TabsContent value="servicos">
        <Card>
          <CardHeader><CardTitle>Serviços de Envio</CardTitle></CardHeader>
          <CardContent>
            {(() => {
              if (listarServicos.isLoading) return <TableSkeleton rows={5} columns={5} />;
              if (listarServicos.isError) return <MEErrorState onRetry={() => listarServicos.refetch()} />;
              if (services.length === 0) return <EmptyState variant="default" title="Nenhum serviço" size="sm" />;
              return (
                <ResponsiveTable
                  data={services}
                  columns={colunasServicos((id) => showDetail(id, 'servico'))}
                  keyExtractor={(s) => String(s.id)}
                  ariaLabel="Serviços de envio do Melhor Envio"
                />
              );
            })()}
          </CardContent>
        </Card>
      </TabsContent>

      <TabsContent value="agencias">
        <Card>
          <CardHeader><CardTitle>Buscar Agências / Pontos de Postagem</CardTitle></CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <Label htmlFor="m-e-transportadoras-panel-transportadora-id">Transportadora (ID)</Label>
                <Input id="m-e-transportadoras-panel-transportadora-id" placeholder="Ex: 1" value={agencyCompany} onChange={(e) => setAgencyCompany(e.target.value)} />
              </div>
              <div>
                <Label htmlFor="m-e-transportadoras-panel-estado">Estado</Label>
                <Select value={agencyState} onValueChange={setAgencyState}>
                  <SelectTrigger id="m-e-transportadoras-panel-estado"><SelectValue placeholder="Selecione" /></SelectTrigger>
                  <SelectContent>
                    {UF_LIST.map(uf => <SelectItem key={uf} value={uf}>{uf}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label htmlFor="m-e-transportadoras-panel-cidade">Cidade</Label>
                <Input id="m-e-transportadoras-panel-cidade" placeholder="Ex: São Paulo" value={agencyCity} onChange={(e) => setAgencyCity(e.target.value)} />
              </div>
            </div>
            <Button onClick={handleSearchAgencies} disabled={listarAgencias.isPending}>
              {listarAgencias.isPending ? <Loader2 className="w-4 h-4 mr-1 animate-spin" /> : <MapPin className="w-4 h-4 mr-1" />}
              Buscar Agências
            </Button>

            {agencies.length > 0 && (
              <ResponsiveTable
                data={agencies}
                columns={colunasAgencias((id) => showDetail(id, 'agencia'))}
                keyExtractor={(a) => String(a.id)}
                ariaLabel="Agências do Melhor Envio"
              />
            )}
          </CardContent>
        </Card>
      </TabsContent>

      <MEDetailDialog
        open={!!detail}
        onOpenChange={() => setDetail(null)}
        title={detailTitle}
        data={detail}
      />
    </Tabs>
  );
}
