import { Link } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { PageHeader } from '@/modules/experience/components/PageHeader';

export default function PortalAccessManagement() {
  return <div className="space-y-4"><PageHeader title="Acessos ao portal" /><p role="status" className="text-muted-foreground">Esta funcionalidade não está disponível nesta versão: as operações necessárias ainda não existem no serviço ligado.</p><Button asChild variant="outline"><Link to="/dashboard">Voltar</Link></Button></div>;
}
