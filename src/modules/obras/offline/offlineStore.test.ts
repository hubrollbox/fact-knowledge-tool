import { describe, expect, it, vi } from 'vitest';
import { criarOperacaoOffline, isFalhaDeLigacao, compararCamposOffline, combinarEdicaoOffline, prepararOperacaoParaManterLocal, filtrarFotosDisponiveisSemLigacao, isWorksOfflineSnapshotFresh, WORKS_OFFLINE_SNAPSHOT_TTL_MS } from './offlineStore';

describe('offlineStore', () => {
  it('cria operações pendentes com tentativas a zero e sem erro', () => {
    const operation = criarOperacaoOffline({
      id: 'stable-id',
      userId: 'user-1',
      workspaceId: 'workspace-1',
      entity: 'visita',
      payload: { id: 'stable-id', obra_id: 'obra-1' },
    });

    expect(operation.id).toBe('stable-id');
    expect(operation.attempts).toBe(0);
    expect(operation.lastError).toBeNull();
    expect(Number.isNaN(Date.parse(operation.createdAt))).toBe(false);
  });

  it('reconhece erros de rede e não classifica erros funcionais como offline', () => {
    vi.stubGlobal('navigator', { onLine: true });
    expect(isFalhaDeLigacao(new TypeError('Failed to fetch'))).toBe(true);
    expect(isFalhaDeLigacao(new Error('violates row-level security policy'))).toBe(false);
    vi.unstubAllGlobals();
  });

  it('trata a ausência de ligação como falha de rede mesmo sem erro explícito', () => {
    vi.stubGlobal('navigator', { onLine: false });
    expect(isFalhaDeLigacao(null)).toBe(true);
    vi.unstubAllGlobals();
  });
});

describe('comparação de versões offline', () => {
  it('identifica apenas os campos alterados no servidor', () => {
    const base = { titulo: 'Fissura', gravidade: 'media', descricao: 'Inicial' };
    const remote = { titulo: 'Fissura estrutural', gravidade: 'media', descricao: 'Inicial' };
    expect(compararCamposOffline(base, remote, ['titulo', 'gravidade', 'descricao'])).toEqual(['titulo']);
  });

  it('considera null e campo ausente equivalentes e não acusa falso conflito', () => {
    const base = { notas: null, tecnico: 'Ana' };
    const remote = { tecnico: 'Ana' };
    expect(compararCamposOffline(base, remote, ['notas', 'tecnico'])).toEqual([]);
  });

  it('detecta conflito quando ambos alteraram o mesmo campo', () => {
    const base = { descricao: 'Original' };
    const local = { descricao: 'Alteração local' };
    const remote = { descricao: 'Alteração remota' };
    expect(compararCamposOffline(base, remote, Object.keys(local))).toEqual(['descricao']);
  });
});

describe('composição de edições offline', () => {
  it('mantém o registo completo e acumula alterações feitas em momentos diferentes', () => {
    const first = combinarEdicaoOffline(
      { id: 'r1', titulo: 'Original', gravidade: 'media', descricao: 'Texto inicial' },
      undefined,
      { titulo: 'Título local' },
    );
    const second = combinarEdicaoOffline(
      { id: 'r1', titulo: 'Original', gravidade: 'media', descricao: 'Texto inicial' },
      first.payload,
      { gravidade: 'alta' },
      first.changedFields,
    );

    expect(second.payload).toEqual({
      id: 'r1',
      titulo: 'Título local',
      gravidade: 'alta',
      descricao: 'Texto inicial',
    });
    expect(second.changedFields.sort()).toEqual(['gravidade', 'titulo']);
  });

  it('não inclui identificadores nem metadados nos campos alterados', () => {
    const result = combinarEdicaoOffline(
      { id: 'r2', workspace_id: 'w1', titulo: 'A' },
      undefined,
      { id: 'r2', workspace_id: 'w1', titulo: 'B' },
    );
    expect(result.changedFields).toEqual(['titulo']);
  });
});


describe('disponibilidade de fotografias sem ligação', () => {
  it('oculta fotografias já submetidas e mantém apenas capturas por enviar', () => {
    const photos = [
      { id: 'submitted-1', pending: false, url: 'https://example.invalid/photo' },
      { id: 'pending-1', pending: true, cachedBlob: new Blob(['new capture']) },
      { id: 'submitted-2', pending: false, url: 'https://example.invalid/photo-2' },
    ];

    expect(filtrarFotosDisponiveisSemLigacao(photos)).toEqual([photos[1]]);
  });

  it('não apresenta fotografias submetidas quando não existem capturas pendentes', () => {
    expect(filtrarFotosDisponiveisSemLigacao([
      { id: 'submitted-1', pending: false },
    ])).toEqual([]);
  });
});

describe('resolução de conflitos de criação offline', () => {
  it('converte a escolha de manter a versão local numa actualização baseada na versão remota', () => {
    const current = {
      id: 'record-1',
      userId: 'user-1',
      workspaceId: 'workspace-1',
      entity: 'visita' as const,
      operationType: 'create' as const,
      payload: { id: 'record-1', workspace_id: 'workspace-1', titulo: 'Título local', notas: 'Igual' },
      conflictRemote: { id: 'record-1', workspace_id: 'workspace-1', titulo: 'Título remoto', notas: 'Igual' },
      createdAt: '2026-11-28T00:00:00.000Z',
      attempts: 3,
      lastError: 'Conflito de sincronização',
    };
    const resolved = prepararOperacaoParaManterLocal(current);
    expect(resolved.operationType).toBe('update');
    expect(resolved.basePayload).toEqual(current.conflictRemote);
    expect(resolved.changedFields).toEqual(['titulo']);
    expect(resolved.conflictRemote).toBeNull();
    expect(resolved.attempts).toBe(0);
    expect(resolved.lastError).toBeNull();
  });
});


describe('isWorksOfflineSnapshotFresh', () => {
  const now = Date.parse('2026-12-04T15:00:00.000Z');

  it('accepts a snapshot within the 24-hour window', () => {
    expect(isWorksOfflineSnapshotFresh({
      savedAt: new Date(now - 60 * 60 * 1000).toISOString(),
    }, now)).toBe(true);
  });

  it('accepts the exact 24-hour boundary', () => {
    expect(isWorksOfflineSnapshotFresh({
      savedAt: new Date(now - WORKS_OFFLINE_SNAPSHOT_TTL_MS).toISOString(),
    }, now)).toBe(true);
  });

  it('rejects a snapshot older than 24 hours', () => {
    expect(isWorksOfflineSnapshotFresh({
      savedAt: new Date(now - WORKS_OFFLINE_SNAPSHOT_TTL_MS - 1).toISOString(),
    }, now)).toBe(false);
  });

  it('rejects future timestamps when the device clock moved backwards', () => {
    expect(isWorksOfflineSnapshotFresh({
      savedAt: new Date(now + 1).toISOString(),
    }, now)).toBe(false);
  });

  it('rejects invalid timestamps', () => {
    expect(isWorksOfflineSnapshotFresh({ savedAt: 'not-a-date' }, now)).toBe(false);
  });
});
