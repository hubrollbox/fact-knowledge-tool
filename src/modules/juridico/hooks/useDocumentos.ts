import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { fetchAllPages } from '@/lib/fetchAllPages';
import type { DocumentoInsert } from '../types/juridico';
import { validateLexDocumentFile } from '../lib/validateDocumentFile';

export function useDocumentos(processoId: string | undefined) {
  return useQuery({
    queryKey: ['juridico_documentos', processoId],
    queryFn: async () => {
      const documentos = await fetchAllPages((from, to) => supabase
        .from('juridico_documentos')
        .select('*')
        .eq('processo_id', processoId!)
        .order('created_at', { ascending: false })
        .order('id', { ascending: false })
        .range(from, to));

      return documentos.map((documento) => ({ ...documento, signed_url: null }));
    },
    enabled: !!processoId,
  });
}

export function useUploadDocumento() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ file, meta }: { file: File; meta: Omit<DocumentoInsert, 'ficheiro_url'> }) => {
      const validationError = validateLexDocumentFile(file);
      if (validationError) throw new Error(validationError);
      const form = new FormData();
      form.append('file', file);
      form.append('workspace_id', meta.workspace_id);
      form.append('process_id', meta.processo_id);
      form.append('nome', meta.nome);
      form.append('categoria', meta.categoria ?? 'prova');
      if (meta.data_documento) form.append('data_documento', meta.data_documento);
      if (meta.notas) form.append('notas', meta.notas);

      const { data, error } = await supabase.functions.invoke('upload-lex-document', { body: form });
      if (error) throw error;
      if (!data?.id || data.security_status !== 'clean') {
        throw new Error('O documento não foi aprovado pela análise de segurança.');
      }
      return { id: data.id, processo_id: meta.processo_id };
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ['juridico_documentos', data.processo_id] });
    },
  });
}
