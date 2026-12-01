export type InspectDemoSeed = {
  organisations: Array<Record<string, unknown> & { id: string; workspace_id: string }>;
  parties: Array<Record<string, unknown> & { id: string; inspect_organisation_id: string }>;
  clients: Array<Record<string, unknown> & { id: string; inspect_organisation_id: string }>;
  establishments: Array<Record<string, unknown> & { id: string; inspect_organisation_id: string }>;
  clientEstablishments: Array<Record<string, unknown> & { id: string; inspect_organisation_id: string; client_id: string; establishment_id: string }>;
  managerBootstrap: Array<Record<string, unknown> & { id: string; inspect_organisation_id: string; establishment_id: string; user_id: string }>;
  teamMemberships: Array<Record<string, unknown> & { id: string; inspect_organisation_id: string; establishment_id: string; user_id: string }>;
  areas: Array<Record<string, unknown> & { id: string; inspect_organisation_id: string; establishment_id: string }>;
  equipment: Array<Record<string, unknown> & { id: string; inspect_organisation_id: string; establishment_id: string }>;
  suppliers: Array<Record<string, unknown> & { id: string; inspect_organisation_id: string; establishment_id: string }>;
  foodProducts: Array<Record<string, unknown> & { id: string; inspect_organisation_id: string; establishment_id: string }>;
};

const ID = {
  organisation: "f7200000-0000-4000-8000-000000000001",
  operatorParty: "f7210000-0000-4000-8000-000000000001",
  clientParty: "f7210000-0000-4000-8000-000000000002",
  supplierParty: "f7210000-0000-4000-8000-000000000003",
  client: "f7220000-0000-4000-8000-000000000001",
  establishment: "f7230000-0000-4000-8000-000000000001",
  clientEstablishment: "f7240000-0000-4000-8000-000000000001",
  memberships: [
    "f7250000-0000-4000-8000-000000000001",
    "f7250000-0000-4000-8000-000000000002",
    "f7250000-0000-4000-8000-000000000003",
    "f7250000-0000-4000-8000-000000000004",
  ],
  areas: [
    "f7260000-0000-4000-8000-000000000001",
    "f7260000-0000-4000-8000-000000000002",
    "f7260000-0000-4000-8000-000000000003",
    "f7260000-0000-4000-8000-000000000004",
    "f7260000-0000-4000-8000-000000000005",
  ],
  equipment: [
    "f7270000-0000-4000-8000-000000000001",
    "f7270000-0000-4000-8000-000000000002",
    "f7270000-0000-4000-8000-000000000003",
  ],
  supplier: "f7280000-0000-4000-8000-000000000001",
  foodProducts: [
    "f7290000-0000-4000-8000-000000000001",
    "f7290000-0000-4000-8000-000000000002",
    "f7290000-0000-4000-8000-000000000003",
  ],
} as const;

/**
 * Builds only the Inspect foundation records. HACCP lifecycle, monitoring,
 * cleaning, receiving and traceability events must be created through their
 * dedicated RPCs by authenticated Demo actors; this builder never fabricates
 * append-only events or operational evidence.
 *
 * Actor/audit columns are intentionally omitted: Inspect triggers derive
 * them from auth.uid(), so the caller must execute inserts as a real Demo user.
 */
