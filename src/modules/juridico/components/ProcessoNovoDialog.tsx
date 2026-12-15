import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useCreateProcesso } from '../hooks/useProcessos';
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
      '42501': 'Sem permissões para criar processos neste workspace.',
      '23505': 'Já existe um registo com estes dados.',
      '23502': 'Falta preencher um campo obrigatório.',
      '23503': 'Um dos dados associados ao processo não é válido.',
      '23514': 'Um dos valores seleccionados não é aceite pela validação da base de dados.',
    };
    if (messages[code]) return messages[code];
    const message = 'message' in error && typeof error.message === 'string'
      ? error.message.replace(/\s+/g, ' ').trim().slice(0, 180)
      : '';
    return message ? `Erro da base de dados (${code || 'sem código'}): ${message}` : `Erro da base de dados (${code || 'sem código'}).`;
  }
  if (error instanceof Error) return error.message;
  return 'Ocorreu um erro inesperado. Consulte os registos da aplicação.';
}

export function ProcessoNovoDialog({ open, onOpenChange }: Props) {
  const [titulo, setTitulo] = useState('');
  const [tipo, setTipo] = useState('civel');
  const [tribunal, setTribunal] = useState('');
  const create = useCreateProcesso();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!titulo.trim()) return;
    try {
      await create.mutateAsync({ titulo: titulo.trim(), tipo, tribunal: tribunal || null });
      toast.success('Processo criado');
      setTitulo('');
      setTipo('civel');
      setTribunal('');
      onOpenChange(false);
    } catch (error) {
      console.error('[Lex] Falha ao criar processo:', error);
      toast.error('Não foi possível criar o processo', {
        description: getCreateErrorMessage(error),
        duration: 8000,
      });
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader><DialogTitle>Novo Processo</DialogTitle></DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="titulo">Título *</Label>
            <Input id="titulo" value={titulo} onChange={(e) => setTitulo(e.target.value)} placeholder="Ex: Acção de despejo — Rua X" />
          </div>
          <div className="space-y-2">
            <Label>Tipo</Label>
            <Select value={tipo} onValueChange={setTipo}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                {tipos.map(({ value, label }) => <SelectItem key={value} value={value}>{label}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-2">
            <Label htmlFor="tribunal">Tribunal</Label>
            <Input id="tribunal" value={tribunal} onChange={(e) => setTribunal(e.target.value)} placeholder="Ex: Tribunal Judicial da Comarca de Lisboa" />
          </div>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>Cancelar</Button>
            <Button type="submit" disabled={!titulo.trim() || create.isPending}>{create.isPending ? 'A criar...' : 'Criar'}</Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
