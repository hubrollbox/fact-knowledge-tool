import { describe, expect, it } from 'vitest';
import { sortAttentionItems } from '@/components/dashboard/coreAttentionUtils';

describe('sortAttentionItems', () => {
  it('places missed monitoring tasks first, matching their overdue label', () => {
    const items = [
      { id: 'future', status: 'pending', dueDate: '2026-12-20' },
      { id: 'missed', status: 'missed', dueDate: '2026-12-20' },
      { id: 'today', status: 'pending', dueDate: '2026-12-10' },
    ];

    expect(sortAttentionItems(items).map((item) => item.id)).toEqual(['missed', 'today', 'future']);
  });

  it('orders dated items chronologically and leaves undated items last', () => {
    const items = [
      { id: 'undated', status: 'pending', dueDate: null },
      { id: 'later', status: 'pending', dueDate: '2026-12-12' },
      { id: 'earlier', status: 'pending', dueDate: '2026-12-09' },
    ];

    expect(sortAttentionItems(items).map((item) => item.id)).toEqual(['earlier', 'later', 'undated']);
  });

  it('does not mutate the source array', () => {
    const items = [
      { id: 'later', status: 'pending', dueDate: '2026-12-12' },
      { id: 'earlier', status: 'pending', dueDate: '2026-12-09' },
    ];

    sortAttentionItems(items);
    expect(items.map((item) => item.id)).toEqual(['later', 'earlier']);
  });
});
