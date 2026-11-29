import { useEffect, useState } from 'react';

const selectionKey = (userId: string) => `fkt:core:active-workspace:${userId}`;
const selectionEvent = 'fkt:core:workspace-selection-changed';

export function getSelectedWorkspaceId(userId?: string | null): string | null {
  if (!userId || typeof window === 'undefined') return null;
  try {
    return window.localStorage.getItem(selectionKey(userId));
  } catch {
    return null;
  }
}

export function setSelectedWorkspaceId(userId: string, workspaceId: string | null) {
  if (typeof window === 'undefined') return;
  try {
    if (workspaceId) window.localStorage.setItem(selectionKey(userId), workspaceId);
    else window.localStorage.removeItem(selectionKey(userId));
  } catch {
    // The active workspace remains usable for this session even if storage is unavailable.
  }
  window.dispatchEvent(new Event(selectionEvent));
}

export function useSelectedWorkspaceId(userId?: string | null) {
  const [selectedId, setSelectedId] = useState<string | null>(() => getSelectedWorkspaceId(userId));

  useEffect(() => {
    setSelectedId(getSelectedWorkspaceId(userId));
    if (!userId || typeof window === 'undefined') return;

    const refresh = () => setSelectedId(getSelectedWorkspaceId(userId));
    const onStorage = (event: StorageEvent) => {
      if (event.key === selectionKey(userId)) refresh();
    };
    window.addEventListener(selectionEvent, refresh);
    window.addEventListener('storage', onStorage);
    return () => {
      window.removeEventListener(selectionEvent, refresh);
      window.removeEventListener('storage', onStorage);
    };
  }, [userId]);

  return selectedId;
}

export function resolveWorkspaceId<T extends { id: string; user_id?: string | null }>(
  workspaces: T[],
  selectedId: string | null,
  userId: string,
): string | null {
  if (selectedId && workspaces.some((workspace) => workspace.id === selectedId)) return selectedId;
  const owned = workspaces.find((workspace) => workspace.user_id === userId);
  if (owned) return owned.id;
  return workspaces.length === 1 ? workspaces[0].id : null;
}
