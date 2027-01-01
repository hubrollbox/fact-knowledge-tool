import { SUPABASE_PUBLISHABLE_KEY, SUPABASE_URL, supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';

export async function openLexDocument(
  workspaceId: string,
  processId: string,
  documentId: string,
): Promise<void> {
  const popup = window.open('about:blank', '_blank');
  if (!popup) {
    toast.error('Permita a abertura de janelas para este site e tente novamente.');
    return;
  }
  popup.opener = null;

  try {
    const { data, error } = await supabase.auth.getSession();
    const token = data.session?.access_token;
    if (error || !token) throw new Error('A sessão expirou. Volte a iniciar sessão.');

    const response = await fetch(`${SUPABASE_URL}/functions/v1/fkt-lex-document-read`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        apikey: SUPABASE_PUBLISHABLE_KEY,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        workspace_id: workspaceId,
        process_id: processId,
        document_id: documentId,
      }),
    });
    if (!response.ok) {
      const result = await response.json().catch(() => null) as { error?: string } | null;
      throw new Error(result?.error || 'Não foi possível abrir o documento.');
    }

    const blob = await response.blob();
    if (!blob.size) throw new Error('O servidor devolveu um ficheiro vazio.');
    const objectUrl = URL.createObjectURL(blob);
    popup.addEventListener('pagehide', () => URL.revokeObjectURL(objectUrl), { once: true });
    popup.location.replace(objectUrl);
  } catch (error) {
    popup.close();
    toast.error(error instanceof Error ? error.message : 'Não foi possível abrir o documento.');
  }
}
