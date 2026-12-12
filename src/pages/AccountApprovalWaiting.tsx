import { Navigate } from 'react-router-dom';
import { Loader2, ShieldCheck, ShieldX, Clock3 } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { useFktAccountApproval } from '@/hooks/useFktAccountApproval';
import { useFktGlobalAdmin } from '@/hooks/useFktGlobalAdmin';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';

export default function AccountApprovalWaiting() {
  const { user, loading: authLoading, signOut } = useAuth();
  const { approval, isLoading, isError, refetch } = useFktAccountApproval();
  const { isGlobalAdmin, isLoading: adminLoading } = useFktGlobalAdmin();

  if (authLoading || (user && (isLoading || adminLoading))) {
    return <main className="flex min-h-screen items-center justify-center bg-background"><Loader2 className="h-7 w-7 animate-spin" /></main>;
  }
  if (!user) return <Navigate to="/login" replace />;
  if (isGlobalAdmin) return <Navigate to="/admin" replace />;
  if (approval?.status === 'approved') return <Navigate to="/dashboard" replace />;

  return (
    <main className="flex min-h-screen items-center justify-center bg-background px-4 py-10">
      <Card className="w-full max-w-lg">
        <CardHeader className="space-y-3 text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-muted">
            {approval?.status === 'rejected' ? <ShieldX className="h-6 w-6 text-destructive" /> : <Clock3 className="h-6 w-6" />}
          </div>
          <CardTitle>{approval?.status === 'rejected' ? 'Acesso não autorizado' : 'A conta aguarda aprovação'}</CardTitle>
          <CardDescription>
            {approval?.status === 'rejected'
              ? 'O Administrador Global não autorizou o acesso à plataforma.'
              : 'O endereço de email foi confirmado. A entrada no FKT Core ficará disponível depois da aprovação pelo Administrador Global.'}
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4 text-center">
          {isError ? (
            <p role="alert" className="text-sm text-destructive">Não foi possível consultar o estado da conta. Tente novamente.</p>
          ) : approval?.status === 'rejected' ? (
            approval.review_note && <p className="rounded-md border p-3 text-sm text-muted-foreground">{approval.review_note}</p>
          ) : (
            <p className="text-sm text-muted-foreground">A aprovação da conta é independente da activação de módulos. Não é necessário criar outro registo.</p>
          )}
          <div className="flex flex-col gap-2 sm:flex-row sm:justify-center">
            <Button type="button" variant="outline" onClick={() => void refetch()} disabled={isLoading}>
              {isLoading ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <ShieldCheck className="mr-2 h-4 w-4" />}
              Verificar estado
            </Button>
            <Button type="button" variant="ghost" onClick={() => void signOut()}>Terminar sessão</Button>
          </div>
        </CardContent>
      </Card>
    </main>
  );
}
