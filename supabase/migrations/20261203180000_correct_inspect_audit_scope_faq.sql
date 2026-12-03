-- Align the published FKT Inspect FAQ with the approved audit-and-verification MVP scope.
-- Only the answer text is changed. Publication and review state remain untouched.

UPDATE public.fkt_support_faq
SET answer = 'O FKT Inspect está a ser preparado como uma ferramenta de auditorias e verificações de segurança alimentar e higiene na restauração. O âmbito previsto inclui preparar e executar auditorias, registar resultados por critério e respectivas evidências, identificar não conformidades, acompanhar acções correctivas e verificar posteriormente a sua implementação e eficácia. Não substitui o plano HACCP aplicável ao estabelecimento, a responsabilidade do operador alimentar nem o trabalho de um profissional competente. O módulo continua em preparação e estas capacidades não estão disponíveis para utilização geral.',
    updated_at = now()
WHERE id = 'fc2d0463-68e6-4d71-8637-4a6e2f322de0'
  AND module = 'inspect'
  AND question = 'Que trabalho pretende apoiar?';
