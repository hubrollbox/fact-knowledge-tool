import { describe, expect, it } from "vitest";
import { buildWorksDemoSeed } from "../../supabase/functions/_shared/demoWorksSeed";

describe("buildWorksDemoSeed", () => {
  const now = new Date("2026-12-01T12:00:00.000Z");
  const workspaceId = "b7100000-0000-4000-8000-000000000001";
  const ownerId = "a7100000-0000-4000-8000-000000000001";
  const editorId = "a7100000-0000-4000-8000-000000000002";

  it("prepara um cenário completo de obras, visitas, ocorrências e acções", () => {
    const seed = buildWorksDemoSeed(workspaceId, ownerId, editorId, now);
    expect(seed.obras).toHaveLength(3);
    expect(seed.visitas).toHaveLength(5);
    expect(seed.ocorrencias).toHaveLength(5);
    expect(seed.acoes).toHaveLength(5);
  });

  it("usa IDs únicos e mantém todas as relações dentro do workspace", () => {
    const seed = buildWorksDemoSeed(workspaceId, ownerId, editorId, now);
    const all = [...seed.obras, ...seed.visitas, ...seed.ocorrencias, ...seed.acoes];
    expect(new Set(all.map((row) => row.id)).size).toBe(all.length);
    expect(all.every((row) => row.workspace_id === workspaceId)).toBe(true);
    const obras = new Set(seed.obras.map((row) => row.id));
    const visitas = new Map(seed.visitas.map((row) => [row.id, row.obra_id]));
    const ocorrencias = new Map(seed.ocorrencias.map((row) => [row.id, row.obra_id]));
    expect(seed.visitas.every((row) => obras.has(row.obra_id))).toBe(true);
    expect(seed.ocorrencias.every((row) => obras.has(row.obra_id) && visitas.get(row.visita_id) === row.obra_id)).toBe(true);
    expect(seed.acoes.every((row) =>
      obras.has(row.obra_id) &&
      ocorrencias.get(row.ocorrencia_id) === row.obra_id &&
      visitas.get(row.visita_id) === row.obra_id
    )).toBe(true);
  });

  it("preenche os campos de autoria e as datas de execução", () => {
    const seed = buildWorksDemoSeed(workspaceId, ownerId, editorId, now);
    expect(seed.visitas.every((row) => row.created_by === ownerId && row.created_by_name)).toBe(true);
    expect(seed.acoes.every((row) => row.responsavel_user_id === editorId)).toBe(true);
    expect(seed.acoes.filter((row) => row.estado === "concluida").every((row) => Boolean(row.concluida_em))).toBe(true);
  });
});
