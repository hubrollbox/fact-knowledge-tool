const templates = {
  assets: ['Designação;Matrícula;Referência interna;Marca;Modelo;Ano de fabrico;VIN;Número de série;Fonte de energia;Unidade do contador'],
  people: ['Nome;Email;Telefone'],
  assignments: ['Activo;Pessoa;Data início;Tipo'],
  contracts: ['Contraparte;Tipo;Referência;Estado;Início;Fim;Resumo;Notas'],
  events: ['Activo;Tipo de evento;Evento;Data;Odómetro;Detalhes;Custo'],
} as const;

const examples = {
  assets: [
    templates.assets[0],
    '"Viatura demonstração FKT";"00-DEMO-01";"DEMO-VEIC-01";"Toyota";"Corolla";"2022";"VIN-DEMO-0001";"SERIE-DEMO-0001";"Híbrido";"km"',
  ],
  people: [
    templates.people[0],
    '"Motorista Demonstração FKT";"motorista.demo@example.invalid";"+351 910 000 001"',
  ],
  assignments: [
    templates.assignments[0],
    '"00-DEMO-01";"Motorista Demonstração FKT";"2026-01-05";"operator"',
  ],
  contracts: [
    templates.contracts[0],
    '"Fornecedor Demonstração FKT";"Manutenção";"DEMO-CONTRATO-01";"active";"2026-01-01";"2027-01-01";"Contrato fictício para demonstração";"DADOS FICTÍCIOS — criar previamente a contraparte com este nome."',
  ],
  events: [
    templates.events[0],
    '"00-DEMO-01";"manutencao";"Revisão programada de demonstração";"2026-06-15 10:00";"45000";"Registo fictício para demonstrar histórico e manutenção";"125.00"',
    '"00-DEMO-01";"abastecimento";"Abastecimento de demonstração";"2026-06-20 09:30";"45210";"Registo fictício — não corresponde a despesa real";"65.00"',
  ],
} as const;

export type FleetImportTemplate = keyof typeof templates;

function downloadCsv(type: FleetImportTemplate, lines: readonly string[], label: string): void {
  const csv = '\uFEFF' + lines.join('\r\n') + '\r\n';
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = 'fkt-fleet-' + label + '-' + type + '.csv';
  link.click();
  URL.revokeObjectURL(url);
}

export function downloadFleetImportTemplate(type: FleetImportTemplate): void {
  downloadCsv(type, [templates[type][0]], 'modelo');
}

export function downloadFleetImportExample(type: FleetImportTemplate): void {
  downloadCsv(type, examples[type], 'demonstracao-ficticia');
}
