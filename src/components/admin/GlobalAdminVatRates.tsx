import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { toast } from 'sonner';

type VatRate = {
  id: string;
  pais: string;
  regiao: string;
  codigo: string;
  designacao: string;
  taxa: number;
  vigente_desde: string;
  vigente_ate: string | null;
  activa: boolean;
  created_at: string;
};

export function GlobalAdminVatRates({ isGlobalAdmin }: { isGlobalAdmin: boolean }) {
  const { user } = useAuth();
  const qc = useQueryClient();
  const [vatPais, setVatPais] = useState('PT');
  const [vatRegiao, setVatRegiao] = useState('');
  const [vatCodigo, setVatCodigo] = useState('');
  const [vatDesignacao, setVatDesignacao] = useState('');
  const [vatTaxa, setVatTaxa] = useState('');
  const [vatInicio, setVatInicio] = useState('');
  const [vatFim, setVatFim] = useState('');

  const vatRates = useQuery({
    queryKey: ['global-admin-vat-rates'],
    enabled: isGlobalAdmin && !!user,
    queryFn: async () => {
      const { data, error } = await supabase
        .from('obras_taxas_iva')
        .select('id, pais, regiao, codigo, designacao, taxa, vigente_desde, vigente_ate, activa, created_at')
        .order('pais', { ascending: true })
        .order('regiao', { ascending: true })
        .order('vigente_desde', { ascending: false });
      if (error) throw error;
      return (data ?? []) as VatRate[];
    },
  });

  const addVatRate = useMutation({
    mutationFn: async () => {
      if (!user) throw new Error('É necessário iniciar sessão.');
      const rate = Number(vatTaxa);
      if (!Number.isFinite(rate) || rate < 0 || rate > 100) throw new Error('A taxa tem de estar entre 0 e 100.');
      if (vatFim && vatFim < vatInicio) throw new Error('A data final não pode anteceder a data inicial.');
      const { error } = await supabase.from('obras_taxas_iva').insert({
        pais: vatPais.trim().toUpperCase(),
        regiao: vatRegiao.trim(),
        codigo: vatCodigo.trim(),
        designacao: vatDesignacao.trim(),
        taxa: rate,
        vigente_desde: vatInicio,
        vigente_ate: vatFim || null,
        activa: true,
        created_by: user.id,
      });
      if (error) throw error;
    },
    onSuccess: async () => {
      toast.success('Taxa de IVA registada.');
      setVatCodigo('');
      setVatDesignacao('');
      setVatTaxa('');
      setVatRegiao('');
      setVatInicio('');
      setVatFim('');
      await Promise.all([
        qc.invalidateQueries({ queryKey: ['global-admin-vat-rates'] }),
        qc.invalidateQueries({ queryKey: ['global-admin-vat-audit'] }),
      ]);
    },
    onError: (error: Error) => toast.error(error.message || 'Não foi possível registar a taxa.'),
  });

  const toggleVatRate = useMutation({
    mutationFn: async ({ id, active }: { id: string; active: boolean }) => {
      const { error } = await supabase.from('obras_taxas_iva').update({ activa: active }).eq('id', id);
      if (error) throw error;
    },
    onSuccess: async () => {
      toast.success('Estado da taxa actualizado.');
      await Promise.all([
        qc.invalidateQueries({ queryKey: ['global-admin-vat-rates'] }),
        qc.invalidateQueries({ queryKey: ['global-admin-vat-audit'] }),
      ]);
    },
    onError: (error: Error) => toast.error(error.message || 'Não foi possível alterar o estado da taxa.'),
  });

  return (
    <Card id="vat" className="scroll-mt-24">
      <CardHeader><CardTitle>Taxas de IVA — FKT Works</CardTitle></CardHeader>
      <CardContent className="space-y-5">
        <p className="text-sm text-muted-foreground">Configuração por país, região e período de vigência. Introduza apenas taxas confirmadas em fonte oficial. Os registos não são apagados; podem ser desactivados.</p>
        <form className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4" onSubmit={e => { e.preventDefault(); if (vatFim && vatFim < vatInicio) { toast.error('A data final não pode anteceder a data inicial.'); return; } addVatRate.mutate(); }}>
          <div className="space-y-1"><label className="text-sm font-medium" htmlFor="vat-country">País (ISO 2)</label><Input id="vat-country" required minLength={2} maxLength={2} value={vatPais} onChange={e => setVatPais(e.target.value.toUpperCase())} /></div>
          <div className="space-y-1"><label className="text-sm font-medium" htmlFor="vat-region">Região</label><Input id="vat-region" maxLength={80} placeholder="Ex.: Continente" value={vatRegiao} onChange={e => setVatRegiao(e.target.value)} /></div>
          <div className="space-y-1"><label className="text-sm font-medium" htmlFor="vat-code">Código</label><Input id="vat-code" required maxLength={40} value={vatCodigo} onChange={e => setVatCodigo(e.target.value)} /></div>
          <div className="space-y-1"><label className="text-sm font-medium" htmlFor="vat-name">Designação</label><Input id="vat-name" required maxLength={120} value={vatDesignacao} onChange={e => setVatDesignacao(e.target.value)} /></div>
          <div className="space-y-1"><label className="text-sm font-medium" htmlFor="vat-rate">Taxa (%)</label><Input id="vat-rate" type="number" required min="0" max="100" step="0.0001" value={vatTaxa} onChange={e => setVatTaxa(e.target.value)} /></div>
          <div className="space-y-1"><label className="text-sm font-medium" htmlFor="vat-from">Vigente desde</label><Input id="vat-from" type="date" required value={vatInicio} onChange={e => setVatInicio(e.target.value)} /></div>
          <div className="space-y-1"><label className="text-sm font-medium" htmlFor="vat-until">Vigente até (opcional)</label><Input id="vat-until" type="date" value={vatFim} onChange={e => setVatFim(e.target.value)} /></div>
          <div className="flex items-end sm:col-span-2 xl:col-span-1"><Button type="submit" disabled={addVatRate.isPending || !vatPais.trim() || !vatCodigo.trim() || !vatDesignacao.trim() || !vatTaxa || !vatInicio} className="w-full">{addVatRate.isPending ? 'A registar…' : 'Registar taxa'}</Button></div>
        </form>
        {vatRates.isLoading ? <p className="text-sm text-muted-foreground">A carregar taxas…</p> : vatRates.error ? <p className="text-sm text-destructive">Não foi possível carregar as taxas de IVA.</p> : (vatRates.data ?? []).length === 0 ? <p className="rounded-md border p-4 text-sm text-muted-foreground">Ainda não existem taxas configuradas. A criação de orçamentos que exija IVA continuará bloqueada até existir uma taxa activa e vigente.</p> : (
          <>
          <div className="hidden overflow-x-auto rounded-md border md:block"><table className="w-full text-sm">
            <thead className="bg-muted/50 text-left"><tr><th className="p-3">Jurisdição</th><th className="p-3">Código / designação</th><th className="p-3">Taxa</th><th className="p-3">Vigência</th><th className="p-3">Estado</th><th className="p-3">Acção</th></tr></thead>
            <tbody className="divide-y">{vatRates.data?.map(rate => <tr key={rate.id}>
              <td className="p-3">{rate.pais}{rate.regiao ? ' · ' + rate.regiao : ''}</td>
              <td className="p-3"><span className="font-medium">{rate.codigo}</span><br /><span className="text-muted-foreground">{rate.designacao}</span></td>
              <td className="p-3 whitespace-nowrap">{Number(rate.taxa).toLocaleString('pt-PT', { maximumFractionDigits: 4 })}%</td>
              <td className="p-3 whitespace-nowrap">{new Date(rate.vigente_desde + 'T00:00:00').toLocaleDateString('pt-PT')} – {rate.vigente_ate ? new Date(rate.vigente_ate + 'T00:00:00').toLocaleDateString('pt-PT') : 'Sem data final'}</td>
              <td className="p-3">{rate.activa ? 'Activa' : 'Inactiva'}</td>
              <td className="p-3"><Button size="sm" variant="outline" disabled={toggleVatRate.isPending} onClick={() => toggleVatRate.mutate({ id: rate.id, active: !rate.activa })}>{rate.activa ? 'Desactivar' : 'Activar'}</Button></td>
            </tr>)}</tbody>
          </table></div>
          <div className="space-y-2 md:hidden">
            {vatRates.data?.map(rate => (
              <article key={rate.id} className="space-y-3 rounded-md border p-3 text-sm">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="font-medium">{rate.pais}{rate.regiao ? ' · ' + rate.regiao : ''}</p>
                    <p className="break-words">{rate.codigo} · {rate.designacao}</p>
                  </div>
                  <span className="shrink-0 font-semibold">{Number(rate.taxa).toLocaleString('pt-PT', { maximumFractionDigits: 4 })}%</span>
                </div>
                <dl className="grid grid-cols-2 gap-3">
                  <div><dt className="text-xs text-muted-foreground">Vigente desde</dt><dd>{new Date(rate.vigente_desde + 'T00:00:00').toLocaleDateString('pt-PT')}</dd></div>
                  <div><dt className="text-xs text-muted-foreground">Vigente até</dt><dd>{rate.vigente_ate ? new Date(rate.vigente_ate + 'T00:00:00').toLocaleDateString('pt-PT') : 'Sem data final'}</dd></div>
                  <div className="col-span-2"><dt className="text-xs text-muted-foreground">Estado</dt><dd>{rate.activa ? 'Activa' : 'Inactiva'}</dd></div>
                </dl>
                <Button type="button" size="sm" variant="outline" className="min-h-11 w-full" disabled={toggleVatRate.isPending} onClick={() => toggleVatRate.mutate({ id: rate.id, active: !rate.activa })}>{rate.activa ? 'Desactivar' : 'Activar'}</Button>
              </article>
            ))}
          </div>
          </>
        )}
        <p className="text-xs text-muted-foreground">A desactivação preserva o registo e a respectiva referência histórica. Não se alteram automaticamente taxas já associadas a orçamentos.</p>
      </CardContent>
    </Card>
  );
}
