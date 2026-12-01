export type WorksDemoSeed = {
  obras: Array<Record<string, unknown> & { id: string; workspace_id: string }>;
  visitas: Array<Record<string, unknown> & { id: string; workspace_id: string; obra_id: string }>;
  ocorrencias: Array<Record<string, unknown> & { id: string; workspace_id: string; obra_id: string; visita_id: string }>;
  acoes: Array<Record<string, unknown> & { id: string; workspace_id: string; obra_id: string; ocorrencia_id: string; visita_id: string }>;
};

const IDS = {
  obras: [
    "f7100000-0000-4000-8000-000000000001",
    "f7100000-0000-4000-8000-000000000002",
    "f7100000-0000-4000-8000-000000000003",
  ],
  visitas: [
    "f7110000-0000-4000-8000-000000000001",
    "f7110000-0000-4000-8000-000000000002",
    "f7110000-0000-4000-8000-000000000003",
    "f7110000-0000-4000-8000-000000000004",
    "f7110000-0000-4000-8000-000000000005",
  ],
  ocorrencias: [
    "f7120000-0000-4000-8000-000000000001",
    "f7120000-0000-4000-8000-000000000002",
    "f7120000-0000-4000-8000-000000000003",
    "f7120000-0000-4000-8000-000000000004",
    "f7120000-0000-4000-8000-000000000005",
  ],
  acoes: [
    "f7130000-0000-4000-8000-000000000001",
    "f7130000-0000-4000-8000-000000000002",
    "f7130000-0000-4000-8000-000000000003",
    "f7130000-0000-4000-8000-000000000004",
    "f7130000-0000-4000-8000-000000000005",
  ],
} as const;

function dateAt(now: Date, dayOffset: number): string {
  const value = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + dayOffset));
  return value.toISOString().slice(0, 10);
}

function timestampAt(now: Date, dayOffset: number, hour: number): string {
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + dayOffset, hour, 0, 0)).toISOString();
}

