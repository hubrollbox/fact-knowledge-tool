import { useCallback, useEffect, useState } from 'react';
import { Download, FileText, RefreshCw, ShieldCheck } from 'lucide-react';
import { PageHeader } from '@/modules/experience/components/PageHeader';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { supabase, SUPABASE_PUBLISHABLE_KEY, SUPABASE_URL } from '@/integrations/supabase/client';
import { useModuloActivo } from '@/hooks/useModuloActivo';
import { useWorkspaceRole } from '@/hooks/useWorkspaceRole';
import { toast } from 'sonner';

type VaultDocument = {
  document_id: string;
  title: string;
  category: string;
  description: string | null;
  created_at: string;
  updated_at: string;
  version_id: string;
  version_number: number;
  original_name: string;
  detected_mime_type: string | null;
  byte_size: number;
  uploaded_at: string;
};

function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes < 0) return '—';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toLocaleString('pt-PT', { maximumFractionDigits: 1 })} KB`;
  return `${(bytes / (1024 * 1024)).toLocaleString('pt-PT', { maximumFractionDigits: 1 })} MB`;
}

function formatDate(value: string): string {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? '—' : new Intl.DateTimeFormat('pt-PT', {
    dateStyle: 'short',
    timeStyle: 'short',
  }).format(date);
}

export default function CoreVaultPage() {
  const { workspace } = useModuloActivo();
  const { hasOwnerAccess, isLoading: roleLoading } = useWorkspaceRole();
  const [documents, setDocuments] = useState<VaultDocument[]>([]);
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState(false);
  const [downloading, setDownloading] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!workspace?.id || !hasOwnerAccess) {
      setDocuments([]);
      setLoadError(false);
      return;
    }
    setLoading(true);
    setLoadError(false);
    try {
      const { data, error } = await supabase.functions.invoke('fkt-vault-read', {
        body: { action: 'list', workspace_id: workspace.id },
      });
      if (error) {
        setLoadError(true);
        toast.error('Não foi possível consultar o Cofre. Confirme se o serviço está publicado.');
        setDocuments([]);
      } else {
        const result = data as { documents?: VaultDocument[] } | null;
        setDocuments(Array.isArray(result?.documents) ? result.documents : []);
      }
    } catch {
      setLoadError(true);
      toast.error('Não foi possível consultar o Cofre.');
      setDocuments([]);
    } finally {
      setLoading(false);
    }
  }, [workspace?.id, hasOwnerAccess]);

  useEffect(() => { void load(); }, [load]);

  const documentGroups = documents.reduce<VaultDocument[][]>((groups, version) => {
    const group = groups.find(item => item[0]?.document_id === version.document_id);
    if (group) group.push(version);
    else groups.push([version]);
    return groups;
  }, []);

  const download = async (document: VaultDocument) => {
    if (!workspace?.id || downloading) return;
    setDownloading(document.version_id);
    try {
      const { data: sessionData, error: sessionError } = await supabase.auth.getSession();
      if (sessionError || !sessionData.session?.access_token) {
        toast.error('A sessão expirou. Volte a iniciar sessão.');
        return;
      }

      const response = await fetch(`${SUPABASE_URL}/functions/v1/fkt-vault-read`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${sessionData.session.access_token}`,
          apikey: SUPABASE_PUBLISHABLE_KEY,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          action: 'download',
          workspace_id: workspace.id,
          document_id: document.document_id,
          version_id: document.version_id,
        }),
      });
      if (!response.ok) {
        toast.error(response.status === 403
          ? 'Sem autorização para descarregar este documento.'
          : 'Não foi possível descarregar o documento.');
        return;
      }

      const blob = await response.blob();
      if (blob.size !== document.byte_size) {
        toast.error('O ficheiro recebido não corresponde ao tamanho registado.');
        return;
      }
      const objectUrl = URL.createObjectURL(blob);
      const anchor = window.document.createElement('a');
      anchor.href = objectUrl;
      anchor.download = document.original_name;
      anchor.rel = 'noopener';
      window.document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      window.setTimeout(() => URL.revokeObjectURL(objectUrl), 1000);
    } catch {
      toast.error('Não foi possível descarregar o documento.');
    } finally {
      setDownloading(null);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="FKT Cofre"
        description="Arquivo documental transversal do espaço de trabalho."
        breadcrumbs={[{ label: 'FKT Core', href: '/dashboard' }, { label: 'Cofre' }]}
      />

      {!workspace ? (
        <p className="text-sm text-muted-foreground">Seleccione ou configure um espaço de trabalho.</p>
      ) : roleLoading ? (
        <p className="text-sm text-muted-foreground">A verificar permissões do Cofre…</p>
      ) : !hasOwnerAccess ? (
        <Card><CardContent className="flex items-start gap-3 p-4">
          <ShieldCheck className="mt-0.5 h-5 w-5 text-muted-foreground" />
          <div className="space-y-1">
            <p className="font-medium">Acesso reservado ao Owner e ao Administrador Global</p>
            <p className="text-sm text-muted-foreground">A consulta documental está disponível ao Owner do workspace e ao Administrador Global, com acesso equivalente. Editors e Viewers não têm acesso ao Cofre nesta versão.</p>
          </div>
        </CardContent></Card>
      ) : (
        <>
          <div className="flex items-center justify-between gap-3">
            <p className="text-sm text-muted-foreground">{loadError ? 'Lista indisponível' : `${documentGroups.length} documento(s) disponíveis`}</p>
            <Button type="button" size="sm" variant="outline" onClick={() => void load()} disabled={loading}>
              <RefreshCw className={`mr-2 h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
              Actualizar
            </Button>
          </div>

          {loading ? (
            <p className="py-8 text-center text-sm text-muted-foreground">A carregar documentos…</p>
          ) : loadError ? (
            <div role="alert" className="rounded-lg border border-destructive/30 p-6 text-center">
              <p className="font-medium text-destructive">Não foi possível carregar os documentos do Cofre.</p>
              <p className="mt-1 text-sm text-muted-foreground">A lista está indisponível; não significa que o Cofre esteja vazio.</p>
              <Button type="button" className="mt-3" variant="outline" onClick={() => void load()} disabled={loading}>
                <RefreshCw className="mr-2 h-4 w-4" />Tentar novamente
              </Button>
            </div>
          ) : documentGroups.length === 0 ? (
            <div className="rounded-lg border border-dashed p-10 text-center">
              <FileText className="mx-auto mb-3 h-8 w-8 text-muted-foreground" />
              <p className="font-medium">O Cofre não tem documentos disponíveis</p>
              <p className="mt-1 text-sm text-muted-foreground">Só são apresentados documentos cuja versão mais recente tenha sido validada como limpa.</p>
            </div>
          ) : (
            <div className="space-y-3">
              {documentGroups.map(versions => {
                const document = versions[0];
                return (
                  <Card key={document.document_id}>
                    <CardContent className="space-y-3 p-4">
                      <div className="flex items-center gap-3">
                        <FileText className="h-5 w-5 shrink-0 text-muted-foreground" />
                        <div className="min-w-0 flex-1">
                          <p className="truncate font-medium">{document.title}</p>
                          <p className="text-sm text-muted-foreground">{document.category} · {versions.length} versão(ões) disponíveis</p>
                        </div>
                      </div>
                      <div className="divide-y rounded-md border">
                        {versions.map(version => (
                          <div key={version.version_id} className="flex flex-col gap-2 p-3 sm:flex-row sm:items-center">
                            <div className="min-w-0 flex-1">
                              <p className="text-sm font-medium">Versão {version.version_number} · {formatBytes(version.byte_size)}</p>
                              <p className="truncate text-xs text-muted-foreground">{version.original_name} · carregado em {formatDate(version.uploaded_at)}</p>
                            </div>
                            <Button type="button" size="sm" variant="outline" onClick={() => void download(version)} disabled={downloading !== null}>
                              <Download className="mr-2 h-4 w-4" />
                              {downloading === version.version_id ? 'A descarregar…' : 'Descarregar'}
                            </Button>
                          </div>
                        ))}
                      </div>
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          )}
        </>
      )}
    </div>
  );
}
