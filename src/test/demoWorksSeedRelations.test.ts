import { describe, expect, it } from "vitest";
import { hasExpectedDemoRelations } from "../../supabase/functions/_shared/demoWorksSeed";

describe("hasExpectedDemoRelations", () => {
  const expected = [
    { id: "demo-1", workspace_id: "workspace-demo", obra_id: "obra-1" },
    { id: "demo-2", workspace_id: "workspace-demo", obra_id: "obra-1" },
  ];

  it("accepts the exact workspace and parent relations", () => {
    expect(hasExpectedDemoRelations(expected, expected)).toBe(true);
  });

  it("rejects a row that belongs to another workspace", () => {
    const actual = [
      expected[0],
      { ...expected[1], workspace_id: "workspace-real" },
    ];
    expect(hasExpectedDemoRelations(expected, actual)).toBe(false);
  });

  it("rejects a row linked to another parent record", () => {
    const actual = [
      expected[0],
      { ...expected[1], obra_id: "obra-other" },
    ];
    expect(hasExpectedDemoRelations(expected, actual)).toBe(false);
  });

  it("rejects missing or unexpected rows", () => {
    expect(hasExpectedDemoRelations(expected, [expected[0]])).toBe(false);
    expect(hasExpectedDemoRelations(expected, [...expected, { id: "extra", workspace_id: "workspace-demo" }])).toBe(false);
  });
});
