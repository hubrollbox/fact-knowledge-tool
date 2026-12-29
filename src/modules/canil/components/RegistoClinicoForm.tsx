import { useEffect, useState } from 'react';
import { format } from 'date-fns';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { useCreateRegistoClinico, useUpdateRegistoClinico } from '../hooks/useClinico';
import { toast } from '@/hooks/use-toast';
import type { RegistoClinico } from '../types/canil';

interface Props {
  animalId: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  record?: RegistoClinico | null;
}

export function RegistoClinicoForm({ animalId, open, onOpenChange, record = null }: Props) {
  const create = useCreateRegistoClinico();
  const update = useUpdateRegistoClinico();
  const [tipo, setTipo] = useState('vacina');
  const [descricao, setDescricao] = useState('');
  const [dataRegisto, setDataRegisto] = useState(format(new Date(), 'yyyy-MM-dd'));
  const [dataProxima, setDataProxima] = useState('');
  const [produto, setProduto] = useState('');
  const [veterinario, setVeterinario] = useState('');
  const [custo, setCusto] = useState('');
  const [estadoAcompanhamento, setEstadoAcompanhamento] = useState('pending');
  const [dataConclusao, setDataConclusao] = useState('');

  useEffect(() => {
    if (!open) return;
    setTipo(record?.tipo ?? 'vacina');
    setDescricao(record?.descricao ?? '');
    setDataRegisto(record?.data_registo ?? format(new Date(), 'yyyy-MM-dd'));
    setDataProxima(record?.data_proxima ?? '');
    setProduto(record?.produto ?? '');
    setVeterinario(record?.veterinario ?? '');
    setCusto(record?.custo == null ? '' : String(record.custo));
    setEstadoAcompanhamento(record?.estado_acompanhamento ?? 'pending');
    setDataConclusao(record?.data_conclusao ?? '');
  }, [open, record]);

  const reset = () => {
    setTipo('vacina');
    setDescricao('');
    setDataRegisto(format(new Date(), 'yyyy-MM-dd'));
    setDataProxima('');
    setProduto('');
    setVeterinario('');
    setCusto('');
    setEstadoAcompanhamento('pending');
    setDataConclusao('');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!dataRegisto) {
      toast({ title: 'Indique a data do registo', variant: 'destructive' });
      return;
    }
    if (dataProxima && dataProxima < dataRegisto) {
      toast({ title: 'Data prevista inválida', description: 'A próxima data não pode anteceder a data do registo.', variant: 'destructive' });
      return;
    }
    if (custo.trim() && (!Number.isFinite(Number(custo)) || Number(custo) < 0)) {
      toast({ title: 'Custo inválido', description: 'Indique um valor numérico igual ou superior a zero.', variant: 'destructive' });
      return;
    }
    if (estadoAcompanhamento === 'completed' && !dataConclusao) {
      toast({ title: 'Indique a data de conclusão do acompanhamento', variant: 'destructive' });
      return;
    }
    if (estadoAcompanhamento === 'completed' && dataConclusao < dataRegisto) {
      toast({ title: 'Data de conclusão inválida', description: 'A conclusão não pode anteceder a data do registo.', variant: 'destructive' });
      return;
    }
    const payload = {
      tipo,
      descricao: descricao.trim() || null,
      data_registo: dataRegisto,
      data_proxima: dataProxima || null,
      produto: produto.trim() || null,
      veterinario: veterinario.trim() || null,
      custo: custo ? Number(custo) : null,
      estado_acompanhamento: estadoAcompanhamento,
      data_conclusao: estadoAcompanhamento === 'completed' ? dataConclusao : null,
    };
    try {
      if (record) {
        await update.mutateAsync({ id: record.id, ...payload });
        toast({ title: 'Registo clínico actualizado' });
      } else {
        await create.mutateAsync({ animal_id: animalId, ...payload });
        toast({ title: 'Registo adicionado' });
      }
      reset();
      onOpenChange(false);
    } catch (err: unknown) {
      toast({
        title: 'Erro',
        description: err instanceof Error ? err.message : 'Não foi possível guardar',
        variant: 'destructive',
      });
    }
  };

  const isPending = create.isPending || update.isPending;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[85vh] max-w-lg overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{record ? 'Editar registo clínico' : 'Novo registo clínico'}</DialogTitle>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-2">
            <Label>Tipo</Label>
            <Select value={tipo} onValueChange={setTipo}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="vacina">Vacina</SelectItem>
                <SelectItem value="desparasitacao">Desparasitação</SelectItem>
                <SelectItem value="consulta">Consulta</SelectItem>
                <SelectItem value="tratamento">Tratamento</SelectItem>
                <SelectItem value="cirurgia">Cirurgia</SelectItem>
                <SelectItem value="outro">Outro</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-2">
            <Label>Descrição</Label>
            <Textarea value={descricao} onChange={(e) => setDescricao(e.target.value)} rows={2} maxLength={5000} />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-2">
              <Label>Data do registo</Label>
              <Input type="date" value={dataRegisto} onChange={(e) => setDataRegisto(e.target.value)} required />
            </div>
            <div className="space-y-2">
              <Label>Próxima data prevista</Label>
              <Input type="date" value={dataProxima} onChange={(e) => setDataProxima(e.target.value)} />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-2">
              <Label>Produto</Label>
              <Input value={produto} onChange={(e) => setProduto(e.target.value)} maxLength={200} />
            </div>
            <div className="space-y-2">
              <Label>Veterinário</Label>
              <Input value={veterinario} onChange={(e) => setVeterinario(e.target.value)} maxLength={200} />
            </div>
          </div>

          <div className="space-y-2">
            <Label>Custo (€)</Label>
            <Input type="number" step="0.01" min="0" value={custo} onChange={(e) => setCusto(e.target.value)} />
          </div>

          <div className="space-y-2">
            <Label>Estado do acompanhamento</Label>
            <Select value={estadoAcompanhamento} onValueChange={(value) => { setEstadoAcompanhamento(value); if (value !== 'completed') setDataConclusao(''); if (value === 'completed' && !dataConclusao) setDataConclusao(format(new Date(), 'yyyy-MM-dd')); }}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="pending">Pendente</SelectItem>
                <SelectItem value="completed">Concluído</SelectItem>
                <SelectItem value="cancelled">Cancelado</SelectItem>
              </SelectContent>
            </Select>
          </div>
          {estadoAcompanhamento === 'completed' && (
            <div className="space-y-2">
              <Label>Data de conclusão</Label>
              <Input type="date" value={dataConclusao} onChange={(e) => setDataConclusao(e.target.value)} required />
            </div>
          )}

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)} disabled={isPending}>Cancelar</Button>
            <Button type="submit" disabled={isPending}>{isPending ? 'A guardar…' : 'Guardar'}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
