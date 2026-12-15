import { Button } from '@/components/ui/button';
import { ArrowRight, Loader2 } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import { useModuloActivo } from '@/hooks/useModuloActivo';
import { Modulo } from '@/types/modulos';
import { toast } from '@/hooks/use-toast';

interface Props {
  modulo: Modulo;
  size?: 'default' | 'lg';
}

export function ModuloCTA({ modulo, size = 'lg' }: Props) {
  const navigate = useNavigate();
  const { user, loading } = useAuth();
  const { activeModules, moduloSlug, setModulo, isChanging, isLoading } = useModuloActivo();

  if (loading || isLoading) {
    return (
      <Button size={size} disabled>
        <Loader2 className="h-4 w-4 mr-2 animate-spin" />A carregar
      </Button>
    );
  }

  if (!user) {
    if (modulo.pilotControlled) {
      return (
        <Button size={size} onClick={() => navigate('/login?mode=register')}>
          Pedir avaliação para piloto <ArrowRight className="h-4 w-4 ml-2" />
        </Button>
      );
    }
    if (modulo.activationStatus !== 'enabled') {
      return <Button size={size} variant="outline" disabled>Acesso ainda não aberto</Button>;
    }
    if (modulo.availability === 'request') {
      return (
        <Button size={size} onClick={() => navigate('/login?mode=register')}>
          Criar conta FKT <ArrowRight className="h-4 w-4 ml-2" />
        </Button>
      );
    }
    return <Button size={size} variant="outline" disabled>Acesso não disponível nesta fase</Button>;
  }

  const moduleIsActive = activeModules.includes(modulo.slug);
  if (modulo.pilotControlled && moduleIsActive) {
    return <Button size={size} variant="outline" disabled>Acesso ao piloto ainda bloqueado</Button>;
  }
  const moduleHome = modulo.rotaPrincipal ?? (modulo.slug === 'inspect' ? '/inspect' : '/dashboard');

  if (!moduleIsActive) {
    if (modulo.pilotControlled) {
      return (
        <Button size={size} onClick={() => navigate('/onboarding/modulos')}>
          Solicitar avaliação para piloto <ArrowRight className="h-4 w-4 ml-2" />
        </Button>
      );
    }
    if (modulo.availability === 'request') {
      return (
        <Button size={size} onClick={() => navigate('/onboarding/modulos')}>
          Pedir activação <ArrowRight className="h-4 w-4 ml-2" />
        </Button>
      );
    }
    return <Button size={size} variant="outline" disabled>Pedido de activação não disponível</Button>;
  }

  if (moduloSlug === modulo.slug) {
    return (
      <Button size={size} onClick={() => navigate(moduleHome)}>
        Abrir módulo <ArrowRight className="h-4 w-4 ml-2" />
      </Button>
    );
  }

  const handleSelect = async () => {
    if (isChanging) return;
    try {
      await setModulo(modulo.slug);
      toast({ title: 'Módulo seleccionado', description: `${modulo.nome} é agora o módulo activo neste workspace.` });
      navigate(moduleHome);
    } catch {
      // The mutation displays the database error state through its error handler.
    }
  };

  return (
    <Button size={size} onClick={handleSelect} disabled={isChanging}>
      {isChanging ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : null}
      Seleccionar módulo
    </Button>
  );
}
