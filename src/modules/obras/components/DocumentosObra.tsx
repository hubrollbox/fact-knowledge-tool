import { useRef, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Loader2, Plus, Upload, ExternalLink } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { useObrasWorkspace } from '../hooks/useObrasWorkspace';
import { useVisitas, useOcorrencias } from '../hooks/useObras';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { toast } from '@/hooks/use-toast';
import { openPrivateStorageFile } from '@/lib/openPrivateStorageFile';

const BUCKET = 'obras-documentos';
const MAX_SIZE = 25 * 1024 * 1024;
const ALLOWED = new Set([
  'application/pdf',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  'text/plain',
  'image/jpeg',
  'image/png',
]);

type Props = { obraId: string; canWrite: boolean };

export function DocumentosObra({ obraId, canWrite }: Props) {
  const workspaceId = useObrasWorkspace();
  const queryClient = useQueryClient();
  const versionInput = useRef<HTMLInputElement>(null);
  const [versionFor, setVersionFor] = useState<string | null>(null);
  const [titulo, setTitulo] = useState('');
  const [categoria, setCategoria] = useState('outro');
  const [origem, setOrigem] = useState('');
  const [identificador, setIdentificador] = useState('');
  const [codigoDesenho, setCodigoDesenho] = useState('');
  const [revisaoInicial, setRevisaoInicial] = useState('');
  const [revisoesPorDocumento, setRevisoesPorDocumento] = useState<Record<string, string>>({});
  const [dataDocumento, setDataDocumento] = useState('');
  const [notas, setNotas] = useState('');
  const [visitaId, setVisitaId] = useState('');
  const [ocorrenciaId, setOcorrenciaId] = useState('');

  const { data: visitas } = useVisitas(obraId);
  const { data: ocorrencias } = useOcorrencias(obraId);
  const visitasLista = (visitas ?? []) as Array<{ id: string; data_visita: string; tecnico: string | null }>;
  const ocorrenciasLista = (ocorrencias ?? []) as Array<{ id: string; titulo: string }>;

  const { data, isLoading, isError } = useQuery({
    queryKey: ['obras-documentos', workspaceId, obraId],
    enabled: !!obraId && !!workspaceId,
    staleTime: 30 * 1000,
    refetchInterval: 60 * 1000,
    refetchOnWindowFocus: true,
    queryFn: async () => {
      const [docs, versions, links, authors] = await Promise.all([
        supabase.from('obras_documentos').select('*').eq('workspace_id', workspaceId!).eq('obra_id', obraId).order('created_at', { ascending: false }),
        supabase.from('obras_documento_versoes').select('*').eq('workspace_id', workspaceId!).eq('obra_id', obraId).order('numero_versao', { ascending: false }),
        supabase.from('obras_documentos_ligacoes').select('*').eq('workspace_id', workspaceId!).eq('obra_id', obraId),
        supabase.rpc('works_list_document_version_authors', { _workspace_id: workspaceId!, _obra_id: obraId }),
      ]);
      if (docs.error) throw docs.error;
      if (versions.error) throw versions.error;
      if (links.error) throw links.error;
      if (authors.error) throw authors.error;
      return {
        documentos: docs.data ?? [],
        versoes: versions.data ?? [],
        ligacoes: links.data ?? [],
        autores: authors.data ?? [],
      };
    },
  });

  const refresh = () => queryClient.invalidateQueries({ queryKey: ['obras-documentos', workspaceId, obraId] });

  const uploadNew = useMutation({
    mutationFn: async (file: File) => {
      if (!workspaceId) throw new Error('Não foi possível identificar o espaço de trabalho.');
      if (!file || !ALLOWED.has(file.type)) throw new Error('Formato não permitido. Utilize PDF, DOCX, XLSX, PPTX, TXT, JPG ou PNG.');
      if (file.size < 1 || file.size > MAX_SIZE) throw new Error('O ficheiro tem de ter conteúdo e não pode exceder 25 MB.');
      if (!titulo.trim()) throw new Error('Indique o título do documento.');
      if (categoria === 'desenho_tecnico' && (!codigoDesenho.trim() || !revisaoInicial.trim())) throw new Error('Para um desenho técnico, indique o código e a revisão inicial.');

      const form = new FormData();
      form.set('obra_id', obraId);
      form.set('titulo', titulo.trim());
      form.set('categoria', categoria);
      form.set('entidade_origem', origem.trim());
      form.set('identificador', identificador.trim());
      form.set('codigo_desenho', codigoDesenho.trim());
      form.set('data_documento', dataDocumento);
      form.set('notas', notas.trim());
      form.set('revisao', revisaoInicial.trim());
      form.set('visita_id', visitaId);
      form.set('ocorrencia_id', ocorrenciaId);
      form.set('file', file, file.name);
      const { data: result, error } = await supabase.functions.invoke('upload-works-document', { body: form });
      if (error) throw error;
      if (!result?.id || result.security_status !== 'clean') throw new Error(result?.error ?? 'O documento não foi aprovado pela análise de segurança.');
      return result.id as string;
    },
    onSuccess: () => {
      setTitulo(''); setOrigem(''); setIdentificador(''); setCodigoDesenho(''); setRevisaoInicial(''); setDataDocumento(''); setNotas('');
      setVisitaId(''); setOcorrenciaId(''); setCategoria('outro');
      refresh();
      toast({ title: 'Documento arquivado' });
    },
    onError: (error: Error) => toast({ title: 'Não foi possível arquivar o documento', description: error.message, variant: 'destructive' }),
  });

  const addVersion = useMutation({
    mutationFn: async ({ documentId, file, revisao }: { documentId: string; file: File; revisao: string }) => {
      if (!workspaceId) throw new Error('Não foi possível identificar o espaço de trabalho.');
      if (!ALLOWED.has(file.type)) throw new Error('Formato de ficheiro não permitido.');
      if (file.size < 1 || file.size > MAX_SIZE) throw new Error('O ficheiro tem de ter conteúdo e não pode exceder 25 MB.');
      const document = data?.documentos.find((item) => item.id === documentId);
      if (!document) throw new Error('Documento não encontrado.');
      if (document.categoria === 'desenho_tecnico' && !revisao.trim()) throw new Error('Indique a revisão do desenho técnico.');
      const form = new FormData();
      form.set('obra_id', obraId);
      form.set('existing_document_id', documentId);
      form.set('titulo', document.titulo);
      form.set('categoria', document.categoria);
      form.set('entidade_origem', document.entidade_origem ?? '');
      form.set('identificador', document.identificador ?? '');
      form.set('codigo_desenho', document.codigo_desenho ?? '');
      form.set('data_documento', document.data_documento ?? '');
      form.set('notas', document.notas ?? '');
      form.set('revisao', revisao.trim());
      form.set('file', file, file.name);
      const { data: result, error } = await supabase.functions.invoke('upload-works-document', { body: form });
      if (error) throw error;
      if (!result?.id || result.security_status !== 'clean') throw new Error(result?.error ?? 'A nova versão não foi aprovada pela análise de segurança.');
    },
    onSuccess: (_, variables) => { setRevisoesPorDocumento((current) => ({ ...current, [variables.documentId]: '' })); refresh(); toast({ title: 'Nova versão arquivada' }); },
    onError: (error: Error) => toast({ title: 'Não foi possível guardar a versão', description: error.message, variant: 'destructive' }),
  });

  const docs = data?.documentos ?? [];
  const versions = data?.versoes ?? [];
  const links = data?.ligacoes ?? [];
  const authors = new Map((data?.autores ?? []).map((author) => [author.version_id, author.display_name]));
  const fileForVersion = (documentId: string) => {
    setVersionFor(documentId);
    versionInput.current?.click();
  };
  const onVersionFile = (file?: File) => {
    if (file && versionFor) addVersion.mutate({ documentId: versionFor, file, revisao: revisoesPorDocumento[versionFor] ?? '' });
    setVersionFor(null);
    if (versionInput.current) versionInput.current.value = '';
  };

  return (
    <div className="space-y-5">
      <input ref={versionInput} type="file" className="hidden" accept=".pdf,.docx,.xlsx,.pptx,.txt,.jpg,.jpeg,.png"
        onChange={(e) => onVersionFile(e.target.files?.[0])} />

      {isLoading ? <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" /> : isError ? (
        <p className="text-sm text-destructive">Não foi possível carregar o arquivo documental.</p>
      ) : !docs.length ? (
        <p className="text-sm text-muted-foreground">Ainda não existem documentos associados a esta obra.</p>
      ) : (
        <div className="space-y-3">
          {docs.map((doc) => {
            const docVersions = versions.filter((v) => v.documento_id === doc.id);
            const docLinks = links.filter((link) => link.documento_id === doc.id);
            const latest = docVersions[0];
            return (
              <article key={doc.id} className="rounded-md border border-border p-3 space-y-2">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0">
                    <h4 className="text-sm font-semibold">{doc.titulo}</h4>
                    <p className="text-xs text-muted-foreground">{[doc.categoria, doc.codigo_desenho && 'Desenho ' + doc.codigo_desenho, doc.entidade_origem, doc.identificador, doc.data_documento && new Date(doc.data_documento).toLocaleDateString('pt-PT')].filter(Boolean).join(' · ')}</p>
                  </div>
                  {canWrite && <div className="flex flex-wrap items-center gap-2"><Input aria-label="Identificador da nova revisão" className="h-8 w-28" placeholder="Revisão" value={revisoesPorDocumento[doc.id] ?? ''} onChange={(e) => setRevisoesPorDocumento((current) => ({ ...current, [doc.id]: e.target.value }))} /><Button type="button" size="sm" variant="outline" onClick={() => fileForVersion(doc.id)} disabled={addVersion.isPending}><Plus className="mr-1 h-3.5 w-3.5" />Nova versão</Button></div>}
                </div>
                {doc.notas && <p className="text-sm whitespace-pre-wrap">{doc.notas}</p>}
                {docLinks.map((link) => <p key={link.id} className="text-xs text-muted-foreground">Associado{link.visita_id ? ' a uma visita' : ''}{link.visita_id && link.ocorrencia_id ? ' e' : ''}{link.ocorrencia_id ? ' a uma ocorrência' : ''}</p>)}
                <div className="space-y-1 border-t border-border pt-2">
                  {docVersions.map((version) => (
                    <div key={version.id} className="flex flex-wrap items-center justify-between gap-2 text-xs">
                      <span>{version.id === latest?.id ? 'Em vigor · ' : 'Substituída · '}Versão {version.numero_versao}{version.revisao ? ' · Revisão ' + version.revisao : ''} · {version.nome_ficheiro} · {(version.tamanho_bytes / 1024 / 1024).toFixed(2)} MB · {new Date(version.created_at).toLocaleDateString('pt-PT')}{authors.get(version.id) ? ' · Por ' + authors.get(version.id) : ''}</span>
                      <button type="button" onClick={() => void openPrivateStorageFile(BUCKET, version.storage_path)} className="inline-flex items-center gap-1 text-primary hover:underline"><ExternalLink className="h-3 w-3" />Abrir</button>
                    </div>
                  ))}
                  {!latest && <p className="text-xs text-muted-foreground">Sem versões carregadas.</p>}
                </div>
              </article>
            );
          })}
        </div>
      )}

      {canWrite && (
        <form className="rounded-md border border-border p-3 space-y-3" onSubmit={(event) => {
          event.preventDefault();
          const file = (event.currentTarget.elements.namedItem('document-file') as HTMLInputElement).files?.[0];
          if (file) uploadNew.mutate(file);
        }}>
          <div>
            <h3 className="text-sm font-semibold">Arquivar documento</h3>
            <p className="text-xs text-muted-foreground">PDF, Office, TXT, JPG ou PNG · máximo 25 MB. Os ficheiros ficam privados.</p>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1"><Label htmlFor="doc-title">Título *</Label><Input id="doc-title" value={titulo} onChange={(e) => setTitulo(e.target.value)} required /></div>
            <div className="space-y-1"><Label htmlFor="doc-category">Categoria</Label>
              <select id="doc-category" value={categoria} onChange={(e) => setCategoria(e.target.value)} className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm">
                <option value="projeto">Projecto</option><option value="desenho_tecnico">Desenho técnico</option><option value="norma">Norma / Regulamento</option><option value="ficha_tecnica">Ficha técnica</option><option value="relatorio">Relatório</option><option value="correspondencia">Correspondência</option><option value="outro">Outro</option>
              </select>
            </div>
            <div className="space-y-1"><Label htmlFor="doc-origin">Entidade emissora / origem</Label><Input id="doc-origin" value={origem} onChange={(e) => setOrigem(e.target.value)} /></div>
            <div className="space-y-1"><Label htmlFor="doc-reference">Número / código</Label><Input id="doc-reference" value={identificador} onChange={(e) => setIdentificador(e.target.value)} /></div>
            <div className="space-y-1"><Label htmlFor="drawing-code">{categoria === 'desenho_tecnico' ? 'Código do desenho *' : 'Código do desenho (opcional)'}</Label><Input id="drawing-code" value={codigoDesenho} onChange={(e) => setCodigoDesenho(e.target.value)} /></div>
            <div className="space-y-1"><Label htmlFor="drawing-revision">{categoria === 'desenho_tecnico' ? 'Revisão inicial *' : 'Revisão inicial (opcional)'}</Label><Input id="drawing-revision" value={revisaoInicial} onChange={(e) => setRevisaoInicial(e.target.value)} /></div>
            <div className="space-y-1"><Label htmlFor="doc-date">Data do documento</Label><Input id="doc-date" type="date" value={dataDocumento} onChange={(e) => setDataDocumento(e.target.value)} /></div>
            <div className="space-y-1"><Label htmlFor="doc-file">Ficheiro *</Label><Input id="doc-file" name="document-file" type="file" accept=".pdf,.docx,.xlsx,.pptx,.txt,.jpg,.jpeg,.png" required /></div>
            <div className="space-y-1"><Label htmlFor="doc-visit">Associar a visita (opcional)</Label>
              <select id="doc-visit" value={visitaId} onChange={(e) => setVisitaId(e.target.value)} className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm">
                <option value="">Sem associação</option>{visitasLista.map((v) => <option key={v.id} value={v.id}>{new Date(v.data_visita).toLocaleDateString('pt-PT')} · {v.tecnico || 'Visita'}</option>)}
              </select>
            </div>
            <div className="space-y-1"><Label htmlFor="doc-occurrence">Associar a ocorrência (opcional)</Label>
              <select id="doc-occurrence" value={ocorrenciaId} onChange={(e) => setOcorrenciaId(e.target.value)} className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm">
                <option value="">Sem associação</option>{ocorrenciasLista.map((o) => <option key={o.id} value={o.id}>{o.titulo}</option>)}
              </select>
            </div>
          </div>
          <div className="space-y-1"><Label htmlFor="doc-notes">Notas</Label><Input id="doc-notes" value={notas} onChange={(e) => setNotas(e.target.value)} /></div>
          <div className="flex justify-end"><Button type="submit" size="sm" disabled={uploadNew.isPending}><Upload className="mr-2 h-4 w-4" />{uploadNew.isPending ? 'A carregar…' : 'Guardar documento'}</Button></div>
        </form>
      )}
    </div>
  );
}
