import { describe, expect, it } from 'vitest';
import { filterKnowledgeFaqs, getPublicKnowledgeFaqs, getSupportModuleLabel, getVisibleSupportModules, groupKnowledgeFaqs } from './supportFaq';

const faqs = [
  { id: '1', module: 'core', category: 'Permissões', question: 'Como altero permissões?', answer: 'Aceda ao workspace.', is_published: true, reviewed_at: '2026-12-01T10:00:00Z' },
  { id: '2', module: 'works', category: 'Diário', question: 'Como registo uma visita?', answer: 'Abra o Diário de obra.', is_published: true },
  { id: '3', module: 'dev', category: 'Legado', question: 'FAQ antiga', answer: 'Histórico Dev.', is_published: true },
  { id: '4', module: 'core', category: 'Conta', question: 'FAQ em rascunho', answer: 'Não publicada.', is_published: false },
];

describe('support knowledge FAQ helpers', () => {
  it('shows only Core FAQs publicly while hiding module-specific operational instructions', () => {
    expect(getPublicKnowledgeFaqs(faqs).map((faq) => faq.id)).toEqual(['1']);
  });

  it('can include published module FAQs in the authenticated help area', () => {
    expect(getPublicKnowledgeFaqs(faqs, true).map((faq) => faq.id)).toEqual(['1', '2']);
  });

  it('preserves review metadata on public FAQ records', () => {
    expect(getPublicKnowledgeFaqs(faqs)[0].reviewed_at).toBe('2026-12-01T10:00:00Z');
  });

  it('searches all terms across question, answer, category and module label', () => {
    const results = filterKnowledgeFaqs(faqs, {
      query: 'permissoes workspace',
      moduleLabel: (module) => module === 'core' ? 'FKT Core' : module,
    });

    expect(results.map((faq) => faq.id)).toEqual(['1']);
  });

  it('matches Portuguese words without requiring diacritics to be typed', () => {
    expect(filterKnowledgeFaqs(faqs, { query: 'registo visita' }).map((faq) => faq.id)).toEqual(['2']);
  });

  it('applies module and category filters together with the search', () => {
    const results = filterKnowledgeFaqs(faqs, {
      module: 'works',
      category: 'Diário',
      query: 'diario obra',
    });

    expect(results.map((faq) => faq.id)).toEqual(['2']);
  });

  it('requires every search term to match', () => {
    expect(filterKnowledgeFaqs(faqs, { query: 'visita inexistente' })).toEqual([]);
  });

  it('groups FAQs by module and category while preserving their order', () => {
    const grouped = groupKnowledgeFaqs([
      ...faqs,
      { id: '5', module: 'core', category: 'Permissões', question: 'Outra pergunta?', answer: 'Outra resposta.', is_published: true },
    ]);

    expect(grouped.map((group) => ({
      module: group.module,
      category: group.category,
      ids: group.faqs.map((faq) => faq.id),
    }))).toEqual([
      { module: 'core', category: 'Permissões', ids: ['1', '5'] },
      { module: 'works', category: 'Diário', ids: ['2'] },
      { module: 'dev', category: 'Legado', ids: ['3'] },
      { module: 'core', category: 'Conta', ids: ['4'] },
    ]);
  });
});


describe('retired module visibility', () => {
  const modules = [{ value: 'core' }, { value: 'works' }, { value: 'dev' }];

  it('hides the retired module from ordinary user filters', () => {
    expect(getVisibleSupportModules(modules, false).map((module) => module.value)).toEqual(['core', 'works']);
  });

  it('keeps the legacy module available to Global Admin history filters', () => {
    expect(getVisibleSupportModules(modules, true).map((module) => module.value)).toEqual(['core', 'works', 'dev']);
  });

  it('uses a neutral label for legacy records outside administration', () => {
    expect(getSupportModuleLabel('dev', false, 'unused')).toBe('Registo legado');
    expect(getSupportModuleLabel('dev', true, 'unused')).toBe('Registo legado (módulo descontinuado)');
  });
});
