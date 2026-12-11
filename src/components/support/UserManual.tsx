import { useEffect, useMemo, useState } from 'react';
import { BookOpen, ChevronDown, ChevronRight } from 'lucide-react';
import manualMarkdown from '../../../docs/support/FKT-GUIA-DO-UTILIZADOR.md?raw';
import { normalizeFaqSearchText } from '@/lib/supportFaq';

type Chapter = { id: string; title: string; content: string };

const chapters: Chapter[] = manualMarkdown
  .split(/(?=^## )/m)
  .filter((section) => section.startsWith('## '))
  .map((section) => {
    const [heading, ...body] = section.split('\n');
    const title = heading.replace(/^##\s+/, '').trim();
    return {
      id: title.toLocaleLowerCase('pt-PT').replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-|-$/g, ''),
      title,
      content: body.join('\n').trim(),
    };
  });

function renderInline(text: string) {
  return text.split(/(\*\*[^*]+\*\*|`[^`]+`)/g).map((part, index) => {
    if (part.startsWith('**') && part.endsWith('**')) {
      return <strong key={index} className="font-semibold text-foreground">{part.slice(2, -2)}</strong>;
    }
    if (part.startsWith('`') && part.endsWith('`')) {
      return <code key={index} className="rounded bg-muted px-1.5 py-0.5 text-[0.9em]">{part.slice(1, -1)}</code>;
    }
    return part;
  });
}

function renderMarkdown(content: string) {
  const lines = content.split('\n');
  const blocks: Array<{ type: 'heading' | 'paragraph' | 'ordered' | 'unordered'; lines: string[] }> = [];

  lines.forEach((line) => {
    const trimmed = line.trim();
    if (!trimmed) return;
    const type = /^###\s/.test(trimmed) ? 'heading'
      : /^\d+\.\s/.test(trimmed) ? 'ordered'
      : /^-\s/.test(trimmed) ? 'unordered'
      : 'paragraph';
    const current = blocks[blocks.length - 1];
    if (type === 'heading' || type === 'paragraph' || !current || current.type !== type) {
      blocks.push({ type, lines: [trimmed] });
    } else {
      current.lines.push(trimmed);
    }
  });

  return blocks.map((block, index) => {
    if (block.type === 'heading') {
      return <h3 key={index} className="pt-3 text-base font-semibold tracking-tight">{renderInline(block.lines[0].replace(/^###\s+/, ''))}</h3>;
    }
    if (block.type === 'ordered' || block.type === 'unordered') {
      const List = block.type === 'ordered' ? 'ol' : 'ul';
      return (
        <List key={index} className={block.type === 'ordered' ? 'list-decimal space-y-2 pl-6' : 'list-disc space-y-2 pl-6'}>
          {block.lines.map((line, itemIndex) => (
            <li key={itemIndex} className="pl-1 leading-7">
              {renderInline(line.replace(block.type === 'ordered' ? /^\d+\.\s+/ : /^-\s+/, ''))}
            </li>
          ))}
        </List>
      );
    }
    return <p key={index} className="leading-7 text-muted-foreground">{renderInline(block.lines.join(' '))}</p>;
  });
}

export function UserManual({ query = '' }: { query?: string }) {
  const [selectedChapter, setSelectedChapter] = useState<string | null>(null);
  const [expanded, setExpanded] = useState(false);

  useEffect(() => {
    if (query.trim()) setExpanded(true);
  }, [query]);

  const visibleChapters = useMemo(() => {
    const terms = normalizeFaqSearchText(query.trim()).split(/\s+/).filter(Boolean);
    if (!terms.length) return chapters;
    return chapters.filter((chapter) => {
      const searchable = normalizeFaqSearchText(chapter.title + ' ' + chapter.content);
      return terms.every((term) => searchable.includes(term));
    });
  }, [query]);
  const selected = visibleChapters.find((chapter) => chapter.id === selectedChapter);

  return (
    <section className="space-y-4 rounded-xl border border-border bg-card p-4 sm:p-6">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex items-center gap-2 text-sm font-medium text-muted-foreground"><BookOpen className="h-4 w-4" /> Manual oficial</div>
          <h2 className="mt-1 text-xl font-semibold tracking-tight">Manual de Utilizador FKT</h2>
          <p className="mt-1 text-sm leading-6 text-muted-foreground">Consulte os capítulos do manual versionado no repositório. As instruções operacionais estão limitadas aos percursos documentados e os restantes módulos são apresentados apenas quanto ao seu âmbito.</p>
          {query.trim() && <p className="mt-2 text-xs text-muted-foreground">{visibleChapters.length} {visibleChapters.length === 1 ? 'capítulo encontrado' : 'capítulos encontrados'} no manual.</p>}
        </div>
        <button type="button" onClick={() => setExpanded((value) => !value)} className="inline-flex min-h-9 items-center gap-2 self-start rounded-md border border-input px-3 py-2 text-sm hover:bg-accent">
          {expanded ? 'Ocultar capítulos' : 'Mostrar capítulos'}
          <ChevronDown className={`h-4 w-4 transition-transform ${expanded ? '' : '-rotate-90'}`} />
        </button>
      </div>

      {expanded && (
        <>
          {visibleChapters.length ? (
            <nav aria-label="Capítulos do manual" className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
              {visibleChapters.map((chapter, index) => (
                <button
                  type="button"
                  key={chapter.id}
                  onClick={() => setSelectedChapter((current) => current === chapter.id ? null : chapter.id)}
                  aria-pressed={selectedChapter === chapter.id}
                  className={`flex min-h-12 items-center justify-between gap-3 rounded-lg border px-3 py-2 text-left text-sm transition-colors hover:bg-accent ${selectedChapter === chapter.id ? 'border-primary bg-accent' : 'border-border'}`}
                >
                  <span>{chapter.title}</span>
                  {selectedChapter === chapter.id ? <ChevronDown className="h-4 w-4 shrink-0" /> : <ChevronRight className="h-4 w-4 shrink-0" />}
                </button>
              ))}
            </nav>
          ) : (
            <p className="rounded-lg border border-dashed border-border p-5 text-sm text-muted-foreground">Não encontrámos capítulos do manual com esses termos. Experimente outra expressão.</p>
          )}

          {selected ? (
            <article className="space-y-4 border-t border-border pt-5">
              <h3 className="text-lg font-semibold">{selected.title}</h3>
              <div className="space-y-3 text-sm">{renderMarkdown(selected.content)}</div>
            </article>
          ) : visibleChapters.length > 0 ? (
            <p className="border-t border-border pt-4 text-sm text-muted-foreground">Seleccione um capítulo para consultar os passos, os resultados esperados e as limitações correspondentes.</p>
          ) : null}
        </>
      )}
    </section>
  );
}
