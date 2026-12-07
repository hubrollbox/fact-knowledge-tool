import { describe, expect, it } from "vitest";
import { buildInspectDemoSeed } from "../../supabase/functions/_shared/demoInspectSeed";

describe("buildInspectDemoSeed", () => {
  const workspaceId = "b7100000-0000-4000-8000-000000000001";
  const users = {
    ownerId: "a7100000-0000-4000-8000-000000000001",
    editorId: "a7100000-0000-4000-8000-000000000002",
    editorId: "a7100000-0000-4000-8000-000000000003",
    viewerId: "a7100000-0000-4000-8000-000000000004",
  };

  it("builds a complete and deterministic Inspect foundation scenario", () => {
    const first = buildInspectDemoSeed(workspaceId, users);
    const second = buildInspectDemoSeed(workspaceId, users);
    expect(first).toEqual(second);
    expect(first.organisations).toHaveLength(1);
    expect(first.parties).toHaveLength(4);
    expect(first.clients).toHaveLength(2);
    expect(first.establishments).toHaveLength(2);
    expect(first.clientEstablishments).toHaveLength(2);
    expect(first.managerBootstrap).toHaveLength(2);
    expect(first.teamMemberships).toHaveLength(6);
    expect(first.areas).toHaveLength(10);
    expect(first.equipment).toHaveLength(6);
    expect(first.suppliers).toHaveLength(2);
    expect(first.foodProducts).toHaveLength(6);
  });

  it("uses unique stable IDs and keeps every row inside the same organisation and establishment", () => {
    const seed = buildInspectDemoSeed(workspaceId, users);
    const rows = [
      ...seed.organisations, ...seed.parties, ...seed.clients,
      ...seed.establishments, ...seed.clientEstablishments,
      ...seed.managerBootstrap, ...seed.teamMemberships,
      ...seed.areas, ...seed.equipment, ...seed.suppliers, ...seed.foodProducts,
    ];
    expect(new Set(rows.map(row => row.id)).size).toBe(rows.length);
    const organisationId = seed.organisations[0].id;
    const establishmentId = seed.establishments[0].id;
    expect(seed.organisations[0].workspace_id).toBe(workspaceId);
    expect(rows.filter(row => "inspect_organisation_id" in row)
      .every(row => row.inspect_organisation_id === organisationId)).toBe(true);
    expect(seed.clients[0].party_id).toBe(seed.parties.find(row => row.display_name === "Cliente Corporativo Demo")?.id);
    expect(seed.establishments[0].operator_party_id).toBe(seed.parties.find(row => row.display_name === "Operador Alimentar Demo")?.id);
    expect(seed.clientEstablishments[0].client_id).toBe(seed.clients[0].id);
    expect(seed.clientEstablishments[0].establishment_id).toBe(establishmentId);
    const establishmentIds = new Set(seed.establishments.map(row => row.id));
    expect(seed.clientEstablishments.every(row => establishmentIds.has(row.establishment_id))).toBe(true);
    expect([...seed.managerBootstrap, ...seed.teamMemberships].every(row => establishmentIds.has(row.establishment_id))).toBe(true);
    expect(seed.areas.every(row => establishmentIds.has(row.establishment_id))).toBe(true);
    expect(seed.equipment.every(row => establishmentIds.has(row.establishment_id) &&
      seed.areas.some(area => area.id === row.area_id && area.establishment_id === row.establishment_id))).toBe(true);
    expect(seed.suppliers.every(row => establishmentIds.has(row.establishment_id))).toBe(true);
    expect(seed.foodProducts.every(row => establishmentIds.has(row.establishment_id))).toBe(true);
  });

  it("separates Core bootstrap from manager-granted team roles without self-assignment", () => {
    const seed = buildInspectDemoSeed(workspaceId, users);
    expect(seed.managerBootstrap.map(row => [row.user_id, row.role])).toEqual([
      [users.editorId, "manager"], [users.editorId, "manager"],
    ]);
    expect(seed.teamMemberships.map(row => [row.user_id, row.role])).toEqual([
      [users.ownerId, "haccp_responsible"], [users.editorId, "staff"], [users.viewerId, "viewer"],
      [users.ownerId, "haccp_responsible"], [users.editorId, "staff"], [users.viewerId, "viewer"],
    ]);
    expect(new Set([...seed.managerBootstrap, ...seed.teamMemberships].map(row => row.user_id)).size).toBe(4);
    expect(seed.managerBootstrap.every(row => row.user_id !== users.ownerId)).toBe(true);
  });

  it("does not fabricate actor fields or operational/audit evidence", () => {
    const seed = buildInspectDemoSeed(workspaceId, users);
    const rows = Object.values(seed).flat();
    for (const row of rows) {
      expect(row).not.toHaveProperty("created_by");
      expect(row).not.toHaveProperty("updated_by");
      expect(row).not.toHaveProperty("approved_by");
      expect(row).not.toHaveProperty("recorded_by");
    }
    expect(seed).not.toHaveProperty("monitoringRecords");
    expect(seed).not.toHaveProperty("cleaningRecords");
    expect(seed).not.toHaveProperty("receiptEvents");
    expect(seed).not.toHaveProperty("haccpVersionEvents");
  });

  it("marks illustrative product information as requiring real validation", () => {
    const seed = buildInspectDemoSeed(workspaceId, users);
    expect(seed.foodProducts.every(row =>
      String(row.storage_condition_text).includes("ilustrativa") &&
      String(row.allergen_information).includes("confirmar")
    )).toBe(true);
    expect(seed.establishments[0].operator_identification_status).toBe("not_applicable");
  });
});
