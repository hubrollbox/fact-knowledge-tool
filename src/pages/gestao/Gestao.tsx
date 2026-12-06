import { useEffect, useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { PageHeader } from '@/modules/experience/components/PageHeader';
import { AppLayout } from '@/components/layout/AppLayout';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { useModuloActivo } from '@/hooks/useModuloActivo';
import { useWorkspaceRole } from '@/hooks/useWorkspaceRole';
import { supabase } from '@/integrations/supabase/client';
import { modulos } from '@/data/modulos';
import { useToast } from '@/hooks/use-toast';
import { Building2, Users, ShieldCheck, Save } from 'lucide-react';

export default function Gestao() {
  const { workspace, activeModules } = useModuloActivo();
  const { role, isOwner, isLegacyAdmin, isLoading: roleLoading } = useWorkspaceRole();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [name, setName] = useState(workspace?.name ?? '');

  useEffect(() => {
    setName(workspace?.name ?? '');
  }, [workspace?.id, workspace?.name]);

  const saveWorkspace = useMutation({
    mutationFn: async () => {
      if (!workspace) throw new Error('Workspace não encontrado.');
      const cleanName = name.trim();
      if (!cleanName || cleanName.length > 120) throw new Error('Indique um nome entre 1 e 120 caracteres.');
      const { error } = await supabase.from('workspaces').update({ name: cleanName }).eq('id', workspace.id);
      if (error) throw error;
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['workspace-context'] });
      toast({ title: 'Organização actualizada.' });
    },
    onError: (error) => toast({ title: 'Não foi possível guardar', description: error.message, variant: 'destructive' }),
  });

  if (!workspace) return null;

  return (
    <AppLayout>
      <div className="space-y-6">
        <PageHeader title="Gestão da organização" description="Dados e configuração do workspace, independentemente do módulo activo." />
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2"><Building2 className="h-5 w-5" /> Organização</CardTitle>
            <CardDescription>Identificação do espaço de trabalho partilhado pelos módulos FKT.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="workspace-name">Nome da organização</Label>
              <Input id="workspace-name" value={name} onChange={(event) => setName(event.target.value)} maxLength={120} disabled={!isOwner || roleLoading} />
            </div>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="text-sm text-muted-foreground">Permissão actual: {role === 'owner' ? 'Subscritor do módulo' : isLegacyAdmin ? 'Papel legado — acesso em reconciliação' : role === 'editor' ? 'Utilizador com edição' : role === 'viewer' ? 'Utilizador de consulta' : 'Sem acesso atribuído'}</p>
              <Button onClick={() => saveWorkspace.mutate()} disabled={!isOwner || roleLoading || saveWorkspace.isPending || !name.trim() || name.trim() === workspace.name}>
                <Save className="mr-2 h-4 w-4" />Guardar alterações
              </Button>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2"><ShieldCheck className="h-5 w-5" /> Módulos activos</CardTitle>
            <CardDescription>Os módulos partilham a organização e as permissões do workspace.</CardDescription>
          </CardHeader>
          <CardContent className="flex flex-wrap gap-2">
            {activeModules.map((slug) => {
              const module = modulos.find((item) => item.slug === slug);
              return <Badge key={slug} variant="secondary">{module?.nome ?? slug}</Badge>;
            })}
            {activeModules.length === 0 && <p className="text-sm text-muted-foreground">Não existem módulos activos neste workspace.</p>}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2"><Users className="h-5 w-5" /> Equipa e permissões</CardTitle>
            <CardDescription>O subscritor é o titular do workspace. Os restantes acessos são utilizadores da equipa, não administradores da plataforma.</CardDescription>
          </CardHeader>
          <CardContent>
            <p className="text-sm text-muted-foreground">
              A gestão de membros e convites ainda não está disponível nesta área. A base de dados actual permite ao proprietário consultar e alterar membros, mas não existe um fluxo geral de convite de utilizadores para o workspace. Não apresentamos controlos que aparentem funcionar sem suporte de segurança.
            </p>
          </CardContent>
        </Card>
      </div>
    </AppLayout>
  );
}
