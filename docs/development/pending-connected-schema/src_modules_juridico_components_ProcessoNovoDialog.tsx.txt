import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useCreateProcesso } from '../hooks/useProcessos';
import { useCreateConflitoReviewLex, usePesquisarConflitosLex, type PotencialConflito } from '../hooks/useClientesLex';
import { useState } from 'react';
import { toast } from 'sonner';

const tiposDossier = [
  { value: 'processo_judicial_administrativo', label: 'Processo judicial ou administrativo' },
  { value: 'contrato', label: 'Contrato' },
  { value: 'parecer_consulta', label: 'Parecer ou consulta jurídica' },
  { value: 'investigacao_averiguacao', label: 'Investigação interna ou averiguação' },
  { value: 'due_diligence', label: 'Due diligence' },
  { value: 'conformidade_regulatoria', label: 'Matéria de conformidade/regulatória' },
  { value: 'outro', label: 'Outro assunto jurídico' },
];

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
      '42501': 'Sem permissões para criar processos ou a revisão pertence a outro utilizador.',
      '23503': 'A revisão de conflitos não existe neste workspace.',
      '23505': 'Esta revisão já foi utilizada noutro processo.',
      '23514': 'A revisão de conflitos não autoriza a criação do processo.',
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

export function ProcessoNovoDialog({ open, onOpenChange }: Props) {
  const [titulo, setTitulo] = useState('');
  const [tipoDossier, setTipoDossier] = useState('processo_judicial_administrativo');
  const [tipo, setTipo] = useState('civel');
  const [tribunal, setTribunal] = useState('');
  const [termo, setTermo] = useState('');
  const [resultados, setResultados] = useState<PotencialConflito[] | null>(null);
  const [decisao, setDecisao] = useState<'sem_correspondencia' | 'revisto_sem_impedimento' | 'impedimento' | ''>('');
  const [nota, setNota] = useState('');
  const pesquisar = usePesquisarConflitosLex();
  const criarRevisao = useCreateConflitoReviewLex();
  const create = useCreateProcesso();

  const handleSearch = async () => {
    try {
      const found = await pesquisar.mutateAsync(termo);
      setResultados(found);
      setDecisao(found.length === 0 ? 'sem_correspondencia' : '');
    } catch (error) {
      toast.error('Não foi possível pesquisar conflitos', { description: getCreateErrorMessage(error) });
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!titulo.trim() || resultados === null || !decisao || decisao === 'impedimento') return;
    try {
      const verificacaoConflitoId = await criarRevisao.mutateAsync({
        termo, resultados, decisao, nota,
      });
      await create.mutateAsync({
        titulo: titulo.trim(),
        tipo_dossier: tipoDossier,
        tipo: tipoDossier === 'processo_judicial_administrativo' ? tipo : null,
        tribunal: tribunal || null,
        verificacao_conflito_id: verificacaoConflitoId,
      });
      toast.success('Dossier criado');
      setTitulo('');
      setTipoDossier('processo_judicial_administrativo');
      setTipo('civel');
      setTribunal('');
      setTermo('');
      setResultados(null);
      setDecisao('');
      setNota('');
      onOpenChange(false);
    } catch (error) {
      console.error('[Lex] Falha ao criar processo:', error);
      toast.error('Não foi possível criar o dossier', {
        description: getCreateErrorMessage(error),
        duration: 8000,
      });
    }
  };

  const busy = pesquisar.isPending || criarRevisao.isPending || create.isPending;
  const reviewAllowsCreate = resultados !== null && !!decisao && decisao !== 'impedimento';

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg max-h-[85vh] overflow-y-auto">
        <DialogHeader><DialogTitle>Novo dossier jurídico</DialogTitle></DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="titulo">Título *</Label>
            <Input id="titulo" value={titulo} onChange={(e) => setTitulo(e.target.value)} placeholder="Ex.: Acção de despejo — Rua X" />
          </div>
          <div className="space-y-2">
            <Label htmlFor="tipo-dossier">Tipo de dossier *</Label>
            <Select value={tipoDossier} onValueChange={(value) => { setTipoDossier(value); if (value !== 'processo_judicial_administrativo') { setTipo('civel'); setTribunal(''); } }}>
              <SelectTrigger id="tipo-dossier"><SelectValue /></SelectTrigger>
              <SelectContent>
                {tiposDossier.map(({ value, label }) => <SelectItem key={value} value={value}>{label}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          {tipoDossier === 'processo_judicial_administrativo' && <div className="space-y-2">
            <Label htmlFor="natureza-processo">Natureza do processo</Label>
            <Select value={tipo} onValueChange={setTipo}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                {tipos.map(({ value, label }) => <SelectItem key={value} value={value}>{label}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>}
          {tipoDossier === 'processo_judicial_administrativo' && <div className="space-y-2">
            <Label htmlFor="tribunal">Tribunal</Label>
            <Input id="tribunal" value={tribunal} onChange={(e) => setTribunal(e.target.value)} placeholder="Ex.: Tribunal Judicial da Comarca de Lisboa" />
          </div>}

          <section className="space-y-3 rounded-md border p-3">
            <div>
              <h3 className="font-medium">Verificação prévia de conflitos de interesses *</h3>
              <p className="text-sm text-muted-foreground">Pesquise pelo nome ou NIF do cliente/parte antes de abrir o dossier.</p>
            </div>
            <div className="flex gap-2">
              <Input value={termo} onChange={(e) => { setTermo(e.target.value); setResultados(null); setDecisao(''); }} placeholder="Nome ou NIF" />
              <Button type="button" variant="outline" onClick={handleSearch} disabled={termo.trim().length < 2 || pesquisar.isPending}>
                {pesquisar.isPending ? 'A pesquisar…' : 'Pesquisar'}
              </Button>
            </div>
            {resultados !== null && (
              <div className="space-y-3">
                <p className="text-sm font-medium">{resultados.length === 0 ? 'Não foram encontradas correspondências.' : `${resultados.length} possível(is) correspondência(s).`}</p>
                {resultados.map((item) => (
                  <div key={item.tipo + item.id} className="rounded border p-2 text-sm">
                    <p className="font-medium">{item.nome} <span className="font-normal text-muted-foreground">({item.tipo === 'cliente' ? 'Cliente' : 'Parte'})</span></p>
                    {item.nif && <p className="text-muted-foreground">NIF: {item.nif}</p>}
                    {item.processo_titulo && <p className="text-muted-foreground">Processo: {item.processo_titulo}</p>}
                  </div>
                ))}
                <div className="space-y-2">
                  <Label>Decisão da revisão humana *</Label>
                  <Select value={decisao} onValueChange={(v) => setDecisao(v as typeof decisao)}>
                    <SelectTrigger><SelectValue placeholder="Seleccione a decisão" /></SelectTrigger>
                    <SelectContent>
                      {resultados.length === 0
                        ? <SelectItem value="sem_correspondencia">Sem correspondências</SelectItem>
                        : <>
                            <SelectItem value="revisto_sem_impedimento">Correspondências revistas — sem impedimento</SelectItem>
                            <SelectItem value="impedimento">Impedimento identificado</SelectItem>
                          </>}
                    </SelectContent>
                  </Select>
                </div>
                {resultados.length > 0 && (
                  <div className="space-y-2">
                    <Label htmlFor="nota-revisao">Nota da revisão</Label>
                    <Textarea id="nota-revisao" value={nota} onChange={(e) => setNota(e.target.value)} placeholder="Registe a fundamentação da decisão (opcional)." />
                  </div>
                )}
                {decisao === 'impedimento' && <p role="alert" className="text-sm text-destructive">Foi identificado um impedimento. Não é possível criar este dossier.</p>}
              </div>
            )}
          </section>

          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>Cancelar</Button>
            <Button type="submit" disabled={!titulo.trim() || !reviewAllowsCreate || busy}>
              {busy ? 'A criar…' : 'Criar processo'}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
