import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  download: vi.fn(),
  from: vi.fn(),
  toast: vi.fn(),
}));

vi.mock('@/integrations/supabase/client', () => ({
  supabase: {
    storage: {
      from: mocks.from,
    },
  },
}));

vi.mock('@/hooks/use-toast', () => ({
  toast: mocks.toast,
}));

import { openPrivateStorageFile } from './openPrivateStorageFile';

function createPopup() {
  return {
    location: { replace: vi.fn() },
    addEventListener: vi.fn(),
    opener: window,
    close: vi.fn(),
  } as unknown as Window;
}

describe('openPrivateStorageFile', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.from.mockReturnValue({ download: mocks.download });
    vi.stubGlobal('URL', {
      createObjectURL: vi.fn().mockReturnValue('blob:private-document'),
      revokeObjectURL: vi.fn(),
    });
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it('downloads the exact private object with the current Storage client and opens its blob', async () => {
    const popup = createPopup();
    vi.spyOn(window, 'open').mockReturnValue(popup);
    const file = new Blob(['document contents'], { type: 'application/pdf' });
    mocks.download.mockResolvedValue({ data: file, error: null });

    await openPrivateStorageFile('obras-documentos', 'workspace-a/obra-a/version-a/planta.pdf');

    expect(mocks.from).toHaveBeenCalledWith('obras-documentos');
    expect(mocks.download).toHaveBeenCalledWith('workspace-a/obra-a/version-a/planta.pdf');
    expect(URL.createObjectURL).toHaveBeenCalledWith(file);
    expect(popup.location.replace).toHaveBeenCalledWith('blob:private-document');
    expect(popup.opener).toBeNull();
    expect(popup.close).not.toHaveBeenCalled();
    expect(popup.addEventListener).toHaveBeenCalledWith('pagehide', expect.any(Function), { once: true });
    expect(mocks.toast).not.toHaveBeenCalled();
  });

  it('closes the temporary popup and reports a denied Storage download', async () => {
    const popup = createPopup();
    vi.spyOn(window, 'open').mockReturnValue(popup);
    mocks.download.mockResolvedValue({
      data: null,
      error: new Error('row-level security policy denied access'),
    });

    await openPrivateStorageFile('obras-documentos', 'workspace-b/obra-b/version-b/private.pdf');

    expect(popup.close).toHaveBeenCalledOnce();
    expect(mocks.toast).toHaveBeenCalledWith(expect.objectContaining({
      title: 'Acesso ao ficheiro recusado',
      description: 'row-level security policy denied access',
      variant: 'destructive',
    }));
    expect(URL.createObjectURL).not.toHaveBeenCalled();
  });

  it('does not request the object when the browser blocks the popup', async () => {
    vi.spyOn(window, 'open').mockReturnValue(null);

    await openPrivateStorageFile('obras-documentos', 'workspace-a/obra-a/version-a/planta.pdf');

    expect(mocks.from).not.toHaveBeenCalled();
    expect(mocks.download).not.toHaveBeenCalled();
    expect(mocks.toast).toHaveBeenCalledWith(expect.objectContaining({
      title: 'Não foi possível abrir o ficheiro',
      variant: 'destructive',
    }));
  });
});
