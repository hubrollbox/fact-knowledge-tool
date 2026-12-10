import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Users } from 'lucide-react';

type GlobalAdminAccount = {
  user_id: string;
  email: string;
  created_at: string;
};

type Props = {
  currentAdmin: GlobalAdminAccount | null;
  adminCount: number;
  isLoading: boolean;
  isError: boolean;
};

export function GlobalAdminAccountPanel({ currentAdmin, adminCount, isLoading, isError }: Props) {
  return (
    <Card id="account" className="scroll-mt-24">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Users className="h-5 w-5" />
          Conta de Administração Global
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <p className="text-sm text-muted-foreground">
          A plataforma tem um único Administrador Global. A titularidade não pode ser atribuída, transferida ou removida através da aplicação.
        </p>
        {isLoading ? (
          <p className="text-sm text-muted-foreground">A confirmar a conta global…</p>
        ) : isError ? (
          <p className="text-sm text-destructive">Não foi possível confirmar a conta global.</p>
        ) : (
          <>
            {adminCount !== 1 && (
              <p role="alert" className="text-sm text-destructive">
                Inconsistência: foram encontrados {adminCount} registos de Administração Global. É necessária reconciliação técnica controlada.
              </p>
            )}
            {currentAdmin ? (
              <div className="rounded-md border p-3">
                <p className="font-medium">{currentAdmin.email} (conta actual)</p>
                <p className="text-xs text-muted-foreground">
                  Administrador Global único · desde {new Date(currentAdmin.created_at).toLocaleString('pt-PT')}
                </p>
              </div>
            ) : (
              <p className="text-sm text-destructive">A sessão autenticada não corresponde à conta global registada.</p>
            )}
          </>
        )}
      </CardContent>
    </Card>
  );
}
