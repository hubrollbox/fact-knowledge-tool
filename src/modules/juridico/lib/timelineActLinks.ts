export interface TimelineFactLinkInput {
  id: string;
  documentIds: string[];
}

export interface TimelineActLinkInput {
  id: string;
  documentId?: string | null;
  deadlineId?: string | null;
}

export interface TimelineActLinks {
  factActIds: Map<string, string[]>;
  documentActIds: Map<string, string[]>;
  deadlineActIds: Map<string, string[]>;
}

/**
 * Builds only explicit cross-references: acts sharing a document or deadline.
 * A fact is linked to an act only through a document explicitly linked to both.
 */
export function buildTimelineActLinks(
  facts: TimelineFactLinkInput[],
  documentIds: string[],
  deadlineIds: string[],
  acts: TimelineActLinkInput[],
): TimelineActLinks {
  const documentSet = new Set(documentIds);
  const deadlineSet = new Set(deadlineIds);
  const documentActIds = new Map<string, string[]>();
  const deadlineActIds = new Map<string, string[]>();

  for (const act of acts) {
    if (act.documentId && documentSet.has(act.documentId)) {
      documentActIds.set(act.documentId, [...(documentActIds.get(act.documentId) ?? []), act.id]);
    }
    if (act.deadlineId && deadlineSet.has(act.deadlineId)) {
      deadlineActIds.set(act.deadlineId, [...(deadlineActIds.get(act.deadlineId) ?? []), act.id]);
    }
  }

  const factActIds = new Map<string, string[]>();
  for (const fact of facts) {
    const related = [...new Set(fact.documentIds.flatMap(id => documentActIds.get(id) ?? []))];
    if (related.length) factActIds.set(fact.id, related);
  }

  return { factActIds, documentActIds, deadlineActIds };
}
