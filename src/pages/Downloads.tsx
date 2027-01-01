import { useEffect, useState } from 'react';
import { ArrowDownToLine, Apple, Monitor, Smartphone, Terminal } from 'lucide-react';
import { PublicHeader } from '@/components/layout/PublicHeader';
import { Footer } from '@/components/layout/Footer';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { setPublicPageMetadata } from '@/lib/seo';

function ReleaseUpdatedAt({ tag }: { tag: string }) {
  const [updatedAt, setUpdatedAt] = useState<string | null>(null);
  useEffect(() => {
    const controller = new AbortController();
    fetch(`https://api.github.com/repos/hubrollbox/fact-knowledge-tool/releases/tags/${tag}`, { signal: controller.signal, headers: { Accept: 'application/vnd.github+json' } })
      .then(response => { if (!response.ok) throw new Error('Release indisponível'); return response.json(); })
      .then(release => { if (typeof release.updated_at === 'string') setUpdatedAt(release.updated_at); })
      .catch(() => setUpdatedAt(null));
    return () => controller.abort();
  }, [tag]);
  return <p className="text-xs text-muted-foreground">Última actualização: {updatedAt ? new Intl.DateTimeFormat('pt-PT', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Europe/Lisbon' }).format(new Date(updatedAt)) : 'data temporariamente indisponível'} · sincronizada com a publicação no GitHub.</p>;
}

function DownloadLink({ href, children }: { href: string; children: React.ReactNode }) {
  return <Button asChild className="w-full sm:w-auto"><a href={href} target="_blank" rel="noreferrer"><ArrowDownToLine className="mr-2 h-4 w-4" />{children}</a></Button>;
}

export default function Downloads() {
  useEffect(() => setPublicPageMetadata('Transferências — FKT', 'Obtenha as aplicações FKT Campo e FKT Escritório e consulte as instruções de instalação.'), []);

  return <div className="min-h-screen flex flex-col bg-background text-foreground">
    <PublicHeader />
    <main className="flex-1">
      <section className="px-6 py-16 md:py-20">
        <div className="mx-auto max-w-5xl space-y-5">
          <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Aplicações FKT</p>
          <h1 className="text-4xl font-bold tracking-tight md:text-5xl">Transferências</h1>
          <p className="max-w-3xl text-lg leading-relaxed text-muted-foreground">Descarregue a aplicação adequada ao seu dispositivo. O FKT Campo e o FKT Escritório utilizam a mesma conta, workspace, permissões e dados. O FKT Escritório abre directamente no início de sessão; as páginas institucionais permanecem no site.</p>
          <div className="rounded-lg border border-amber-500/40 bg-amber-500/5 p-4 text-sm">
            <p className="font-semibold">Versões de avaliação</p>
            <p className="mt-1 text-muted-foreground">Estas aplicações destinam-se a testes e ainda não são versões finais de produção. Não utilize dados reais ou confidenciais.</p>
          </div>
        </div>
      </section>

      <section id="fkt-escritorio" className="border-y border-border bg-secondary/20 px-6 py-14">
        <div className="mx-auto max-w-5xl space-y-6">
          <div className="flex items-center gap-3"><Monitor className="h-7 w-7 text-primary" /><div><h2 className="text-2xl font-bold">FKT Escritório</h2><p className="text-sm text-muted-foreground">Aplicação para Windows, macOS e Linux.</p></div></div>
          <Card>
            <CardHeader><CardTitle>Escolha o seu sistema operativo</CardTitle><ReleaseUpdatedAt tag="desktop-evaluation" /></CardHeader>
            <CardContent className="grid gap-5 md:grid-cols-3">
              <div className="space-y-2"><h3 className="font-semibold">Windows</h3><p className="text-sm text-muted-foreground">Instalador para Windows.</p><DownloadLink href="https://github.com/hubrollbox/fact-knowledge-tool/releases/download/desktop-evaluation/fkt-escritorio-windows.zip">Descarregar para Windows</DownloadLink></div>
              <div className="space-y-2"><h3 className="font-semibold">macOS</h3><p className="text-sm text-muted-foreground">Aplicação para macOS.</p><DownloadLink href="https://github.com/hubrollbox/fact-knowledge-tool/releases/download/desktop-evaluation/fkt-escritorio-macos.zip">Descarregar para macOS</DownloadLink></div>
              <div className="space-y-2"><h3 className="font-semibold">Linux</h3><p className="text-sm text-muted-foreground">Pacote para Linux.</p><DownloadLink href="https://github.com/hubrollbox/fact-knowledge-tool/releases/download/desktop-evaluation/fkt-escritorio-linux.zip">Descarregar para Linux</DownloadLink></div>
              <div className="md:col-span-3 space-y-2 border-t border-border pt-4">
                <p className="text-sm font-medium">Verificação de integridade dos instaladores</p>
                <p className="text-sm text-muted-foreground">A publicação de avaliação inclui um manifesto SHA-256 com os hashes dos instaladores individuais e dos arquivos ZIP. Compare o hash do ficheiro descarregado com o valor correspondente no manifesto antes de executar o instalador.</p>
                <a className="text-sm font-medium text-primary underline underline-offset-4" href="https://github.com/hubrollbox/fact-knowledge-tool/releases/download/desktop-evaluation/FKT-ESCRITORIO-SHA256SUMS.txt" target="_blank" rel="noreferrer">Consultar manifesto SHA-256 do FKT Escritório</a>
              </div>
            </CardContent>
          </Card>
        </div>
      </section>

      <section id="fkt-campo" className="px-6 py-14">
        <div className="mx-auto max-w-5xl space-y-6">
          <div className="flex items-center gap-3"><Smartphone className="h-7 w-7 text-primary" /><div><h2 className="text-2xl font-bold">FKT Campo</h2><p className="text-sm text-muted-foreground">Aplicação Android para utilização no terreno.</p></div></div>
          <Card>
            <CardHeader><CardTitle>Android</CardTitle><ReleaseUpdatedAt tag="campo-v1.0.0" /></CardHeader>
            <CardContent className="space-y-3">
              <p className="text-sm text-muted-foreground">APK assinada v1.0.0. A instalação e o arranque inicial foram confirmados num dispositivo Android; a validação funcional completa e a actualização entre versões continuam em curso.</p>
              <div className="space-y-2 rounded-md border border-border p-3 text-sm">
                <p className="font-medium">Requisitos mínimos</p>
                <p className="text-muted-foreground">Android 8.0 ou posterior (API 26+), com Android System WebView/Chrome actualizado. </p>
                <p className="font-medium">Novidades da versão 1.0.0 — avaliação</p>
                <ul className="list-disc space-y-1 pl-5 text-muted-foreground">
                  <li>Primeira versão instalável do FKT Campo, com interface e navegação próprias para utilização móvel.</li>
                  <li>Utiliza a conta, o workspace e as permissões da plataforma FKT; as funcionalidades disponíveis dependem dos módulos activos e dos acessos atribuídos.</li>
                  <li>Não inclui modo offline.</li>
                  <li>O envio de ficheiros, fotografias e evidências permanece indisponível enquanto o controlo antimalware transversal não estiver validado.</li>
                </ul>
              </div>
              <DownloadLink href="https://github.com/hubrollbox/fact-knowledge-tool/releases/download/campo-v1.0.0/fkt-campo-android-release.apk">Descarregar para Android</DownloadLink>
              <div className="space-y-1 rounded-md border border-border p-3 text-sm">
                <p className="font-medium">Verificação SHA-256 da APK</p>
                <p className="break-all font-mono text-xs text-muted-foreground">O ficheiro SHA-256 é publicado juntamente com a APK na mesma release. Descarregue-o para confirmar a integridade da versão obtida.</p>
                <a className="font-medium text-primary underline underline-offset-4" href="https://github.com/hubrollbox/fact-knowledge-tool/releases/download/campo-v1.0.0/fkt-campo-android-release.apk.sha256" target="_blank" rel="noreferrer">Descarregar ficheiro SHA-256</a>
              </div>
            </CardContent>
          </Card>
        </div>
      </section>

      <section className="border-y border-border bg-secondary/20 px-6 py-14">
        <div className="mx-auto max-w-5xl space-y-6">
          <h2 className="text-2xl font-bold">Instruções de instalação</h2>
          <div className="grid gap-5 md:grid-cols-2">
            <Card><CardHeader><CardTitle className="flex items-center gap-2"><Monitor className="h-5 w-5" />Windows</CardTitle></CardHeader><CardContent className="space-y-2 text-sm text-muted-foreground"><ol className="list-decimal space-y-1 pl-5"><li>Descarregue e extraia o ficheiro ZIP.</li><li>Execute o instalador incluído.</li><li>Siga os passos apresentados.</li><li>Abra o FKT Escritório; a aplicação apresenta directamente o ecrã de início de sessão.</li></ol><p>Se o Windows apresentar um aviso de segurança, não force a instalação.</p></CardContent></Card>
            <Card><CardHeader><CardTitle className="flex items-center gap-2"><Apple className="h-5 w-5" />macOS</CardTitle></CardHeader><CardContent className="space-y-2 text-sm text-muted-foreground"><ol className="list-decimal space-y-1 pl-5"><li>Descarregue e extraia o ficheiro ZIP.</li><li>Abra o ficheiro DMG.</li><li>Instale a aplicação conforme indicado.</li><li>Abra o FKT Escritório e entre com a sua conta FKT.</li></ol><p>A assinatura e notarização não estão confirmadas. Não altere as definições de segurança para forçar a abertura.</p></CardContent></Card>
            <Card><CardHeader><CardTitle className="flex items-center gap-2"><Terminal className="h-5 w-5" />Linux</CardTitle></CardHeader><CardContent className="space-y-2 text-sm text-muted-foreground"><ol className="list-decimal space-y-1 pl-5"><li>Descarregue e extraia o ficheiro ZIP.</li><li>Instale o pacote adequado à sua distribuição.</li><li>Se utilizar AppImage, conceda permissão de execução e abra o ficheiro.</li><li>Entre com a sua conta FKT.</li></ol></CardContent></Card>
            <Card><CardHeader><CardTitle className="flex items-center gap-2"><Smartphone className="h-5 w-5" />Android</CardTitle></CardHeader><CardContent className="space-y-2 text-sm text-muted-foreground"><ol className="list-decimal space-y-1 pl-5"><li>Descarregue a APK para o dispositivo.</li><li>Abra o ficheiro APK.</li><li>O Android poderá pedir autorização para instalar aplicações desta origem.</li><li>Não prossiga se não reconhecer a origem ou se surgir um aviso de segurança.</li></ol><p>Esta versão destina-se a testes. Não a utilize com dados reais ou confidenciais.</p></CardContent></Card>
          </div>
        </div>
      </section>
    </main>
    <Footer />
  </div>;
}
