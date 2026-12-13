export type KnowledgeFaqRecord = {
  module: string;
  category: string;
  question: string;
  answer: string;
  is_published: boolean;
  reviewed_at?: string | null;
};

export function normalizeFaqSearchText(value: string): string {
  return value
    .toLocaleLowerCase('pt-PT')
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '');
}

export function getPublicKnowledgeFaqs<T extends KnowledgeFaqRecord>(faqs: T[]): T[] {
  return faqs.filter((faq) => faq.is_published && faq.module !== 'dev');
}

export function filterKnowledgeFaqs<T extends KnowledgeFaqRecord>(
  faqs: T[],
  options: {
    module?: string | 'all';
    category?: string | 'all';
    query?: string;
    moduleLabel?: (module: T['module']) => string;
  } = {},
): T[] {
  const { module = 'all', category = 'all', query = '', moduleLabel = (value) => value } = options;
  const terms = normalizeFaqSearchText(query.trim()).split(/\s+/).filter(Boolean);

  return faqs.filter((faq) => {
    if (module !== 'all' && faq.module !== module) return false;
    if (category !== 'all' && faq.category !== category) return false;

    const haystack = normalizeFaqSearchText(
      [faq.question, faq.answer, faq.category, moduleLabel(faq.module)].join(' '),
    );

    return terms.every((term) => haystack.includes(term));
  });
}
