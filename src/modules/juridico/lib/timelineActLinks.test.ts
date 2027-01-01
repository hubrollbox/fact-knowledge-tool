import { describe, expect, it } from 'vitest';
import { buildTimelineActLinks } from './timelineActLinks';

describe('FKT Lex timeline act links', () => {
  it('links documents and deadlines only to acts that explicitly reference them', () => {
    const result = buildTimelineActLinks(
      [],
      ['doc-1', 'doc-2'],
      ['deadline-1'],
      [
        { id: 'act-1', documentId: 'doc-1' },
        { id: 'act-2', deadlineId: 'deadline-1' },
        { id: 'act-3', documentId: 'unknown-doc' },
      ],
    );

    expect(result.documentActIds.get('doc-1')).toEqual(['act-1']);
    expect(result.deadlineActIds.get('deadline-1')).toEqual(['act-2']);
    expect(result.documentActIds.has('doc-2')).toBe(false);
  });

  it('links a fact to an act only through a document shared by both', () => {
    const result = buildTimelineActLinks(
      [
        { id: 'fact-1', documentIds: ['doc-1', 'doc-2'] },
        { id: 'fact-2', documentIds: ['doc-3'] },
      ],
      ['doc-1', 'doc-2', 'doc-3'],
      [],
      [
        { id: 'act-1', documentId: 'doc-1' },
        { id: 'act-2', documentId: 'doc-2' },
        { id: 'act-3', documentId: 'doc-4' },
      ],
    );

    expect(result.factActIds.get('fact-1')).toEqual(['act-1', 'act-2']);
    expect(result.factActIds.has('fact-2')).toBe(false);
  });

  it('does not duplicate an act linked through multiple shared documents', () => {
    const result = buildTimelineActLinks(
      [{ id: 'fact-1', documentIds: ['doc-1', 'doc-2'] }],
      ['doc-1', 'doc-2'],
      [],
      [{ id: 'act-1', documentId: 'doc-1' }, { id: 'act-1', documentId: 'doc-2' }],
    );

    expect(result.factActIds.get('fact-1')).toEqual(['act-1']);
  });
});
