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

export function getPublicKnowledgeFaqs<T extends KnowledgeFaqRecord>(faqs: T[], includeModuleFaqs = false): T[] {
  return faqs.filter((faq) => faq.is_published && faq.module !== 'dev' && (includeModuleFaqs || faq.module === 'core'));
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

export type KnowledgeFaqGroup<T extends KnowledgeFaqRecord> = {
  module: T['module'];
  category: T['category'];
  faqs: T[];
};

export function groupKnowledgeFaqs<T extends KnowledgeFaqRecord>(
  faqs: T[],
): KnowledgeFaqGroup<T>[] {
  const groups = new Map<string, KnowledgeFaqGroup<T>>();

  faqs.forEach((faq) => {
    const key = `${faq.module}\u0000${faq.category}`;
    const group = groups.get(key);
    if (group) {
      group.faqs.push(faq);
    } else {
      groups.set(key, { module: faq.module, category: faq.category, faqs: [faq] });
    }
  });

  return [...groups.values()];
}


/** Keeps retired module identifiers available to administrators without exposing them in normal user filters. */
export function getVisibleSupportModules<T extends { value: string }>(modules: T[], canViewLegacy: boolean): T[] {
  return canViewLegacy ? modules : modules.filter((module) => module.value !== 'dev');
}

/** Legacy ticket labels are neutral for users; only Global Admin sees the retired module name. */
export function getSupportModuleLabel(module: string, canViewLegacy: boolean, fallback: string): string {
  if (module !== 'dev') return fallback;
  return canViewLegacy ? 'Registo legado (módulo descontinuado)' : 'Registo legado';
}
