import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { supabase } from '@/integrations/supabase/client';
import { useModuloActivo } from '@/hooks/useModuloActivo';
import {
  useCreateClienteLex,
  useClientesLex,
  useCreateConflitoReviewLex,
  usePesquisarConflitosLex,
  type PotencialConflito,
} from '../hooks/useClientesLex';
import { useCreateProcesso } from '../hooks/useProcessos';
import { useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { toast } from 'sonner';

const tipos = [
  { value: 'civel', label: 'Cível' },
  { value: 'penal', label: 'Penal' },
  { value: 'administrativo', label: 'Administrativo' },
  { value: 'laboral', label: 'Laboral' },
  { value: 'outro', label: 'Outro' },
];

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

function getCreateErrorMessage(error: unknown): string {
  if (typeof error === 'object' && error !== null && 'code' in error) {
    const code = String(error.code ?? '');
    const messages: Record<string, string> = {
      '42501': 'Sem permissões para criar o dossier, cliente ou revisão de conflitos neste workspace.',
      '23503': 'Uma das referências do dossier ou do cliente não pertence a este workspace.',
      '23505': 'Já existe um registo com os mesmos dados. Reveja o NIF e tente novamente.',
      '23514': 'A revisão de conflitos não autoriza a criação do dossier.',
      '22023': 'Os dados introduzidos não são válidos.',
    };
    if (messages[code]) return messages[code];
    const message = 'message' in error && typeof error.message === 'string'
      ? error.message.replace(/\\s+/g, ' ').trim().slice(0, 180)
      : '';
    return message ? `Erro da base de dados (${code || 'sem código'}): ${message}` : `Erro da base de dados (${code || 'sem código'}).`;
  }
  if (error instanceof Error) return error.message;
  return 'Ocorreu um erro inesperado. Consulte os registos da aplicação.';
}

type Decisao = 'sem_correspondencia' | 'revisto_sem_impedimento' | 'impedimento' | '';

export function ProcessoNovoDialog({ open, onOpenChange }: Props) {
  const { workspace } = useModuloActivo();
  const queryClient = useQueryClient();
  const { data: clientes = [], isLoading: clientesLoading } = useClientesLex();
  const [titulo, setTitulo] = useState('');
  const [tipo, setTipo] = useState('civel');
  const [tribunal, setTribunal] = useState('');
  const [clienteModo, setClienteModo] = useState<'existente' | 'novo'>('novo');
  const [clienteId, setClienteId] = useState('');
  const [clienteNome, setClienteNome] = useState('');
  const [clienteTipo, setClienteTipo] = useState<'person' | 'organization'>('person');
  const [clienteNif, setClienteNif] = useState('');
  const [clienteContacto, setClienteContacto] = useState('');
  const [clienteEmail, setClienteEmail] = useState('');
  const [termo, setTermo] = useState('');
  const [resultados, setResultados] = useState<PotencialConflito[] | null>(null);
  const [decisao, setDecisao] = useState<Decisao>('');
  const [nota, setNota] = useState('');
  const pesquisar = usePesquisarConflitosLex();
  const criarRevisao = useCreateConflitoReviewLex();
  const criarCliente = useCreateClienteLex();
  const create = useCreateProcesso();

  const nomeParaRevisao = clienteModo === 'novo'
    ? clienteNome.trim()
    : clientes.find(cliente => cliente.id === clienteId)?.nome ?? '';
  const nifParaRevisao = clienteModo === 'novo'
    ? clienteNif.trim()
    : clientes.find(cliente => cliente.id === clienteId)?.nif ?? '';
  const termoActual = nifParaRevisao || nomeParaRevisao;

  const handleSearch = async () => {
    if (termoActual.trim().length < 2) {
      toast.error('Indique o nome ou NIF do cliente antes de verificar conflitos.');
      return;
    }
    try {
      const byName = nomeParaRevisao.trim().length >= 2
        ? await pesquisar.mutateAsync(nomeParaRevisao.trim())
        : [];
      const byNif = nifParaRevisao.trim().length >= 2
        ? await pesquisar.mutateAsync(nifParaRevisao.trim())
        : [];
      const unique = new Map<string, PotencialConflito>();
      for (const item of [...byName, ...byNif]) unique.set(`${item.tipo}:${item.id}`, item);
      const found = [...unique.values()];
      setTermo(termoActual.trim());
      setResultados(found);
      setDecisao(found.length === 0 ? 'sem_correspondencia' : '');
    } catch (error) {
      setResultados(null);
      setDecisao('');
      toast.error('Não foi possível pesquisar conflitos', { description: getCreateErrorMessage(error) });
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!titulo.trim() || resultados === null || !decisao || decisao === 'impedimento') return;
    if (clienteModo === 'existente' && !clienteId) {
      toast.error('Seleccione um cliente ou escolha criar um novo cliente.');
      return;
    }
    if (clienteModo === 'novo' && !clienteNome.trim()) {
      toast.error('Indique o nome do novo cliente.');
      return;
    }
    if (!workspace?.id) {
      toast.error('Não existe um workspace activo.');
      return;
    }

    try {
      const verificacaoConflitoId = await criarRevisao.mutateAsync({
        termo, resultados, decisao, nota,
      });

      let cliente = clientes.find(item => item.id === clienteId);
      if (clienteModo === 'novo') {
        const created = await criarCliente.mutateAsync({
          nome: clienteNome.trim(),
          entity_type: clienteTipo,
          nif: clienteNif,
          contacto: clienteContacto,
          email: clienteEmail,
        });
        cliente = {
          id: created.cliente_id,
          nome: clienteNome.trim(),
          nif: clienteNif.trim() || null,
          contacto: clienteContacto.trim() || null,
          email: clienteEmail.trim() || null,
          notas: null,
          core_entity_id: created.core_entity_id,
          entity_type: clienteTipo,
        };
      }
      if (!cliente) throw new Error('Não foi possível identificar o cliente seleccionado ou criado.');

      const processo = await create.mutateAsync({
        titulo: titulo.trim(),
        tipo,
        tribunal: tribunal.trim() || null,
        verificacao_conflito_id: verificacaoConflitoId,
      });

      const { error: parteError } = await supabase.from('juridico_partes').insert({
        processo_id: processo.id,
        workspace_id: workspace.id,
        tipo: 'cliente',
        nome: cliente.nome,
        nif: cliente.nif,
        contacto: cliente.contacto,
        cliente_id: cliente.id,
        core_entity_id: cliente.core_entity_id,
      });
      if (parteError) {
        console.error('[Lex] Dossier criado, mas falhou a associação do cliente:', parteError);
        toast.error('O dossier foi criado, mas não foi possível associar o cliente.', {
          description: getCreateErrorMessage(parteError),
          duration: 10000,
        });
        onOpenChange(false);
        return;
      }

      await queryClient.invalidateQueries({ queryKey: ['juridico_partes', processo.id] });
      toast.success('Dossier criado com o cliente associado');
      setTitulo('');
      setTipo('civel');
      setTribunal('');
      setClienteModo('novo');
      setClienteId('');
      setClienteNome('');
      setClienteTipo('person');
      setClienteNif('');
      setClienteContacto('');
      setClienteEmail('');
      setTermo('');
      setResultados(null);
      setDecisao('');
      setNota('');
      onOpenChange(false);
    } catch (error) {
      console.error('[Lex] Falha ao criar processo/dossier:', error);
      toast.error('Não foi possível concluir a criação do dossier', {
        description: getCreateErrorMessage(error),
        duration: 10000,
      });
    }
  };

  const busy = pesquisar.isPending || criarRevisao.isPending || criarCliente.isPending || create.isPending;
  const reviewAllowsCreate = resultados !== null && !!decisao && decisao !== 'impedimento';
  const clientValid = clienteModo === 'novo' ? !!clienteNome.trim() : !!clienteId;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-xl max-h-[85vh] overflow-y-auto">
        <DialogHeader><DialogTitle>Novo dossier jurídico</DialogTitle></DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="titulo">Título do dossier *</Label>
            <Input id="titulo" required value={titulo} onChange={(e) => setTitulo(e.target.value)} placeholder="Ex.: Acção de despejo — Rua X" />
          </div>
          <div className="space-y-2">
            <Label>Natureza do processo</Label>
            <Select value={tipo} onValueChange={setTipo}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                {tipos.map(({ value, label }) => <SelectItem key={value} value={value}>{label}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-2">
            <Label htmlFor="tribunal">Tribunal</Label>
            <Input id="tribunal" value={tribunal} onChange={(e) => setTribunal(e.target.value)} placeholder="Ex.: Tribunal Judicial da Comarca de Lisboa" />
          </div>

          <section className="space-y-3 rounded-md border p-3">
            <div>
              <h3 className="font-medium">Cliente *</h3>
              <p className="text-sm text-muted-foreground">Seleccione um cliente existente ou crie uma nova ficha sem sair deste formulário.</p>
            </div>
            <Select value={clienteModo === 'novo' ? '__novo__' : clienteId} onValueChange={value => {
              if (value === '__novo__') {
                setClienteModo('novo');
                setClienteId('');
              } else {
                setClienteModo('existente');
                setClienteId(value);
              }
              setResultados(null);
              setDecisao('');
            }}>
              <SelectTrigger><SelectValue placeholder="Seleccione o cliente" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="__novo__">+ Criar novo cliente</SelectItem>
                {clientes.map(cliente => <SelectItem key={cliente.id} value={cliente.id}>{cliente.nome}{cliente.nif ? ` — ${cliente.nif}` : ''}</SelectItem>)}
              </SelectContent>
            </Select>
            {clienteModo === 'novo' ? (
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1 sm:col-span-2">
                  <Label htmlFor="novo-cliente-nome">Nome / denominação *</Label>
                  <Input id="novo-cliente-nome" required value={clienteNome} onChange={e => { setClienteNome(e.target.value); setResultados(null); setDecisao(''); }} />
                </div>
                <div className="space-y-1">
                  <Label htmlFor="novo-cliente-tipo">Tipo *</Label>
                  <Select value={clienteTipo} onValueChange={value => { setClienteTipo(value as 'person' | 'organization'); setResultados(null); setDecisao(''); }}>
                    <SelectTrigger id="novo-cliente-tipo"><SelectValue /></SelectTrigger>
                    <SelectContent><SelectItem value="person">Pessoa</SelectItem><SelectItem value="organization">Organização</SelectItem></SelectContent>
                  </Select>
                </div>
                <div className="space-y-1"><Label htmlFor="novo-cliente-nif">NIF</Label><Input id="novo-cliente-nif" value={clienteNif} onChange={e => { setClienteNif(e.target.value); setResultados(null); setDecisao(''); }} /></div>
                <div className="space-y-1"><Label htmlFor="novo-cliente-contacto">Contacto</Label><Input id="novo-cliente-contacto" value={clienteContacto} onChange={e => setClienteContacto(e.target.value)} /></div>
                <div className="space-y-1"><Label htmlFor="novo-cliente-email">E-mail</Label><Input id="novo-cliente-email" type="email" value={clienteEmail} onChange={e => setClienteEmail(e.target.value)} /></div>
              </div>
            ) : clientesLoading ? (
              <p className="text-sm text-muted-foreground">A carregar clientes…</p>
            ) : null}
          </section>

          <section className="space-y-3 rounded-md border p-3">
            <div>
              <h3 className="font-medium">Verificação prévia de conflitos de interesses *</h3>
              <p className="text-sm text-muted-foreground">A pesquisa é feita pelo nome e, quando indicado, também pelo NIF. A criação só prossegue depois da revisão humana das correspondências encontradas.</p>
            </div>
            <Button type="button" variant="outline" onClick={handleSearch} disabled={!clientValid || pesquisar.isPending || termoActual.trim().length < 2}>
              {pesquisar.isPending ? 'A pesquisar…' : 'Verificar conflitos'}
            </Button>
            {resultados !== null && (
              <div className="space-y-3">
                <p className="text-sm font-medium">{resultados.length === 0 ? 'Não foram encontradas correspondências.' : `${resultados.length} possível(is) correspondência(s).`}</p>
                {resultados.map(item => (
                  <div key={item.tipo + item.id} className="rounded border p-2 text-sm">
                    <p className="font-medium">{item.nome} <span className="font-normal text-muted-foreground">({item.tipo === 'cliente' ? 'Cliente' : item.tipo === 'parte' ? 'Parte' : 'Entidade'})</span></p>
                    {item.nif && <p className="text-muted-foreground">NIF: {item.nif}</p>}
                    {item.processo_titulo && <p className="text-muted-foreground">Processo: {item.processo_titulo}</p>}
                  </div>
                ))}
                {resultados.length > 0 && (
                  <div className="space-y-2">
                    <Label>Decisão da revisão humana *</Label>
                    <Select value={decisao} onValueChange={value => setDecisao(value as Decisao)}>
                      <SelectTrigger><SelectValue placeholder="Seleccione a decisão" /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="revisto_sem_impedimento">Correspondências revistas — sem impedimento</SelectItem>
                        <SelectItem value="impedimento">Impedimento identificado</SelectItem>
                      </SelectContent>
                    </Select>
                    <Label htmlFor="nota-revisao">Nota da revisão (opcional)</Label>
                    <Textarea id="nota-revisao" value={nota} onChange={e => setNota(e.target.value)} placeholder="Registe a fundamentação da decisão." />
                  </div>
                )}
                {decisao === 'impedimento' && <p role="alert" className="text-sm text-destructive">Foi identificado um impedimento. Não é possível criar este dossier.</p>}
                {resultados.length === 0 && <p className="text-sm text-muted-foreground">A ausência de correspondências fica registada automaticamente como resultado da pesquisa.</p>}
              </div>
            )}
          </section>

          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>Cancelar</Button>
            <Button type="submit" disabled={!titulo.trim() || !clientValid || !reviewAllowsCreate || busy}>
              {busy ? 'A criar dossier e cliente…' : 'Criar dossier'}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
