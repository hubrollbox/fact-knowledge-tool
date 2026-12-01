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
  clientParty2: "f7210000-0000-4000-8000-000000000004",
  supplierParty: "f7210000-0000-4000-8000-000000000003",
  client: "f7220000-0000-4000-8000-000000000001",
  client2: "f7220000-0000-4000-8000-000000000002",
  establishment: "f7230000-0000-4000-8000-000000000001",
  establishment2: "f7230000-0000-4000-8000-000000000002",
  clientEstablishment: "f7240000-0000-4000-8000-000000000001",
  clientEstablishment2: "f7240000-0000-4000-8000-000000000002",
  memberships: [
    "f7250000-0000-4000-8000-000000000001",
    "f7250000-0000-4000-8000-000000000002",
    "f7250000-0000-4000-8000-000000000003",
    "f7250000-0000-4000-8000-000000000004",
    "f7250000-0000-4000-8000-000000000005",
    "f7250000-0000-4000-8000-000000000006",
    "f7250000-0000-4000-8000-000000000007",
    "f7250000-0000-4000-8000-000000000008",
  ],
  areas: [
    "f7260000-0000-4000-8000-000000000001",
    "f7260000-0000-4000-8000-000000000002",
    "f7260000-0000-4000-8000-000000000003",
    "f7260000-0000-4000-8000-000000000004",
    "f7260000-0000-4000-8000-000000000005",
    "f7260000-0000-4000-8000-000000000006",
    "f7260000-0000-4000-8000-000000000007",
    "f7260000-0000-4000-8000-000000000008",
    "f7260000-0000-4000-8000-000000000009",
    "f7260000-0000-4000-8000-000000000010",
  ],
  equipment: [
    "f7270000-0000-4000-8000-000000000001",
    "f7270000-0000-4000-8000-000000000002",
    "f7270000-0000-4000-8000-000000000003",
    "f7270000-0000-4000-8000-000000000004",
    "f7270000-0000-4000-8000-000000000005",
    "f7270000-0000-4000-8000-000000000006",
  ],
  supplier: "f7280000-0000-4000-8000-000000000001",
  foodProducts: [
    "f7290000-0000-4000-8000-000000000001",
    "f7290000-0000-4000-8000-000000000002",
    "f7290000-0000-4000-8000-000000000003",
    "f7290000-0000-4000-8000-000000000004",
    "f7290000-0000-4000-8000-000000000005",
    "f7290000-0000-4000-8000-000000000006",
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
        id: ID.clientParty2,
        inspect_organisation_id: org,
        party_type: "legal_entity",
        display_name: "Cliente Restauração Demo B",
        legal_name: "Cliente Restauração Demo B — Entidade Fictícia",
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
    }, {
      id: ID.client2,
      inspect_organisation_id: org,
      display_name: "Restaurante Ribeira — Cliente Demo B",
      external_reference: "FKT-DEMO-CLIENT-002",
      notes: "Segundo cliente fictício para demonstração de carteira multi-cliente.",
      status: "active",
      party_id: ID.clientParty2,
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
    }, {
      id: ID.establishment2,
      inspect_organisation_id: org,
      display_name: "Restaurante Ribeira — Unidade Demo B",
      activity_description: "Cenário fictício de restauração para demonstração multi-estabelecimento.",
      address_line: "Morada fictícia B — não corresponde a estabelecimento real",
      postal_code: "0000-001",
      locality: "Localidade Demo B",
      country_code: "PT",
      status: "active",
      operator_party_id: ID.clientParty2,
      operator_identification_status: "not_applicable",
      time_zone: "Europe/Lisbon",
    }],
    clientEstablishments: [{
      id: ID.clientEstablishment,
      inspect_organisation_id: org,
      client_id: ID.client,
      establishment_id: establishment,
    }, {
      id: ID.clientEstablishment2,
      inspect_organisation_id: org,
      client_id: ID.client2,
      establishment_id: ID.establishment2,
    }],
    // Phase A: Core owner/admin (ownerId) bootstraps a different user as manager.
    managerBootstrap: [
      { id: ID.memberships[0], inspect_organisation_id: org, establishment_id: establishment, user_id: users.adminId, role: "manager" },
      { id: ID.memberships[4], inspect_organisation_id: org, establishment_id: ID.establishment2, user_id: users.adminId, role: "manager" },
    ],
    // Phase B: after adminId has an active manager membership, that actor grants the remaining roles.
    teamMemberships: [
      { id: ID.memberships[1], inspect_organisation_id: org, establishment_id: establishment, user_id: users.ownerId, role: "haccp_responsible" },
      { id: ID.memberships[2], inspect_organisation_id: org, establishment_id: establishment, user_id: users.editorId, role: "staff" },
      { id: ID.memberships[3], inspect_organisation_id: org, establishment_id: establishment, user_id: users.viewerId, role: "viewer" },
      { id: ID.memberships[5], inspect_organisation_id: org, establishment_id: ID.establishment2, user_id: users.ownerId, role: "haccp_responsible" },
      { id: ID.memberships[6], inspect_organisation_id: org, establishment_id: ID.establishment2, user_id: users.editorId, role: "staff" },
      { id: ID.memberships[7], inspect_organisation_id: org, establishment_id: ID.establishment2, user_id: users.viewerId, role: "viewer" },
    ],
    areas: [
      { id: area[0], inspect_organisation_id: org, establishment_id: establishment, code: "REC", name: "Recepção", description: "Zona fictícia de recepção e verificação de mercadorias." },
      { id: area[1], inspect_organisation_id: org, establishment_id: establishment, code: "FRI", name: "Armazenamento refrigerado", description: "Zona ilustrativa de conservação refrigerada." },
      { id: area[2], inspect_organisation_id: org, establishment_id: establishment, code: "PRE", name: "Preparação", description: "Zona ilustrativa de preparação de alimentos." },
      { id: area[3], inspect_organisation_id: org, establishment_id: establishment, code: "COZ", name: "Cozinha", description: "Zona ilustrativa de confecção." },
      { id: area[4], inspect_organisation_id: org, establishment_id: establishment, code: "EXP", name: "Expedição", description: "Zona ilustrativa de empratamento e expedição." },
      { id: area[5], inspect_organisation_id: org, establishment_id: ID.establishment2, code: "REC", name: "Recepção B", description: "Zona fictícia de recepção do segundo estabelecimento." },
      { id: area[6], inspect_organisation_id: org, establishment_id: ID.establishment2, code: "FRI", name: "Armazenamento B", description: "Zona ilustrativa de conservação do segundo estabelecimento." },
      { id: area[7], inspect_organisation_id: org, establishment_id: ID.establishment2, code: "PRE", name: "Preparação B", description: "Zona ilustrativa de preparação do segundo estabelecimento." },
      { id: area[8], inspect_organisation_id: org, establishment_id: ID.establishment2, code: "COZ", name: "Cozinha B", description: "Zona ilustrativa de cozinha do segundo estabelecimento." },
      { id: area[9], inspect_organisation_id: org, establishment_id: ID.establishment2, code: "EXP", name: "Expedição B", description: "Zona ilustrativa de expedição do segundo estabelecimento." },
    ],
    equipment: [
      { id: ID.equipment[0], inspect_organisation_id: org, establishment_id: establishment, area_id: area[1], equipment_type: "frigorífico", code: "FR-01", name: "Câmara frigorífica Demo", manufacturer: "Fabricante fictício", model: "Modelo Demo", serial_number: "DEMO-FR-001", status: "active" },
      { id: ID.equipment[1], inspect_organisation_id: org, establishment_id: establishment, area_id: area[1], equipment_type: "congelador", code: "CG-01", name: "Arca congeladora Demo", manufacturer: "Fabricante fictício", model: "Modelo Demo", serial_number: "DEMO-CG-001", status: "active" },
      { id: ID.equipment[2], inspect_organisation_id: org, establishment_id: establishment, area_id: area[3], equipment_type: "forno", code: "FO-01", name: "Forno de cozinha Demo", manufacturer: "Fabricante fictício", model: "Modelo Demo", serial_number: "DEMO-FO-001", status: "active" },
      { id: ID.equipment[3], inspect_organisation_id: org, establishment_id: ID.establishment2, area_id: area[6], equipment_type: "frigorífico", code: "FR-02", name: "Câmara frigorífica Demo B", manufacturer: "Fabricante fictício", model: "Modelo Demo B", serial_number: "DEMO-FR-002", status: "active" },
      { id: ID.equipment[4], inspect_organisation_id: org, establishment_id: ID.establishment2, area_id: area[6], equipment_type: "congelador", code: "CG-02", name: "Arca congeladora Demo B", manufacturer: "Fabricante fictício", model: "Modelo Demo B", serial_number: "DEMO-CG-002", status: "active" },
      { id: ID.equipment[5], inspect_organisation_id: org, establishment_id: ID.establishment2, area_id: area[8], equipment_type: "forno", code: "FO-02", name: "Forno de cozinha Demo B", manufacturer: "Fabricante fictício", model: "Modelo Demo B", serial_number: "DEMO-FO-002", status: "active" },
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
    }, {
      id: "f7280000-0000-4000-8000-000000000002",
      inspect_organisation_id: org,
      establishment_id: ID.establishment2,
      party_id: ID.supplierParty,
      display_name: "Fornecedor Alimentar Demo B",
      supplier_reference: "FKT-DEMO-SUP-002",
      status: "active",
      notes: "Segundo fornecedor fictício; não representa entidade comercial real.",
    }],
    foodProducts: [
      { id: ID.foodProducts[0], inspect_organisation_id: org, establishment_id: establishment, product_code: "DEMO-PROD-001", name: "Pescada Demo", description: "Produto alimentar fictício para testar o fluxo de recepção.", category: "Pescado", storage_condition_text: "Condição ilustrativa; validar com documentação do fornecedor.", allergen_information: "Peixe — texto ilustrativo, confirmar rotulagem.", status: "active" },
      { id: ID.foodProducts[1], inspect_organisation_id: org, establishment_id: establishment, product_code: "DEMO-PROD-002", name: "Legumes Demo", description: "Produto vegetal fictício para testar o fluxo de recepção.", category: "Vegetais", storage_condition_text: "Condição ilustrativa; validar com documentação do fornecedor.", allergen_information: "Não determinado — confirmar informação do fornecedor.", status: "active" },
      { id: ID.foodProducts[2], inspect_organisation_id: org, establishment_id: establishment, product_code: "DEMO-PROD-003", name: "Preparado de refeição Demo", description: "Produto composto fictício para testar o fluxo de transformação.", category: "Preparados", storage_condition_text: "Condição ilustrativa; validar com documentação do fornecedor.", allergen_information: "Não determinado — confirmar ficha técnica.", status: "active" },
      { id: ID.foodProducts[3], inspect_organisation_id: org, establishment_id: ID.establishment2, product_code: "DEMO-PROD-004", name: "Pescado Demo B", description: "Produto alimentar fictício para o segundo estabelecimento.", category: "Pescado", storage_condition_text: "Condição ilustrativa; validar com documentação do fornecedor.", allergen_information: "Peixe — texto ilustrativo, confirmar rotulagem.", status: "active" },
      { id: ID.foodProducts[4], inspect_organisation_id: org, establishment_id: ID.establishment2, product_code: "DEMO-PROD-005", name: "Hortícolas Demo B", description: "Produto vegetal fictício para o segundo estabelecimento.", category: "Vegetais", storage_condition_text: "Condição ilustrativa; validar com documentação do fornecedor.", allergen_information: "Não determinado — confirmar informação do fornecedor.", status: "active" },
      { id: ID.foodProducts[5], inspect_organisation_id: org, establishment_id: ID.establishment2, product_code: "DEMO-PROD-006", name: "Preparado Demo B", description: "Produto composto fictício para testar transformação no segundo estabelecimento.", category: "Preparados", storage_condition_text: "Condição ilustrativa; validar com documentação do fornecedor.", allergen_information: "Não determinado — confirmar ficha técnica.", status: "active" },
    ],
  };
}
