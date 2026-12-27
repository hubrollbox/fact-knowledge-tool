CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SET search_path TO extensions, public;

SELECT plan(13);

SELECT ok(
  EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid='public.fkt_support_faq'::regclass
      AND conname='fkt_support_faq_module_check'
      AND pg_get_constraintdef(oid) LIKE '%fleet%'
  ),
  'A FAQ pública aceita o código interno do módulo Frotas'
);

SELECT ok(
  EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid='public.fkt_support_tickets'::regclass
      AND conname='fkt_support_tickets_module_check'
      AND pg_get_constraintdef(oid) LIKE '%fleet%'
  ),
  'Os pedidos de suporte aceitam o código interno do módulo Frotas'
);

SELECT ok(
  EXISTS (SELECT 1 FROM public.fkt_support_faq
    WHERE module='fleet' AND is_published
      AND question='O que é o FKT Frotas?'
      AND answer ILIKE '%activos, pessoas, afectações%'
      AND answer ILIKE '%activação controlada%'),
  'A FAQ pública descreve o âmbito implementado e a activação controlada'
);

SELECT ok(
  EXISTS (SELECT 1 FROM public.fkt_support_faq
    WHERE module='fleet' AND is_published
      AND question='Posso importar relatórios da Uber e da Bolt?'
      AND answer ILIKE '%formato especificamente validado%'
      AND answer ILIKE '%não existe sincronização automática%'
      AND answer ILIKE '%API%'),
  'A FAQ não promete formatos Uber/Bolt ou integrações não validadas'
);

SELECT ok(
  EXISTS (SELECT 1 FROM public.fkt_support_faq
    WHERE module='fleet' AND is_published
      AND question='O FKT Frotas já está disponível?'
      AND answer ILIKE '%activação expressa pelo Administrador Global%'
      AND answer ILIKE '%não está disponível para contratação%'),
  'A FAQ distingue activação controlada de disponibilidade pública'
);

SELECT ok(
  EXISTS (SELECT 1 FROM public.fkt_support_faq
    WHERE module='fleet' AND is_published
      AND question='O FKT Frotas calcula automaticamente o lucro?'
      AND answer ILIKE '%não substitui contabilidade certificada%'
      AND answer ILIKE '%revisão humana%'),
  'A FAQ evita alegações não sustentadas sobre lucro líquido'
);

SELECT ok(
  EXISTS (SELECT 1 FROM public.fkt_support_faq
    WHERE module='fleet' AND is_published
      AND question='Como funcionam os alertas de manutenção?'
      AND answer ILIKE '%leitura mais recente%'
      AND answer ILIKE '%não estimam quilometragem futura%'),
  'A FAQ explica os alertas de manutenção baseados no odómetro'
);

SELECT ok(
  EXISTS (SELECT 1 FROM public.fkt_support_faq
    WHERE module='fleet' AND is_published
      AND question='Que eventos posso registar?'
      AND answer ILIKE '%não são editados nem eliminados%'
      AND answer ILIKE '%compromisso a pagar na Tesouraria%'),
  'A FAQ explica o histórico append-only e a ligação dos custos à Tesouraria'
);

SELECT ok(
  EXISTS (SELECT 1 FROM public.fkt_support_faq
    WHERE module='fleet' AND is_published
      AND question='Que informação está prevista no FKT Frotas?'
      AND answer ILIKE '%versões contratuais%'
      AND answer ILIKE '%compromissos a receber%'
      AND answer ILIKE '%importação/exportação CSV%'),
  'A FAQ descreve os fluxos operacionais e financeiros implementados'
);

SELECT ok(
  EXISTS (SELECT 1 FROM public.fkt_support_faq
    WHERE module='fleet' AND is_published
      AND question='Como são registadas as receitas dos contratos Frotas?'
      AND answer ILIKE '%compromissos a receber%'
      AND answer ILIKE '%não cria movimento de caixa%'
      AND answer ILIKE '%liquidação na Tesouraria%'),
  'A FAQ explica compromisso contratual e recebimento efectivo sem confundir caixa'
);

SELECT ok(
  EXISTS (SELECT 1 FROM public.fkt_support_faq
    WHERE module='fleet' AND is_published
      AND question='O custo dos eventos é visível a todos os utilizadores?'
      AND answer ILIKE '%permissões%'
      AND answer ILIKE '%não representa um pagamento efectuado%'),
  'A FAQ respeita permissões económicas e distingue compromisso de pagamento'
);

SELECT ok(
  NOT EXISTS (SELECT 1 FROM public.fkt_support_faq
    WHERE module='fleet' AND is_published
      AND (answer ILIKE '%ainda não está disponível para utilização%'
        OR answer ILIKE '%ainda não estão disponíveis para utilização%')),
  'As FAQ publicadas já não apresentam como indisponíveis as funcionalidades implementadas'
);

SELECT ok(
  EXISTS (SELECT 1 FROM public.fkt_support_faq
    WHERE module='fleet' AND is_published
      AND question='Como são registadas as receitas dos contratos Frotas?'
      AND answer ILIKE '%compromissos a receber%'
      AND answer ILIKE '%liquidação na Tesouraria%'),
  'A pergunta de receitas dos contratos usa a nomenclatura pública FKT Frotas'
);

SELECT * FROM finish();
