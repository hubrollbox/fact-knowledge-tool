import { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Bell, CarFront, ClipboardCheck, FileText, ShieldCheck } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { PublicHeader } from '@/components/layout/PublicHeader';
import { Footer } from '@/components/layout/Footer';
import { setPublicPageMetadata } from '@/lib/seo';

const capabilities = [
  { icon: CarFront, title: 'Viatura atribuída', description: 'Consulte a informação da viatura associada à sua afectação.' },
  { icon: FileText, title: 'Ocorrências e tarefas', description: 'Comunique ocorrências, acompanhe respostas e consulte tarefas que lhe tenham sido publicadas.' },
  { icon: ClipboardCheck, title: 'Checklists e instruções', description: 'Responda a checklists e confirme a recepção de instruções e tarefas.' },
  { icon: Bell, title: 'Notificações', description: 'Consulte as notificações relacionadas com os acessos que lhe foram concedidos.' },
];

export default function PortalPublico() {
  useEffect(() => {
    setPublicPageMetadata(
      'FKT Portal — Acesso externo para organizações',
      'O FKT Portal permite a utilizadores externos acederem a informação e tarefas que uma organização lhes autorize, através de convite.',
    );
  }, []);

  return (
    <div className="flex min-h-screen flex-col bg-background text-foreground">
      <PublicHeader />
      <main className="flex-1">
        <section className="border-b border-border bg-secondary/30 px-6 py-16 md:py-20">
          <div className="mx-auto max-w-4xl space-y-5 text-center">
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-primary">Acesso externo autorizado</p>
            <h1 className="text-4xl font-bold tracking-tight md:text-5xl">FKT Portal</h1>
            <p className="mx-auto max-w-3xl text-lg leading-relaxed text-muted-foreground">
              Um ponto de acesso para pessoas externas colaborarem com uma organização no âmbito das tarefas e informações que esta lhes autoriza.
            </p>
            <div className="flex flex-col justify-center gap-3 pt-2 sm:flex-row">
              <Button asChild size="lg"><Link to="/portal">Aceder ao Portal <ArrowRight className="ml-2 h-4 w-4" /></Link></Button>
              <Button asChild size="lg" variant="outline"><Link to="/contacto">Contactar o FKT</Link></Button>
            </div>
            <p className="text-sm text-muted-foreground">O acesso exige um convite enviado pela organização. Não existe registo externo livre.</p>
          </div>
        </section>

        <section className="mx-auto w-full max-w-5xl space-y-8 px-6 py-14 md:py-16">
          <div className="max-w-3xl space-y-3">
            <h2 className="text-2xl font-semibold tracking-tight">Colaboração com permissões delimitadas</h2>
            <p className="leading-relaxed text-muted-foreground">
              Cada organização gere os seus convites e define os contextos de acesso. O utilizador externo vê apenas as áreas e operações que lhe foram concedidas. O Portal não dá acesso à gestão interna da organização nem aos dados gerais da frota.
            </p>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            {capabilities.map(({ icon: Icon, title, description }) => (
              <Card key={title}>
                <CardHeader className="flex flex-row items-start gap-3 space-y-0">
                  <div className="rounded-lg bg-muted p-2"><Icon className="h-5 w-5" /></div>
                  <div className="space-y-1"><CardTitle className="text-base">{title}</CardTitle><CardDescription>{description}</CardDescription></div>
                </CardHeader>
              </Card>
            ))}
          </div>
          <section className="rounded-xl border border-border p-6 md:p-8">
            <div className="flex items-start gap-3">
              <ShieldCheck className="mt-1 h-6 w-6 shrink-0 text-primary" />
              <div className="space-y-3">
                <h2 className="text-xl font-semibold">Como obter acesso</h2>
                <ol className="list-decimal space-y-2 pl-5 text-sm leading-relaxed text-muted-foreground">
                  <li>A organização envia-lhe um convite para o endereço de email indicado.</li>
                  <li>Abra a ligação recebida, autentique-se e aceite o convite.</li>
                  <li>Entre no FKT Portal para consultar os contextos que lhe foram autorizados.</li>
                </ol>
                <p className="text-sm text-muted-foreground">Se ainda não recebeu um convite, contacte a pessoa responsável pela organização que pretende disponibilizar-lhe acesso.</p>
                <Button asChild><Link to="/portal">Já tenho convite ou acesso — entrar no Portal <ArrowRight className="ml-2 h-4 w-4" /></Link></Button>
              </div>
            </div>
          </section>
        </section>
      </main>
      <Footer />
    </div>
  );
}
