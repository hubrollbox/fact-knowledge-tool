import { Link } from 'react-router-dom';
import { ArrowRight, CheckCircle2, Info } from 'lucide-react';
import { PublicHeader } from '@/components/layout/PublicHeader';
import { Footer } from '@/components/layout/Footer';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';

export default function PrecosUtilizacao() {
  return (
    <div className="min-h-screen flex flex-col bg-background text-foreground">
      <PublicHeader />
      <main className="flex-1">
        <section className="px-6 py-16 md:py-24">
          <div className="mx-auto max-w-4xl space-y-6 text-center">
            <p className="text-xs uppercase tracking-wider text-muted-foreground">FKT · Condições de utilização</p>
            <h1 className="text-4xl font-bold tracking-tight md:text-5xl">Preços e utilização</h1>
            <p className="mx-auto max-w-2xl text-lg leading-relaxed text-muted-foreground">
              Informação clara sobre o modelo de acesso, os planos e os custos da plataforma FKT.
            </p>
            <div className="mx-auto flex max-w-2xl items-start gap-3 rounded-lg border border-border bg-card p-4 text-left">
              <Info className="mt-0.5 h-5 w-5 shrink-0 text-muted-foreground" />
              <p className="text-sm leading-6">
                Os preços finais e os limites de cada plano ainda não estão publicados. Estão em validação no âmbito do piloto FKT Works. Não apresentamos valores indicativos como se fossem preços contratualizados.
              </p>
            </div>
          </div>
        </section>

        <section className="border-t border-border bg-secondary/30 px-6 py-16">
          <div className="mx-auto grid max-w-5xl gap-5 md:grid-cols-2">
            <Card>
              <CardHeader><CardTitle>Como está pensado o acesso</CardTitle></CardHeader>
              <CardContent className="space-y-3 text-sm leading-6 text-muted-foreground">
                <p>O modelo comercial em avaliação é de subscrição, tendo o workspace como unidade comercial de referência.</p>
                <p>Os planos conceptuais — Individual, Profissional, Equipa e Empresa — ainda não têm preços nem limites finais aprovados para publicação.</p>
                <p>A utilização de módulos depende do estado de disponibilidade de cada módulo e das permissões atribuídas no workspace.</p>
              </CardContent>
            </Card>
            <Card>
              <CardHeader><CardTitle>O que será explicado em cada plano</CardTitle></CardHeader>
              <CardContent className="space-y-3 text-sm leading-6 text-muted-foreground">
                {['Número de utilizadores incluídos e regras para membros adicionais', 'Módulos e funcionalidades disponíveis', 'Limites de obras, armazenamento e documentos, se aplicáveis', 'Exportações, suporte e condições de utilização', 'Periodicidade, renovação e cancelamento'].map(item => (
                  <div key={item} className="flex items-start gap-2"><CheckCircle2 className="mt-1 h-4 w-4 shrink-0 text-muted-foreground" /><span>{item}</span></div>
                ))}
                <p>Estes pontos serão publicados quando estiverem definidos e corresponderem a limites efetivamente aplicados na aplicação.</p>
              </CardContent>
            </Card>
          </div>
        </section>

        <section className="border-t border-border px-6 py-16">
          <div className="mx-auto max-w-3xl space-y-6">
            <div className="text-center space-y-2">
              <p className="text-xs uppercase tracking-wider text-muted-foreground">Informação prática</p>
              <h2 className="text-2xl font-bold tracking-tight">Perguntas frequentes</h2>
            </div>
            <div className="divide-y divide-border rounded-lg border border-border">
              <details className="p-4">
                <summary className="cursor-pointer font-medium">Já existem preços definitivos?</summary>
                <p className="mt-3 text-sm leading-6 text-muted-foreground">Não. Os preços e os limites dos planos ainda não foram aprovados. Qualquer valor discutido durante a preparação do piloto é apenas uma hipótese e não constitui uma oferta comercial.</p>
              </details>
              <details className="p-4">
                <summary className="cursor-pointer font-medium">O que será considerado na subscrição?</summary>
                <p className="mt-3 text-sm leading-6 text-muted-foreground">O workspace é a unidade comercial de referência actualmente em avaliação. A composição dos planos, os membros incluídos e eventuais módulos adicionais serão comunicados antes de qualquer adesão paga.</p>
              </details>
              <details className="p-4">
                <summary className="cursor-pointer font-medium">Como posso participar no piloto?</summary>
                <p className="mt-3 text-sm leading-6 text-muted-foreground">Pode apresentar um pedido de acesso ao piloto FKT Works na página do módulo. O envio do pedido não cria uma conta nem garante a admissão; o acesso depende de confirmação.</p>
              </details>
              <details className="p-4">
                <summary className="cursor-pointer font-medium">Como funciona o cancelamento?</summary>
                <p className="mt-3 text-sm leading-6 text-muted-foreground">As condições de cancelamento, renovação e cobrança serão apresentadas antes da contratação de qualquer plano pago. Não é devido pagamento pela mera criação de conta ou pelo envio de um pedido de acesso ao piloto, na ausência de uma oferta comercial activa e aceite.</p>
              </details>
              <details className="p-4">
                <summary className="cursor-pointer font-medium">Como são tratados os meus dados e onde obtenho ajuda?</summary>
                <p className="mt-3 text-sm leading-6 text-muted-foreground">O tratamento de dados está descrito na <Link to="/privacidade" className="underline underline-offset-2">Política de Privacidade</Link>. Para instruções de utilização e apoio, consulte <Link to="/ajuda-suporte" className="underline underline-offset-2">Ajuda e Suporte</Link>.</p>
              </details>
            </div>
          </div>
        </section>

        <section className="mx-auto max-w-3xl space-y-5 px-6 py-16 text-center">
          <h2 className="text-2xl font-bold tracking-tight">Interessado no piloto FKT Works?</h2>
          <p className="text-muted-foreground">O piloto permite validar a utilização real com fiscais de obra e pequenas equipas antes da definição final das condições comerciais.</p>
          <div className="flex flex-col justify-center gap-3 sm:flex-row">
            <Button asChild><Link to="/modulos/obras#pedido-piloto">Pedir acesso ao piloto <ArrowRight className="ml-2 h-4 w-4" /></Link></Button>
            <Button asChild variant="outline"><Link to="/ajuda-suporte">Consultar ajuda e suporte</Link></Button>
          </div>
        </section>
      </main>
      <Footer />
    </div>
  );
}
