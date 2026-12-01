import { describe, expect, it } from "vitest";
import { hasExpectedDemoRelations } from "../../supabase/functions/_shared/demoWorksSeed";

describe("hasExpectedDemoRelations", () => {
  const expected = [
    {
      id: "action-1",
      workspace_id: "workspace-demo",
      obra_id: "obra-1",
      ocorrencia_id: "occurrence-1",
      visita_id: "visit-1",
    },
    {
      id: "action-2",
      workspace_id: "workspace-demo",
      obra_id: "obra-1",
      ocorrencia_id: "occurrence-2",
      visita_id: "visit-2",
    },
  ];

  it("accepts exact workspace and all parent relations", () => {
    expect(hasExpectedDemoRelations(expected, expected)).toBe(true);
  });

  it("rejects a row that belongs to another workspace", () => {
    const actual = [expected[0], { ...expected[1], workspace_id: "workspace-real" }];
    expect(hasExpectedDemoRelations(expected, actual)).toBe(false);
  });

  it("rejects a divergent obra relation", () => {
    const actual = [expected[0], { ...expected[1], obra_id: "obra-other" }];
    expect(hasExpectedDemoRelations(expected, actual)).toBe(false);
  });

  it("rejects a divergent occurrence relation", () => {
    const actual = [expected[0], { ...expected[1], ocorrencia_id: "occurrence-other" }];
    expect(hasExpectedDemoRelations(expected, actual)).toBe(false);
  });

  it("rejects a divergent visit relation", () => {
    const actual = [expected[0], { ...expected[1], visita_id: "visit-other" }];
    expect(hasExpectedDemoRelations(expected, actual)).toBe(false);
  });

  it("allows a valid subset during preflight but requires all rows after insertion", () => {
    expect(hasExpectedDemoRelations(expected, [expected[0]], false)).toBe(true);
    expect(hasExpectedDemoRelations(expected, [expected[0]])).toBe(false);
  });

  it("rejects missing or unexpected rows after insertion", () => {
    expect(hasExpectedDemoRelations(expected, [...expected, { id: "extra", workspace_id: "workspace-demo" }])).toBe(false);
  });
});
