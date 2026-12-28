import { supabase } from '@/integrations/supabase/client';
import { toast } from '@/hooks/use-toast';

/**
 * Opens a private Storage object only after fetching it with the current
 * authenticated session. Storage RLS is evaluated when the download occurs;
 * no reusable signed URL is created or cached.
 */
export async function openPrivateStorageFile(bucket: string, path: string): Promise<void> {
  const popup = window.open('about:blank', '_blank');
  if (!popup) {
    toast({ title: 'Não foi possível abrir o ficheiro', description: 'Permita a abertura de janelas para este site e tente novamente.', variant: 'destructive' });
    return;
  }
  popup.opener = null;

  try {
    const { data, error } = await supabase.storage.from(bucket).download(path);
    if (error) throw error;
    if (!data) throw new Error('O Storage não devolveu o ficheiro.');

    const objectUrl = URL.createObjectURL(data);
    popup.addEventListener('pagehide', () => URL.revokeObjectURL(objectUrl), { once: true });
    popup.location.replace(objectUrl);
  } catch (error) {
    popup.close();
    toast({
      title: 'Acesso ao ficheiro recusado',
      description: error instanceof Error ? error.message : 'Não foi possível descarregar o ficheiro com a sessão actual.',
      variant: 'destructive',
    });
  }
}
