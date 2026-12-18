const templates = {
  assets: ['Designação;Matrícula;Referência interna;Marca;Modelo;Ano de fabrico'],
  people: ['Nome;Email;Telefone'],
  assignments: ['Activo;Pessoa;Data de início;Tipo de afectação'],
  contracts: ['Contraparte;Tipo de contrato;Referência;Estado;Data de início;Data de fim;Resumo;Notas'],
  events: ['Activo;Tipo de evento;Evento;Data;Odómetro;Detalhes;Custo'],
} as const;

export type FleetImportTemplate = keyof typeof templates;

export function downloadFleetImportTemplate(type: FleetImportTemplate): void {
  const csv = '\uFEFF' + templates[type][0] + '\r\n';
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = 'fkt-fleet-modelo-' + type + '.csv';
  link.click();
  URL.revokeObjectURL(url);
}
