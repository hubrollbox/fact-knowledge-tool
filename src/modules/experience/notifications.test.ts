import { beforeEach, describe, expect, it, vi } from 'vitest';
import { toast, useToast } from './notifications';

const notify = vi.hoisted(() => Object.assign(vi.fn(), { error: vi.fn(), dismiss: vi.fn() }));
vi.mock('sonner', () => ({ toast: notify }));

describe('legacy notification compatibility', () => {
  beforeEach(() => vi.clearAllMocks());

  it('forwards destructive notifications to the single error host', () => {
    toast({ title: 'Falha', description: 'Não guardado', variant: 'destructive' });
    expect(notify.error).toHaveBeenCalledWith('Falha', expect.objectContaining({ description: 'Não guardado' }));
    expect(notify).not.toHaveBeenCalled();
  });

  it('updates and dismisses the same notification identifier', () => {
    const item = toast({ title: 'A guardar', duration: 9000 });
    item.update({ title: 'Guardado' });
    expect(notify).toHaveBeenLastCalledWith('Guardado', expect.objectContaining({ id: item.id, duration: 9000 }));
    item.dismiss();
    expect(notify.dismiss).toHaveBeenCalledWith(item.id);
  });

  it('preserves global dismissal for existing hook consumers', () => {
    useToast().dismiss();
    expect(notify.dismiss).toHaveBeenCalledWith(undefined);
  });
});