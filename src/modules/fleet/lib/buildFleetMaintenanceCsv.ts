export type FleetMaintenanceCsvPlan = {
  asset_id: string;
  title: string;
  due_date: string | null;
  due_odometer: number | null;
  status: 'planned' | 'completed' | 'cancelled';
  completed_at: string | null;
  notes: string | null;
};

export type FleetMaintenanceCsvAsset = {
  display_name: string;
  counter_unit: string | null;
};

export function buildFleetMaintenanceCsv(
  plans: FleetMaintenanceCsvPlan[],
  assetsById: ReadonlyMap<string, FleetMaintenanceCsvAsset>,
  latestReadingsByAsset: ReadonlyMap<string, number | null>,
): string {
  const cell = (value: string | number | null | undefined) => {
    let text = value == null ? '' : String(value);
    if (/^[\s]*[=+@-]/.test(text)) text = "'" + text;
    return '"' + text.replace(/"/g, '""') + '"';
  };
  const headers = [
    'Activo',
    'Intervenção',
    'Data prevista',
    'Leitura prevista do contador',
    'Última leitura registada',
    'Unidade do contador',
    'Estado',
    'Concluída em',
    'Notas',
  ];
  const rows = plans.map(plan => {
    const asset = assetsById.get(plan.asset_id);
    return [
      asset?.display_name ?? 'Activo não encontrado',
      plan.title,
      plan.due_date,
      plan.due_odometer,
      latestReadingsByAsset.get(plan.asset_id) ?? null,
      asset?.counter_unit?.trim() || 'Não definida',
      plan.status === 'planned' ? 'Planeada' : plan.status === 'completed' ? 'Concluída' : 'Cancelada',
      plan.completed_at ? new Date(plan.completed_at).toLocaleString('pt-PT') : '',
      plan.notes,
    ];
  });
  return '\uFEFF' + [headers, ...rows].map(row => row.map(cell).join(';')).join('\r\n');
}
