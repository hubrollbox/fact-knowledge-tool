/**
 * Sanitizes database/API errors before displaying to users.
 * Logs only a database error code; never serializes the error payload.
 */
export function formatDatabaseError(error: unknown): string {
  if (error && typeof error === 'object') {
    const err = error as { code?: unknown };
    const code = typeof err.code === 'string' && /^[0-9A-Z]{5}$/.test(err.code) ? err.code : 'unknown';
    console.error('database_operation_failed', { code });
    if (code === '23505') return 'Este registo já existe.';
    if (code === '23503') return 'Não é possível eliminar — item está em uso.';
    if (code === '23502') return 'Campo obrigatório em falta.';
    if (code === 'PGRST116') return 'Registo não encontrado.';
    if (code === '42501') return 'Sem permissão para esta operação.';
  }
  return 'Ocorreu um erro ao processar o pedido. Por favor, tente novamente.';
}
