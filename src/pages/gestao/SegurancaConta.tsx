import { useState } from 'react';
import { KeyRound, Loader2, ShieldCheck } from 'lucide-react';
import { AppLayout } from '@/components/layout/AppLayout';
import { PageHeader } from '@/modules/experience/components/PageHeader';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Button } from '@/components/ui/button';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { useAuth } from '@/contexts/AuthContext';
import { useToast } from '@/hooks/use-toast';

export default function SegurancaConta() {
  const { updatePassword } = useAuth();
  const { toast } = useToast();
  const [password, setPassword] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [saving, setSaving] = useState(false);
  const save = async () => {
    if (password.length < 8) { toast({title:'Palavra-passe demasiado curta',description:'Utilize pelo menos 8 caracteres.',variant:'destructive'}); return; }
    if (password !== confirmation) { toast({title:'As palavras-passe não coincidem',variant:'destructive'}); return; }
    setSaving(true);
    try {
      const {error} = await updatePassword(password);
      if (error) throw error;
      setPassword(''); setConfirmation('');
      toast({title:'Palavra-passe actualizada'});
    } catch {
      toast({title:'Não foi possível alterar a palavra-passe',description:'Confirme a sessão e tente novamente.',variant:'destructive'});
    } finally { setSaving(false); }
  };
  return <AppLayout><div className="space-y-6">
    <PageHeader title="Segurança e sessões" description="Proteja o acesso à sua conta FKT." breadcrumbs={[{label:'Definições',href:'/definicoes'},{label:'Segurança'}]} backTo="/definicoes"/>
    <Card><CardHeader><CardTitle className="flex items-center gap-2"><KeyRound className="h-5 w-5"/>Alterar palavra-passe</CardTitle><CardDescription>Defina uma nova palavra-passe para esta conta.</CardDescription></CardHeader>
      <CardContent className="space-y-4"><div className="space-y-2"><Label htmlFor="new-password">Nova palavra-passe</Label><Input id="new-password" type="password" autoComplete="new-password" value={password} onChange={e=>setPassword(e.target.value)} maxLength={128}/></div>
      <div className="space-y-2"><Label htmlFor="confirm-password">Confirmar palavra-passe</Label><Input id="confirm-password" type="password" autoComplete="new-password" value={confirmation} onChange={e=>setConfirmation(e.target.value)} maxLength={128}/></div>
      <div className="flex justify-end"><Button onClick={save} disabled={saving||!password||!confirmation}>{saving&&<Loader2 className="mr-2 h-4 w-4 animate-spin"/>}Actualizar palavra-passe</Button></div></CardContent></Card>
    <Alert><ShieldCheck className="h-4 w-4"/><AlertDescription>A gestão de sessões activas noutros dispositivos ainda não está disponível nesta área. Não é apresentada como funcionalidade concluída.</AlertDescription></Alert>
  </div></AppLayout>;
}
