import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { renderHook, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const rpc = vi.hoisted(() => vi.fn());
const toast = vi.hoisted(() => vi.fn());

vi.mock('@/integrations/supabase/client', () => ({
  supabase: { rpc },
}));

vi.mock('@/hooks/use-toast', () => ({ toast }));

import { useEmitirRelatorioVisita } from './useRelatoriosEmitidos';

describe('useEmitirRelatorioVisita', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('emits a server-generated report using only the visit identifier', async () => {
    const report = {
      id: 'report-1',
      workspace_id: 'workspace-1',
      obra_id: 'obra-1',
      visita_id: 'visit-1',
      numero_versao: 3,
      relatorio_anterior_id: 'report-previous',
      estado: 'emitido',
      emitido_em: '2026-12-12T12:00:00.000Z',
      emitido_por: 'user-1',
      snapshot: { schema_version: '2', obra: { nome: 'Obra de teste' } },
    };

    const single = vi.fn().mockResolvedValue({ data: report, error: null });
    rpc.mockReturnValue({ single });

    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
    });
    const wrapper = ({ children }: { children: React.ReactNode }) => (
      <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
    );

    const { result } = renderHook(() => useEmitirRelatorioVisita('visit-1'), { wrapper });

    await result.current.mutateAsync();

    expect(rpc).toHaveBeenCalledOnce();
    expect(rpc).toHaveBeenCalledWith('emitir_relatorio_visita', {
      p_visita_id: 'visit-1',
    });
    expect(rpc.mock.calls[0]).toHaveLength(2);
    expect(single).toHaveBeenCalledOnce();
    await waitFor(() => {
      expect(toast).toHaveBeenCalledWith({
        title: 'Relatório emitido — versão 3',
      });
    });

    queryClient.clear();
  });

  it('rejects emission when the visit identifier is missing', async () => {
    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
    });
    const wrapper = ({ children }: { children: React.ReactNode }) => (
      <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
    );

    const { result } = renderHook(() => useEmitirRelatorioVisita(undefined), { wrapper });

    await expect(result.current.mutateAsync()).rejects.toThrow('Visita não identificada');
    expect(rpc).not.toHaveBeenCalled();
    queryClient.clear();
  });
});
