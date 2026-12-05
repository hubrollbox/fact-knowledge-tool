import type { MeasurementData } from './useMeasurements';

// Full implementation preserved in docs/development/pending-measurement-reconciliation/.
// Do not query tables or RPCs absent from the connected, generated schema.
export function ReconciliationPanel(_props: {
  data: MeasurementData;
  workspaceId: string;
  obraId: string;
  canWrite: boolean;
  versionId?: string;
}) {
  return <p className="text-sm text-muted-foreground">Reconciliação indisponível nesta versão. Os registos de medição e execução mantêm-se separados; não existe um total físico reconciliado validado.</p>;
}
