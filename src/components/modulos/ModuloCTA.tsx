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
    return <Button size={size} disabled><Loader2 className="h-4 w-4 mr-2 animate-spin" />A carregar</Button>;
  }

  if (modulo.publicStatus === 'preparing' || modulo.publicStatus === 'information') {
    return <Button size={size} variant="outline" disabled>{modulo.publicStatus === 'preparing' ? 'Em preparação' : 'Informação'}</Button>;
  }

  if (modulo.publicStatus === 'controlled-pilot' && modulo.slug === 'obras') {
    return (
      <Button size={size} onClick={() => navigate('/modulos/obras#pedido-piloto')}>
        Pedir acesso ao piloto <ArrowRight className="h-4 w-4 ml-2" />
      </Button>
    );
  }

  if (!user) {
    if (modulo.publicStatus === 'controlled-pilot') {
      return (
        <Button size={size} onClick={() => navigate('/login?mode=register&next=%2Fonboarding%2Fmodulos')}>
          Pedir acesso ao piloto <ArrowRight className="h-4 w-4 ml-2" />
        </Button>
      );
    }
    return <Button size={size} variant="outline" disabled>Acesso não disponível</Button>;
  }

  const moduleIsActive = activeModules.includes(modulo.slug);
  const moduleHome = modulo.rotaPrincipal ?? (modulo.slug === 'inspect' ? '/inspect' : '/dashboard');

  if (!moduleIsActive) {
    return (
      <Button size={size} onClick={() => navigate('/onboarding/modulos')}>
        Pedir acesso ao piloto <ArrowRight className="h-4 w-4 ml-2" />
      </Button>
    );
  }

  if (moduloSlug === modulo.slug) {
    return <Button size={size} onClick={() => navigate(moduleHome)}>Abrir módulo <ArrowRight className="h-4 w-4 ml-2" /></Button>;
  }

  const handleSelect = async () => {
    if (isChanging) return;
    try {
      await setModulo(modulo.slug);
      toast({ title: 'Módulo seleccionado', description: `${modulo.nome} é agora o módulo activo neste workspace.` });
      navigate(moduleHome);
    } catch {
      // A mutação apresenta o erro da operação.
    }
  };

  return <Button size={size} onClick={handleSelect} disabled={isChanging}>{isChanging ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : null}Seleccionar módulo</Button>;
}