export function buildInspectDemoSeed(
  workspaceId: string,
  users: { ownerId: string; adminId: string; editorId: string; viewerId: string },
): InspectDemoSeed {
  const org = ID.organisation;
  const establishment = ID.establishment;
  const area = ID.areas;
  return {
    organisations: [{
      id: org,
      workspace_id: workspaceId,
      organisation_type: "operator",
      display_name: "FKT Inspect Demo — Organização Operadora",
      status: "active",
    }],
    parties: [
      {
        id: ID.operatorParty,
        inspect_organisation_id: org,
        party_type: "legal_entity",
        display_name: "Operador Alimentar Demo",
        legal_name: "Operador Alimentar Demo — Entidade Fictícia",
        status: "active",
      },
      {
        id: ID.clientParty,
        inspect_organisation_id: org,
        party_type: "legal_entity",
        display_name: "Cliente Corporativo Demo",
        legal_name: "Cliente Corporativo Demo — Entidade Fictícia",
        status: "active",
      },
      {
        id: ID.supplierParty,
        inspect_organisation_id: org,
        party_type: "legal_entity",
        display_name: "Fornecedor Alimentar Demo",
        legal_name: "Fornecedor Alimentar Demo — Entidade Fictícia",
        status: "active",
      },
    ],
    clients: [{
      id: ID.client,
      inspect_organisation_id: org,
      display_name: "Cliente Corporativo Demo",
      external_reference: "FKT-DEMO-CLIENT-001",
      notes: "Registo integralmente fictício para demonstração.",
      status: "active",
      party_id: ID.clientParty,
    }],
    establishments: [{
      id: establishment,
      inspect_organisation_id: org,
      display_name: "Cozinha Atlântico — Unidade Demo",
      activity_description: "Cenário fictício de preparação e serviço de refeições.",
      address_line: "Morada fictícia — não corresponde a estabelecimento real",
      postal_code: "0000-000",
      locality: "Localidade Demo",
      country_code: "PT",
      status: "active",
      operator_party_id: ID.operatorParty,
      operator_identification_status: "not_applicable",
      time_zone: "Europe/Lisbon",
    }],
    clientEstablishments: [{
      id: ID.clientEstablishment,
      inspect_organisation_id: org,
      client_id: ID.client,
      establishment_id: establishment,
    }],
    // Phase A: Core owner/admin (ownerId) bootstraps a different user as manager.
    managerBootstrap: [
      { id: ID.memberships[0], inspect_organisation_id: org, establishment_id: establishment, user_id: users.adminId, role: "manager" },
    ],
    // Phase B: after adminId has an active manager membership, that actor grants the remaining roles.
    teamMemberships: [
      { id: ID.memberships[1], inspect_organisation_id: org, establishment_id: establishment, user_id: users.ownerId, role: "haccp_responsible" },
      { id: ID.memberships[2], inspect_organisation_id: org, establishment_id: establishment, user_id: users.editorId, role: "staff" },
      { id: ID.memberships[3], inspect_organisation_id: org, establishment_id: establishment, user_id: users.viewerId, role: "staff" },
    ],
    areas: [
      { id: area[0], inspect_organisation_id: org, establishment_id: establishment, code: "REC", name: "Recepção", description: "Zona fictícia de recepção e verificação de mercadorias." },
      { id: area[1], inspect_organisation_id: org, establishment_id: establishment, code: "FRI", name: "Armazenamento refrigerado", description: "Zona ilustrativa de conservação refrigerada." },
      { id: area[2], inspect_organisation_id: org, establishment_id: establishment, code: "PRE", name: "Preparação", description: "Zona ilustrativa de preparação de alimentos." },
      { id: area[3], inspect_organisation_id: org, establishment_id: establishment, code: "COZ", name: "Cozinha", description: "Zona ilustrativa de confecção." },
      { id: area[4], inspect_organisation_id: org, establishment_id: establishment, code: "EXP", name: "Expedição", description: "Zona ilustrativa de empratamento e expedição." },
    ],
    equipment: [
      { id: ID.equipment[0], inspect_organisation_id: org, establishment_id: establishment, area_id: area[1], equipment_type: "frigorífico", code: "FR-01", name: "Câmara frigorífica Demo", manufacturer: "Fabricante fictício", model: "Modelo Demo", serial_number: "DEMO-FR-001", status: "active" },
      { id: ID.equipment[1], inspect_organisation_id: org, establishment_id: establishment, area_id: area[1], equipment_type: "congelador", code: "CG-01", name: "Arca congeladora Demo", manufacturer: "Fabricante fictício", model: "Modelo Demo", serial_number: "DEMO-CG-001", status: "active" },
      { id: ID.equipment[2], inspect_organisation_id: org, establishment_id: establishment, area_id: area[3], equipment_type: "forno", code: "FO-01", name: "Forno de cozinha Demo", manufacturer: "Fabricante fictício", model: "Modelo Demo", serial_number: "DEMO-FO-001", status: "active" },
    ],
    suppliers: [{
      id: ID.supplier,
      inspect_organisation_id: org,
      establishment_id: establishment,
      party_id: ID.supplierParty,
      display_name: "Fornecedor Alimentar Demo",
      supplier_reference: "FKT-DEMO-SUP-001",
      status: "active",
      notes: "Fornecedor fictício; não representa entidade comercial real.",
    }],
    foodProducts: [
      { id: ID.foodProducts[0], inspect_organisation_id: org, establishment_id: establishment, product_code: "DEMO-PROD-001", name: "Pescada Demo", description: "Produto alimentar fictício para testar o fluxo de recepção.", category: "Pescado", storage_condition_text: "Condição ilustrativa; validar com documentação do fornecedor.", allergen_information: "Peixe — texto ilustrativo, confirmar rotulagem.", status: "active" },
      { id: ID.foodProducts[1], inspect_organisation_id: org, establishment_id: establishment, product_code: "DEMO-PROD-002", name: "Legumes Demo", description: "Produto vegetal fictício para testar o fluxo de recepção.", category: "Vegetais", storage_condition_text: "Condição ilustrativa; validar com documentação do fornecedor.", allergen_information: "Não determinado — confirmar informação do fornecedor.", status: "active" },
      { id: ID.foodProducts[2], inspect_organisation_id: org, establishment_id: establishment, product_code: "DEMO-PROD-003", name: "Preparado de refeição Demo", description: "Produto composto fictício para testar o fluxo de transformação.", category: "Preparados", storage_condition_text: "Condição ilustrativa; validar com documentação do fornecedor.", allergen_information: "Não determinado — confirmar ficha técnica.", status: "active" },
    ],
  };
}
