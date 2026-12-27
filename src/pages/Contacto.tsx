import { useEffect, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, CalendarDays, Mail, Send } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { PublicHeader } from '@/components/layout/PublicHeader';
import { Footer } from '@/components/layout/Footer';
import { setPublicPageMetadata } from '@/lib/seo';

const CONTACT_EMAIL = 'brandadministration@gmail.com';

export default function Contacto() {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [organisation, setOrganisation] = useState('');
  const [subject, setSubject] = useState('Pedido de demonstração');
  const [message, setMessage] = useState('');

  useEffect(() => {
    setPublicPageMetadata(
      'Contacto e demonstração — FKT',
      'Peça informações ou uma demonstração do FKT. A equipa recebe o seu pedido por email.',
    );
  }, []);

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const body = [
      'Pedido enviado através do formulário público FKT.',
      '',
      `Nome: ${name.trim()}`,
      `Email: ${email.trim()}`,
      `Organização: ${organisation.trim() || 'Não indicada'}`,
      '',
      message.trim(),
    ].join('\n');
    const mailto = `mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
    window.location.href = mailto;
  };

  return (
    <div className="flex min-h-screen flex-col bg-background text-foreground">
      <PublicHeader />
      <main className="flex-1 px-4 py-12 sm:px-6 md:py-16">
        <div className="mx-auto grid max-w-6xl gap-10 lg:grid-cols-[0.8fr_1.2fr]">
          <section className="space-y-5">
            <Link to="/" className="inline-flex items-center text-sm text-muted-foreground hover:text-foreground"><ArrowLeft className="mr-2 h-4 w-4" /> Voltar ao início</Link>
            <div className="space-y-3">
              <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Contacto FKT</p>
              <h1 className="text-3xl font-bold tracking-tight md:text-4xl">Vamos falar sobre o seu trabalho.</h1>
              <p className="leading-relaxed text-muted-foreground">Envie um pedido de informação ou solicite uma demonstração. Indique a actividade e o que pretende acompanhar com o FKT.</p>
            </div>
            <div className="rounded-lg border border-border bg-card p-5">
              <div className="flex items-center gap-3"><Mail className="h-5 w-5 text-primary" /><h2 className="font-semibold">Contacto por email</h2></div>
              <a className="mt-2 inline-block text-sm text-primary underline-offset-4 hover:underline" href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>
            </div>
            <div className="rounded-lg border border-border bg-secondary/30 p-5">
              <div className="flex items-center gap-3"><CalendarDays className="h-5 w-5 text-primary" /><h2 className="font-semibold">Demonstrações</h2></div>
              <p className="mt-2 text-sm leading-relaxed text-muted-foreground">Após recebermos o pedido, responderemos por email para avaliar a necessidade e, se aplicável, combinar uma data. Não existe ainda um calendário de marcação automática.</p>
            </div>
          </section>

          <section className="rounded-xl border border-border bg-card p-5 sm:p-8">
            <div className="mb-6 space-y-2">
              <h2 className="text-xl font-semibold">Enviar pedido</h2>
              <p className="text-sm text-muted-foreground">O formulário prepara uma mensagem no seu programa de email. A mensagem só é enviada depois de a confirmar nesse programa.</p>
            </div>
            <form onSubmit={submit} className="space-y-5">
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-2"><Label htmlFor="contact-name">Nome</Label><Input id="contact-name" autoComplete="name" required maxLength={120} value={name} onChange={event => setName(event.target.value)} /></div>
                <div className="space-y-2"><Label htmlFor="contact-email">Email</Label><Input id="contact-email" type="email" autoComplete="email" required maxLength={254} value={email} onChange={event => setEmail(event.target.value)} /></div>
              </div>
              <div className="space-y-2"><Label htmlFor="contact-organisation">Empresa ou actividade (opcional)</Label><Input id="contact-organisation" autoComplete="organization" maxLength={160} value={organisation} onChange={event => setOrganisation(event.target.value)} /></div>
              <div className="space-y-2"><Label htmlFor="contact-subject">Assunto</Label><select id="contact-subject" value={subject} onChange={event => setSubject(event.target.value)} className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"><option>Pedido de demonstração</option><option>Informações sobre o FKT Core</option><option>Informações sobre aplicações FKT</option><option>Parcerias e outros assuntos</option></select></div>
              <div className="space-y-2"><Label htmlFor="contact-message">Mensagem</Label><Textarea id="contact-message" required minLength={10} maxLength={4000} rows={6} value={message} onChange={event => setMessage(event.target.value)} placeholder="Descreva brevemente o que pretende conhecer ou resolver." /></div>
              <Button type="submit" className="w-full sm:w-auto"><Send className="mr-2 h-4 w-4" /> Preparar email</Button>
            </form>
          </section>
        </div>
      </main>
      <Footer />
    </div>
  );
}
