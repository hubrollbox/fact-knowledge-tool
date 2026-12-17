/**
 * Prevents cached data from one workspace being rendered in another workspace.
 * An unresolved workspace context must never expose previously loaded items.
 */
export function getWorkspaceScopedItems<T>(
  items: T[],
  itemsWorkspaceId: string | null,
  activeWorkspaceId: string | null,
): T[] {
  if (!activeWorkspaceId || itemsWorkspaceId !== activeWorkspaceId) return [];
  return items;
}
