import { useEffect, useState, type FormEvent } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ArrowLeft, Send } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { PublicHeader } from '@/components/layout/PublicHeader';
import { Footer } from '@/components/layout/Footer';
import { setPublicPageMetadata } from '@/lib/seo';
import { supabase } from '@/integrations/supabase/client';

const contactSubjects = ['Pedido de demonstração', 'Informações sobre o FKT Core', 'Informações sobre aplicações FKT', 'Programa Fundador', 'Plano Solo', 'Plano Pro', 'Plano Enterprise', 'Parcerias e outros assuntos'];

export default function Contacto() {
  const [searchParams] = useSearchParams();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [organisation, setOrganisation] = useState('');
  const [subject, setSubject] = useState(() => {
    const requested = searchParams.get('assunto');
    return contactSubjects.includes(requested ?? '') ? requested! : 'Pedido de demonstração';
  });
  const [message, setMessage] = useState('');
  const [website, setWebsite] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);

  useEffect(() => setPublicPageMetadata('Contacto — FKT', 'Peça informações ou solicite uma demonstração do FKT através do formulário de contacto.'), []);

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (submitting) return;
    setSubmitting(true);
    setFeedback(null);
    try {
      const { data, error } = await supabase.functions.invoke('fkt-public-contact', {
        body: {
          name: name.trim(),
          email: email.trim(),
          organisation: organisation.trim(),
          subject,
          message: message.trim(),
          website,
        },
      });
      if (error || data?.accepted !== true) throw error ?? new Error('Pedido não aceite');
      setFeedback({ ok: true, text: 'Pedido enviado. Obrigado pelo contacto; responderemos assim que possível.' });
      setName('');
      setEmail('');
      setOrganisation('');
      setSubject('Pedido de demonstração');
      setMessage('');
      setWebsite('');
    } catch {
      setFeedback({ ok: false, text: 'Não foi possível enviar o pedido. Tente novamente mais tarde.' });
    } finally {
      setSubmitting(false);
    }
  };

  return <div className="flex min-h-screen flex-col bg-background text-foreground">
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
        </section>
        <section className="rounded-xl border border-border bg-card p-5 sm:p-8">
          <div className="mb-6 space-y-2">
            <h2 className="text-xl font-semibold">Formulário de contacto</h2>
            <p className="text-sm text-muted-foreground">Ao submeter, os dados são enviados directamente à equipa FKT para resposta ao seu pedido. Não serão utilizados automaticamente para comunicações de marketing.</p>
          </div>
          <form onSubmit={submit} className="space-y-5">
            <div className="hidden" aria-hidden="true"><label htmlFor="contact-website">Website</label><input id="contact-website" tabIndex={-1} autoComplete="off" value={website} onChange={event => setWebsite(event.target.value)} /></div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2"><Label htmlFor="contact-name">Nome</Label><Input id="contact-name" autoComplete="name" required maxLength={120} value={name} onChange={event => setName(event.target.value)} /></div>
              <div className="space-y-2"><Label htmlFor="contact-email">Email</Label><Input id="contact-email" type="email" autoComplete="email" required maxLength={254} value={email} onChange={event => setEmail(event.target.value)} /></div>
            </div>
            <div className="space-y-2"><Label htmlFor="contact-organisation">Empresa ou actividade (opcional)</Label><Input id="contact-organisation" autoComplete="organization" maxLength={160} value={organisation} onChange={event => setOrganisation(event.target.value)} /></div>
            <div className="space-y-2"><Label htmlFor="contact-subject">Assunto</Label><select id="contact-subject" value={subject} onChange={event => setSubject(event.target.value)} className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"><option>Pedido de demonstração</option><option>Informações sobre o FKT Core</option><option>Informações sobre aplicações FKT</option><option>Programa Fundador</option><option>Plano Solo</option><option>Plano Pro</option><option>Plano Enterprise</option><option>Parcerias e outros assuntos</option></select></div>
            <div className="space-y-2"><Label htmlFor="contact-message">Mensagem</Label><Textarea id="contact-message" required minLength={10} maxLength={4000} rows={6} value={message} onChange={event => setMessage(event.target.value)} placeholder="Descreva brevemente o que pretende conhecer ou resolver." /></div>
            {feedback && <p role="status" aria-live="polite" className={feedback.ok ? "text-sm text-foreground" : "text-sm text-destructive"}>{feedback.text}</p>}
            <Button type="submit" disabled={submitting} className="w-full sm:w-auto"><Send className="mr-2 h-4 w-4" /> {submitting ? "A enviar…" : "Enviar pedido"}</Button>
            <p className="text-xs text-muted-foreground">Ao enviar, confirma que leu a <Link to="/privacidade" className="underline">Política de Privacidade</Link>.</p>
          </form>
        </section>
      </div>
    </main>
    <Footer />
  </div>;
}
