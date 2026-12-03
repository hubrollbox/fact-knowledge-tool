-- Refresh the Perito FAQ draft after the amendment workflow was implemented.
UPDATE public.fkt_support_faq
SET answer = 'O módulo permite registar rectificações e adendas a observações, medições e entradas de análise, sem alterar o registo original. A rectificação identifica o registo corrigido e exige motivo; a adenda acrescenta informação sem invalidar a anterior. Ambas ficam associadas ao autor e à data registada pelo servidor. A funcionalidade está implementada na BD, mas ainda carece de validação autenticada na aplicação publicada.',
    reviewed_at = NULL,
    is_published = false
WHERE module = 'perito'
  AND question = 'Como são tratadas rectificações e adendas?';
