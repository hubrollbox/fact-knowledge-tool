export type AttentionUrgencyInput = {
  dueDate: string | null;
  status: string;
};

/**
 * Orders the Core attention feed by the urgency shown to the user.
 * Inspect tasks marked as missed are overdue even if their scheduled date
 * is unexpectedly in the future; undated items remain at the end.
 */
export function sortAttentionItems<T extends AttentionUrgencyInput>(items: T[]): T[] {
  return [...items].sort((a, b) => {
    const aMissed = a.status === 'missed';
    const bMissed = b.status === 'missed';
    if (aMissed !== bMissed) return aMissed ? -1 : 1;

    if (!a.dueDate && !b.dueDate) return 0;
    if (!a.dueDate) return 1;
    if (!b.dueDate) return -1;
    return a.dueDate.localeCompare(b.dueDate);
  });
}
