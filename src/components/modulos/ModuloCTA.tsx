import { Button } from '@/components/ui/button';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { ArrowRight, Loader2 } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import { useModuloActivo } from '@/hooks/useModuloActivo';
import { useWorkspaceRole } from '@/hooks/useWorkspaceRole';
import { Modulo } from '@/types/modulos';
import { toast } from '@/hooks/use-toast';
import { isDemoWorkspace } from '@/lib/demoAccess';

interface Props {
  modulo: Modulo;
  size?: 'default' | 'lg';
}

export function ModuloCTA({ modulo, size = 'lg' }: Props) {
  const navigate = useNavigate();
  const { user, loading } = useAuth();
  const { workspace, activeModules, moduloSlug, setModulo, isChanging, isLoading } = useModuloActivo();
  const { role } = useWorkspaceRole();

  if (loading || isLoading) {
    return (
      <Button size={size} disabled>
        <Loader2 className="h-4 w-4 mr-2 animate-spin" />A carregar
      </Button>
    );
  }

  if (!user) {
    if (modulo.activationStatus !== 'enabled') {
      return <Button size={size} variant="outline" disabled>Acesso ainda não aberto</Button>;
    }
    if (modulo.slug === 'obras') {
      return (
        <Button size={size} onClick={() => navigate('/modulos/obras#pedido-piloto')}>
          Pedir acesso <ArrowRight className="h-4 w-4 ml-2" />
        </Button>
      );
    }
    return (
      <Button size={size} variant="outline" onClick={() => navigate('/modulos/obras#pedido-piloto')}>
        Acesso ainda não aberto
      </Button>
    );
  }

  const demoWorkspace = isDemoWorkspace(user, workspace?.id);
  const moduleIsActive = activeModules.includes(modulo.slug);
  const moduleHome = modulo.rotaPrincipal ?? (modulo.slug === 'inspect' ? '/inspect' : '/dashboard');

  if (!moduleIsActive) {
    if (modulo.slug === 'obras' && modulo.activationStatus === 'enabled') {
      return (
        <Button size={size} onClick={() => navigate('/modulos/obras#pedido-piloto')}>
          Pedir acesso ao piloto <ArrowRight className="h-4 w-4 ml-2" />
        </Button>
      );
    }
    return <Button size={size} variant="outline" disabled>Acesso ainda não aberto</Button>;
  }

  const canEdit = role === 'owner' || role === 'admin' || role === 'editor';

  if (moduloSlug === modulo.slug) {
    return (
      <Button size={size} onClick={() => navigate(moduleHome)}>
        Abrir módulo <ArrowRight className="h-4 w-4 ml-2" />
      </Button>
    );
  }

  const handleSelect = async () => {
    if (!canEdit || isChanging) return;
    try {
      await setModulo(modulo.slug);
      toast({ title: 'Módulo seleccionado', description: `${modulo.nome} é agora o módulo activo neste workspace.` });
      navigate(moduleHome);
    } catch {
      // The mutation displays the database error state through its error handler.
    }
  };

  if (!canEdit) {
    return (
      <Tooltip>
        <TooltipTrigger asChild>
          <span>
            <Button size={size} disabled>Activar módulo</Button>
          </span>
        </TooltipTrigger>
        <TooltipContent>Apenas owner, admin ou editor podem trocar o módulo activo.</TooltipContent>
      </Tooltip>
    );
  }

  return (
    <Button size={size} onClick={handleSelect} disabled={isChanging}>
      {isChanging ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : null}
      Seleccionar módulo
    </Button>
  );
}
