import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';

type VatRateAudit = {
  id: string;
  taxa_id: string;
  actor_user_id: string | null;
  actor_email: string;
  action: 'created' | 'activated' | 'deactivated';
  previous_data: unknown;
  new_data: unknown;
  created_at: string;
};

type Props = {
  entries: VatRateAudit[] | undefined;
  isLoading: boolean;
  isError: boolean;
};

export function GlobalAdminVatAudit({ entries, isLoading, isError }: Props) {
  return (
    <Card>
      <CardHeader><CardTitle>Histórico imutável — taxas de IVA</CardTitle></CardHeader>
      <CardContent>
        {isLoading ? <p className="text-sm text-muted-foreground">A carregar histórico fiscal…</p> : isError ? <p className="text-sm text-destructive">Não foi possível carregar o histórico fiscal.</p> : (entries ?? []).length === 0 ? <p className="text-sm text-muted-foreground">Ainda não existem alterações registadas às taxas.</p> : (
          <div className="space-y-3">{entries?.map(entry => <div key={entry.id} className="border-b pb-3 text-sm last:border-0">
            <p className="font-medium">{entry.action === 'created' ? 'Taxa criada' : entry.action === 'activated' ? 'Taxa activada' : 'Taxa desactivada'}</p>
            <p className="text-muted-foreground">Taxa {entry.taxa_id} · Por {entry.actor_email} · {new Date(entry.created_at).toLocaleString('pt-PT')}</p>
            {entry.new_data && <pre className="mt-1 overflow-x-auto rounded bg-muted p-2 text-xs">{JSON.stringify(entry.new_data, null, 2)}</pre>}
          </div>)}</div>
        )}
        <p className="mt-3 text-xs text-muted-foreground">Histórico append-only; os registos fiscais não podem ser eliminados nem ter os seus dados alterados. São apresentadas as 100 operações mais recentes.</p>
      </CardContent>
    </Card>
  );
}
