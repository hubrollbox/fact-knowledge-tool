import { useEffect, useState } from 'react';
import { CalendarDays, Loader2, Mail, UserRound } from 'lucide-react';
import { AppLayout } from '@/components/layout/AppLayout';
import { PageHeader } from '@/modules/experience/components/PageHeader';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Button } from '@/components/ui/button';
import { Separator } from '@/components/ui/separator';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { useToast } from '@/hooks/use-toast';

type ProfileData = {
  display_name: string | null;
  full_name: string | null;
  phone: string | null;
  identification_number: string | null;
  address_line: string | null;
  postal_code: string | null;
  locality: string | null;
  country: string | null;
};
type ProfileQuery = {
  select(columns: string): { eq(column: 'user_id', value: string): { maybeSingle(): Promise<{data: ProfileData | null; error: {message: string} | null}> } };
  upsert(values: ProfileData & {user_id: string}, options: {onConflict: 'user_id'}): Promise<{error: {message: string} | null}>;
};
const profiles = supabase as unknown as { from(table: 'user_profiles'): ProfileQuery };

export default function Perfil() {
  const { user } = useAuth();
  const { toast } = useToast();
  const [form, setForm] = useState<ProfileData>({
    display_name: '', full_name: '', phone: '', identification_number: '',
    address_line: '', postal_code: '', locality: '', country: 'Portugal',
  });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let active = true;
    const load = async () => {
      if (!user) { setLoading(false); return; }
      try {
        const { data, error } = await profiles.from('user_profiles').select('*').eq('user_id', user.id).maybeSingle();
        if (error) throw error;
        if (active && data) setForm({
          display_name: data.display_name ?? '', full_name: data.full_name ?? '',
          phone: data.phone ?? '', identification_number: data.identification_number ?? '',
          address_line: data.address_line ?? '', postal_code: data.postal_code ?? '',
          locality: data.locality ?? '', country: data.country ?? 'Portugal',
        });
      } catch {
        toast({ title: 'Erro ao carregar perfil', description: 'Não foi possível carregar os dados pessoais.', variant: 'destructive' });
      } finally { if (active) setLoading(false); }
    };
    void load();
    return () => { active = false; };
  }, [user, toast]);

  const update = (key: keyof ProfileData, value: string) => setForm(current => ({...current, [key]: value}));
  const save = async () => {
    if (!user) return;
    setSaving(true);
    try {
      const values = Object.fromEntries(Object.entries(form).map(([key, value]) => [key, value.trim() || null])) as unknown as ProfileData;
      const { error } = await profiles.from('user_profiles').upsert({ user_id: user.id, ...values }, { onConflict: 'user_id' });
      if (error) throw error;
      toast({ title: 'Dados pessoais guardados' });
    } catch {
      toast({ title: 'Erro ao guardar perfil', description: 'Não foi possível guardar os dados pessoais.', variant: 'destructive' });
    } finally { setSaving(false); }
  };
  const createdAt = user?.created_at ? new Date(user.created_at).toLocaleDateString('pt-PT', {day:'2-digit', month:'long', year:'numeric'}) : '—';
  const fields: {key: keyof ProfileData; label: string; placeholder?: string; type?: string; max?: number}[] = [
    {key:'full_name',label:'Nome completo',placeholder:'Nome e apelidos',max:200},
    {key:'display_name',label:'Nome de apresentação',placeholder:'Nome apresentado no FKT',max:120},
    {key:'phone',label:'Telefone',placeholder:'+351 …',max:40},
    {key:'identification_number',label:'Número de identificação',placeholder:'Número do documento de identificação',max:64},
    {key:'address_line',label:'Morada',placeholder:'Rua, número, andar',max:250},
    {key:'postal_code',label:'Código postal',placeholder:'0000-000',max:20},
    {key:'locality',label:'Localidade',placeholder:'Localidade',max:120},
    {key:'country',label:'País',placeholder:'Portugal',max:100},
  ];
  return <AppLayout><div className="space-y-6">
    <PageHeader title="Perfil" description="Dados pessoais associados à sua conta FKT." breadcrumbs={[{label:'Definições',href:'/definicoes'},{label:'Perfil'}]} backTo="/definicoes"/>
    <Card><CardHeader><CardTitle className="flex items-center gap-2"><UserRound className="h-5 w-5"/>Dados pessoais</CardTitle><CardDescription>Estes dados identificam o utilizador. Não substituem os dados fiscais ou legais do workspace.</CardDescription></CardHeader>
      <CardContent className="space-y-5">
        <div className="grid gap-4 sm:grid-cols-2">{fields.map(field=><div key={field.key} className="space-y-2"><Label htmlFor={field.key}>{field.label}</Label><Input id={field.key} value={form[field.key] ?? ''} onChange={e=>update(field.key,e.target.value)} placeholder={field.placeholder} maxLength={field.max} disabled={loading||saving}/></div>)}</div>
        <Separator/>
        <div className="flex flex-wrap items-center justify-between gap-3 text-sm"><div><p className="text-muted-foreground">Email de autenticação</p><p className="font-medium flex items-center gap-2"><Mail className="h-4 w-4"/>{user?.email ?? '—'}</p></div><div><p className="text-muted-foreground">Conta criada em</p><p className="font-medium flex items-center gap-2"><CalendarDays className="h-4 w-4"/>{createdAt}</p></div></div>
        <div className="flex justify-end"><Button onClick={save} disabled={loading||saving}>{saving&&<Loader2 className="mr-2 h-4 w-4 animate-spin"/>}Guardar dados pessoais</Button></div>
      </CardContent>
    </Card>
  </div></AppLayout>;
}