export function buildWorksDemoSeed(
  workspaceId: string,
  ownerId: string,
  editorId: string,
  now = new Date(),
): WorksDemoSeed {
  const createdAt = now.toISOString();
  const obra = IDS.obras;
  const visita = IDS.visitas;
  const ocorrencia = IDS.ocorrencias;
  const acao = IDS.acoes;

  return {
    obras: [
      {
        id: obra[0], workspace_id: workspaceId, codigo: "DEMO-OBR-001",
        nome: "Reabilitação do edifício Atlântico", morada: "Lote 12, Zona Norte, Matosinhos",
        dono_obra: "Condomínio Atlântico", data_inicio: dateAt(now, -45), data_prevista_fim: dateAt(now, 120),
        estado: "ativa", created_at: createdAt, updated_at: createdAt,
      },
      {
        id: obra[1], workspace_id: workspaceId, codigo: "DEMO-OBR-002",
        nome: "Remodelação da loja Norte", morada: "Lote 8, Zona Comercial, Porto",
        dono_obra: "Norte Retail, Lda.", data_inicio: dateAt(now, -15), data_prevista_fim: dateAt(now, 75),
        estado: "ativa", created_at: createdAt, updated_at: createdAt,
      },
      {
        id: obra[2], workspace_id: workspaceId, codigo: "DEMO-OBR-003",
        nome: "Ampliação de moradia na Maia", morada: "Lote 21, Zona Residencial, Maia",
        dono_obra: "Cliente Particular Demo", data_inicio: dateAt(now, -120), data_prevista_fim: dateAt(now, -2),
        estado: "concluida", created_at: createdAt, updated_at: createdAt,
      },
    ],
    visitas: [
      {
        id: visita[0], workspace_id: workspaceId, obra_id: obra[0], data_visita: dateAt(now, -3),
        hora_inicio: "08:30:00", hora_fim: "10:00:00", condicoes_meteo: "Céu limpo, 17 °C",
        tecnico: "Técnico de obra A", notas: "Visita de acompanhamento da frente de fachada.",
        tipo_registo: "visita", trabalhos_executados: "Inspecção de rebocos e verificação de juntas.",
        equipa_intervenientes: "Encarregado, equipa de fachada e fiscalização.",
        equipamentos: "Andaime modular, nível laser e medidor de humidade.",
        materiais: "Argamassa de reparação e primário de aderência.",
        condicionantes: "Acesso condicionado pela circulação pedonal.",
        atrasos: "A entrega de material chegou 30 minutos depois do previsto.",
        created_by: ownerId, created_by_name: "Demo Owner", created_at: createdAt, updated_at: createdAt,
      },
      {
        id: visita[1], workspace_id: workspaceId, obra_id: obra[0], data_visita: dateAt(now, 0),
        hora_inicio: "09:00:00", hora_fim: "17:00:00", condicoes_meteo: "Nublado, sem precipitação",
        tecnico: "Técnico de obra A", notas: "Registo diário da execução e segurança.",
        tipo_registo: "diario", trabalhos_executados: "Reparação de duas zonas de reboco e preparação para pintura.",
        equipa_intervenientes: "Encarregado e três operários.",
        equipamentos: "Andaime, misturador e plataforma elevatória.",
        materiais: "Argamassa, rede de fibra e primário.",
        condicionantes: "Trabalhos limitados na fachada norte durante a manhã.",
        atrasos: "Sem atraso adicional registado.",
        created_by: ownerId, created_by_name: "Demo Owner", created_at: createdAt, updated_at: createdAt,
      },
      {
        id: visita[2], workspace_id: workspaceId, obra_id: obra[1], data_visita: dateAt(now, -1),
        hora_inicio: "10:00:00", hora_fim: "11:30:00", condicoes_meteo: "Chuva fraca",
        tecnico: "Técnico de obra B", notas: "Fiscalização de trabalhos de instalações.",
        tipo_registo: "fiscalizacao", trabalhos_executados: "Verificação de traçados eléctricos e pontos de iluminação.",
        equipa_intervenientes: "Fiscalização, electricista e encarregado.",
        equipamentos: "Multímetro, detector de tensão e escadote.",
        materiais: "Tubagem, caixas técnicas e cablagem.",
        condicionantes: "A zona de atendimento manteve-se aberta ao público.",
        atrasos: "A validação de uma alteração ficou pendente do projectista.",
        created_by: ownerId, created_by_name: "Demo Owner", created_at: createdAt, updated_at: createdAt,
      },
      {
        id: visita[3], workspace_id: workspaceId, obra_id: obra[1], data_visita: dateAt(now, 1),
        hora_inicio: "08:00:00", hora_fim: "16:30:00", condicoes_meteo: "Céu limpo",
        tecnico: "Técnico de obra B", notas: "Registo diário da remodelação da loja.",
        tipo_registo: "diario", trabalhos_executados: "Montagem de divisórias e preparação de pontos eléctricos.",
        equipa_intervenientes: "Encarregado, dois montadores e electricista.",
        equipamentos: "Berbequim, aparafusadora e plataforma móvel.",
        materiais: "Placas de gesso, perfis metálicos e tubagem.",
        condicionantes: "Ruído limitado no período de abertura da loja.",
        atrasos: "Sem atrasos registados.",
        created_by: ownerId, created_by_name: "Demo Owner", created_at: createdAt, updated_at: createdAt,
      },
      {
        id: visita[4], workspace_id: workspaceId, obra_id: obra[2], data_visita: dateAt(now, -1),
        hora_inicio: "09:30:00", hora_fim: "12:00:00", condicoes_meteo: "Céu parcialmente nublado",
        tecnico: "Técnico de obra C", notas: "Visita de encerramento e verificação final.",
        tipo_registo: "visita", trabalhos_executados: "Inspecção de acabamentos e confirmação da lista de pendentes.",
        equipa_intervenientes: "Encarregado e fiscalização.",
        equipamentos: "Nível laser e equipamento de medição.",
        materiais: "Silicone, tinta de retoque e consumíveis.",
        condicionantes: "Acesso limitado a uma divisão durante a limpeza final.",
        atrasos: "Sem atrasos; obra entregue dentro do prazo revisto.",
        created_by: ownerId, created_by_name: "Demo Owner", created_at: createdAt, updated_at: createdAt,
      },
    ],
    ocorrencias: [
      {
        id: ocorrencia[0], workspace_id: workspaceId, obra_id: obra[0], visita_id: visita[0],
        titulo: "Fissura superficial na fachada norte",
        descricao: "Foi identificada uma fissura no revestimento junto ao vão do segundo piso. Requer reparação e nova verificação.",
        localizacao: "Fachada norte, junto ao vão do segundo piso", gravidade: "media",
        estado: "em_resolucao", tipo: "Qualidade", especialidade: "Revestimentos",
        created_at: createdAt, updated_at: createdAt,
      },
      {
        id: ocorrencia[1], workspace_id: workspaceId, obra_id: obra[0], visita_id: visita[1],
        titulo: "Protecção provisória incompleta na zona de circulação",
        descricao: "A protecção colectiva foi reposicionada, mas falta concluir a fixação no troço junto ao acesso.",
        localizacao: "Piso térreo, acesso à fachada norte", gravidade: "alta",
        estado: "aberta", tipo: "Segurança", especialidade: "Segurança em obra",
        created_at: createdAt, updated_at: createdAt,
      },
      {
        id: ocorrencia[2], workspace_id: workspaceId, obra_id: obra[1], visita_id: visita[2],
        titulo: "Atraso na entrega de caixilharia",
        descricao: "A entrega parcial obrigou a reorganizar a sequência de montagem. O fornecedor confirmou nova data.",
        localizacao: "Frente de loja, zona de montras", gravidade: "baixa",
        estado: "resolvida", tipo: "Planeamento", especialidade: "Caixilharia",
        created_at: createdAt, updated_at: createdAt,
      },
      {
        id: ocorrencia[3], workspace_id: workspaceId, obra_id: obra[1], visita_id: visita[3],
        titulo: "Ponto eléctrico fora da localização prevista",
        descricao: "Um ponto de alimentação ficou deslocado face à planta de execução e necessita de validação.",
        localizacao: "Loja, parede lateral da zona de atendimento", gravidade: "media",
        estado: "aberta", tipo: "Instalações", especialidade: "Electricidade",
        created_at: createdAt, updated_at: createdAt,
      },
      {
        id: ocorrencia[4], workspace_id: workspaceId, obra_id: obra[2], visita_id: visita[4],
        titulo: "Retoque de pintura identificado na vistoria final",
        descricao: "Foi registada uma pequena falha de acabamento, corrigida antes da entrega final.",
        localizacao: "Moradia, corredor do piso superior", gravidade: "baixa",
        estado: "resolvida", tipo: "Acabamentos", especialidade: "Pintura",
        created_at: createdAt, updated_at: createdAt,
      },
    ],
    acoes: [
      {
        id: acao[0], workspace_id: workspaceId, obra_id: obra[0], ocorrencia_id: ocorrencia[0],
        visita_id: visita[1], descricao: "Reparar a fissura e registar fotografia de controlo.",
        responsavel: "Equipa de fachadas", prazo: dateAt(now, 2), estado: "em_curso",
        responsavel_user_id: editorId, prioridade: "alta", concluida_em: null,
        created_at: createdAt, updated_at: createdAt,
      },
      {
        id: acao[1], workspace_id: workspaceId, obra_id: obra[0], ocorrencia_id: ocorrencia[1],
        visita_id: visita[1], descricao: "Concluir a fixação da protecção colectiva e validar em obra.",
        responsavel: "Encarregado de segurança", prazo: dateAt(now, 1), estado: "pendente",
        responsavel_user_id: editorId, prioridade: "urgente", concluida_em: null,
        created_at: createdAt, updated_at: createdAt,
      },
      {
        id: acao[2], workspace_id: workspaceId, obra_id: obra[1], ocorrencia_id: ocorrencia[2],
        visita_id: visita[2], descricao: "Confirmar a recepção da caixilharia e actualizar o planeamento.",
        responsavel: "Equipa de compras", prazo: dateAt(now, -1), estado: "concluida",
        responsavel_user_id: editorId, prioridade: "normal", concluida_em: timestampAt(now, -1, 16),
        created_at: createdAt, updated_at: createdAt,
      },
      {
        id: acao[3], workspace_id: workspaceId, obra_id: obra[1], ocorrencia_id: ocorrencia[3],
        visita_id: visita[3], descricao: "Validar a localização do ponto eléctrico com o projectista.",
        responsavel: "Electricista responsável", prazo: dateAt(now, 3), estado: "pendente",
        responsavel_user_id: editorId, prioridade: "alta", concluida_em: null,
        created_at: createdAt, updated_at: createdAt,
      },
      {
        id: acao[4], workspace_id: workspaceId, obra_id: obra[2], ocorrencia_id: ocorrencia[4],
        visita_id: visita[4], descricao: "Registar a verificação final do retoque de pintura.",
        responsavel: "Equipa de acabamentos", prazo: dateAt(now, -1), estado: "concluida",
        responsavel_user_id: editorId, prioridade: "baixa", concluida_em: timestampAt(now, -1, 12),
        created_at: createdAt, updated_at: createdAt,
      },
    ],
  };
}


export type DemoRelationRow = {
  id: string;
  workspace_id: string;
  obra_id?: string | null;
  visita_id?: string | null;
  ocorrencia_id?: string | null;
};

const DEMO_RELATION_KEYS = ["obra_id", "visita_id", "ocorrencia_id"] as const;

export function hasExpectedDemoRelations(
  expectedRows: DemoRelationRow[],
  actualRows: DemoRelationRow[],
  requireAll = true,
): boolean {
  if (requireAll && actualRows.length !== expectedRows.length) return false;
  if (actualRows.length > expectedRows.length) return false;
  const expectedById = new Map(expectedRows.map((row) => [row.id, row]));
  const validActualRows = actualRows.every((actual) => {
    const expected = expectedById.get(actual.id);
    if (!expected || actual.workspace_id !== expected.workspace_id) return false;
    return DEMO_RELATION_KEYS.every((key) =>
      !Object.prototype.hasOwnProperty.call(expected, key) ||
      actual[key] === expected[key]
    );
  });
  return validActualRows && (!requireAll || actualRows.length === expectedRows.length);
}
