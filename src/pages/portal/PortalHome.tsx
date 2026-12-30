import { useQuery } from '@tanstack/react-query';
import { CarFront, LogOut, ShieldCheck } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';

export default function PortalHome() {
  const { user } = useAuth();
  const organizations = useQuery({
    queryKey: ['fkt-portal-organizations', user?.id],
    enabled: Boolean(user?.id),
    queryFn: async () => {
      const { data, error } = await supabase.rpc('list_fkt_portal_organizations');
      if (error) throw error;
      return data ?? [];
    },
  });
  const driverContexts = useQuery({
    queryKey: ['fleet-portal-my-contexts', user?.id],
    enabled: Boolean(user?.id),
    queryFn: async () => {
      const { data, error } = await supabase.rpc('fleet_portal_my_contexts');
      if (error) throw error;
      return data ?? [];
    },
  });

  const signOut = async () => {
    await supabase.auth.signOut();
    window.location.assign('/login');
  };

  return (
    <main className="min-h-screen bg-background">
      <header className="border-b">
        <div className="mx-auto flex max-w-4xl items-center justify-between px-4 py-4">
          <div>
            <p className="text-lg font-semibold">FKT Portal</p>
            <p className="text-xs text-muted-foreground">Acesso externo autorizado</p>
          </div>
          <Button variant="ghost" size="sm" onClick={signOut}>
            <LogOut className="mr-2 h-4 w-4" />
            Terminar sessão
          </Button>
        </div>
      </header>

      <section className="mx-auto max-w-4xl space-y-6 px-4 py-8">
        <div className="space-y-1">
          <h1 className="text-2xl font-semibold">Os seus acessos</h1>
          <p className="text-sm text-muted-foreground">
            {user?.email ? `Sessão iniciada como ${user.email}.` : 'Consulte os contextos que lhe foram autorizados.'}
          </p>
        </div>

        {organizations.isLoading || driverContexts.isLoading ? (
          <p role="status" className="text-sm text-muted-foreground">A carregar os acessos…</p>
        ) : organizations.isError || driverContexts.isError ? (
          <Card>
            <CardContent className="py-6">
              <p role="alert" className="text-sm text-destructive">Não foi possível carregar os seus acessos. Tente novamente.</p>
              <Button className="mt-3" variant="outline" onClick={() => { void organizations.refetch(); void driverContexts.refetch(); }}>Tentar novamente</Button>
            </CardContent>
          </Card>
        ) : organizations.data.length === 0 ? (
          <Card>
            <CardHeader>
              <CardTitle>Sem acessos externos activos</CardTitle>
              <CardDescription>
                Quando aceitar um convite de uma organização, os contextos que lhe forem autorizados serão apresentados aqui.
              </CardDescription>
            </CardHeader>
          </Card>
        ) : (
          <div className="grid gap-3">
            {organizations.data.map((organization) => {
              const vehicles = driverContexts.data.filter((item) => item.workspace_id === organization.workspace_id);
              return (
                <Card key={organization.workspace_id}>
                  <CardHeader className="flex flex-row items-start gap-3 space-y-0">
                    <ShieldCheck className="mt-1 h-5 w-5 text-muted-foreground" />
                    <div className="min-w-0">
                      <CardTitle className="text-base">{organization.workspace_name}</CardTitle>
                      <CardDescription>Relação externa activa</CardDescription>
                    </div>
                  </CardHeader>
                  <CardContent>
                    {vehicles.length > 0 ? (
                      <div className="space-y-2">
                        {vehicles.map((vehicle) => (
                          <div key={vehicle.assignment_id} className="flex items-start gap-3 rounded-md border p-3">
                            <CarFront className="mt-0.5 h-5 w-5 text-muted-foreground" />
                            <div className="min-w-0">
                              <p className="font-medium">{vehicle.vehicle_name}</p>
                              <p className="text-sm text-muted-foreground">
                                {[vehicle.registration_number, vehicle.make, vehicle.model].filter(Boolean).join(' · ') || 'Viatura atribuída'}
                              </p>
                            </div>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <p className="text-sm text-muted-foreground">Ainda não existem contextos de módulos autorizados nesta organização.</p>
                    )}
                  </CardContent>
                </Card>
              );
            })}
          </div>
        )}
      </section>
    </main>
  );
}
