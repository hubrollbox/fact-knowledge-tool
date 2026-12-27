import { useEffect } from 'react';
import { ArrowDownToLine, Apple, Monitor, Smartphone, Terminal } from 'lucide-react';
import { PublicHeader } from '@/components/layout/PublicHeader';
import { Footer } from '@/components/layout/Footer';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { setPublicPageMetadata } from '@/lib/seo';

const desktopRun = 'https://github.com/hubrollbox/fact-knowledge-tool/actions/runs/52168117104';
const androidRun = 'https://github.com/hubrollbox/fact-knowledge-tool/actions/runs/52126628930';

function DownloadLink({ href, children }: { href: string; children: React.ReactNode }) {
  return <Button asChild className="w-full sm:w-auto"><a href={href} target="_blank" rel="noreferrer"><ArrowDownToLine className="mr-2 h-4 w-4" />{children}</a></Button>;
}

export default function Downloads() {
  useEffect(() => setPublicPageMetadata('Downloads — FKT', 'Descarregue as aplicações FKT Campo e FKT Escritório. Consulte versões de avaliação, requisitos e instruções de instalação.'), []);

  return <div className="min-h-screen flex flex-col bg-background text-foreground">
    <PublicHeader />
    <main className="flex-1">
      <section className="px-6 py-16 md:py-20">
        <div className="mx-auto max-w-5xl space-y-5">
          <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Aplicações FKT</p>
          <h1 className="text-4xl font-bold tracking-tight md:text-5xl">Downloads</h1>
          <p className="max-w-3xl text-lg leading-relaxed text-muted-foreground">Instale o FKT no dispositivo de trabalho. O FKT Campo e o FKT Escritório utilizam a mesma conta, workspace, permissões e dados.</p>
          <div className="rounded-lg border border-amber-500/40 bg-amber-500/5 p-4 text-sm">
            <p className="font-semibold">Versões de avaliação — não são versões finais de produção.</p>
            <p className="mt-1 text-muted-foreground">Os ficheiros abaixo são artefactos temporários de integração contínua. Podem exigir sessão GitHub para descarregar e expiram nas datas indicadas. Não utilize dados reais nem considere estas builds validadas para utilização operacional.</p>
          </div>
        </div>
      </section>

      <section className="border-y border-border bg-secondary/20 px-6 py-14">
        <div className="mx-auto max-w-5xl space-y-6">
          <div className="flex items-center gap-3"><Monitor className="h-7 w-7 text-primary" /><div><h2 className="text-2xl font-bold">FKT Escritório</h2><p className="text-sm text-muted-foreground">Aplicação desktop para Windows, macOS e Linux.</p></div></div>
          <Card>
            <CardHeader><CardTitle>Build de avaliação — 27/12/2026</CardTitle><CardDescription>Commit fc06c24 · CI concluída com sucesso nos três sistemas operativos.</CardDescription></CardHeader>
            <CardContent className="space-y-5">
              <div className="grid gap-4 md:grid-cols-3">
                <div className="space-y-2"><h3 className="font-semibold">Windows</h3><p className="text-sm text-muted-foreground">Instalador MSI ou EXE, conforme o pacote disponível no artefacto.</p><DownloadLink href="https://api.github.com/repos/hubrollbox/fact-knowledge-tool/actions/artifacts/17999144359/zip">Descarregar Windows</DownloadLink></div>
                <div className="space-y-2"><h3 className="font-semibold">macOS</h3><p className="text-sm text-muted-foreground">Imagem de disco DMG.</p><DownloadLink href="https://api.github.com/repos/hubrollbox/fact-knowledge-tool/actions/artifacts/17998689537/zip">Descarregar macOS</DownloadLink></div>
                <div className="space-y-2"><h3 className="font-semibold">Linux</h3><p className="text-sm text-muted-foreground">Pacotes AppImage, DEB ou RPM, conforme o pacote disponível no artefacto.</p><DownloadLink href="https://api.github.com/repos/hubrollbox/fact-knowledge-tool/actions/artifacts/17999367953/zip">Descarregar Linux</DownloadLink></div>
              </div>
              <div className="rounded-md bg-muted/50 p-3 text-xs text-muted-foreground"><p>Artefactos alojados no GitHub Actions. Expiram em 26/01/2027. SHA-256 dos arquivos ZIP: Windows <code className="break-all">ad4b7716c8f766cd4f793a8e2e07396ce854060f5e6f978aeec44dde3d44da39</code>; macOS <code className="break-all">88f11b406c38267ccb7f330e553d82f407fb280c710d42deb49dd08b94fcb2c4</code>; Linux <code className="break-all">4273eb5534237a23d9cdf6686f4c688517a65c2c218e775cdf112766c7637a3c</code>. Estes hashes identificam os arquivos ZIP do artefacto, não os instaladores extraídos.</p><p className="mt-2">A assinatura/notarização dos instaladores não está confirmada e a instalação em computadores reais ainda não foi validada.</p></div>
              <p className="text-sm"><a className="underline underline-offset-4 hover:text-primary" href={desktopRun} target="_blank" rel="noreferrer">Consultar execução CI e ficheiros disponíveis</a></p>
            </CardContent>
          </Card>
        </div>
      </section>

      <section className="px-6 py-14">
        <div className="mx-auto max-w-5xl space-y-6">
          <div className="flex items-center gap-3"><Smartphone className="h-7 w-7 text-primary" /><div><h2 className="text-2xl font-bold">FKT Campo</h2><p className="text-sm text-muted-foreground">Aplicação Android para utilização no terreno.</p></div></div>
          <Card>
            <CardHeader><CardTitle>POC Android — versão experimental</CardTitle><CardDescription>Build de 27/12/2026 · não assinada para produção.</CardDescription></CardHeader>
            <CardContent className="space-y-4">
              <p className="text-sm text-muted-foreground">Esta APK foi instalada e aberta inicialmente num dispositivo Android. Essa confirmação não valida ainda autenticação, permissões, workspace, sessão ou fluxos de evidência. Não é a APK de release assinada.</p>
              <DownloadLink href="https://api.github.com/repos/hubrollbox/fact-knowledge-tool/actions/artifacts/17983031805/zip">Descarregar APK experimental</DownloadLink>
              <p className="text-xs text-muted-foreground">Artefacto temporário: expira em 03/01/2027. O arquivo ZIP tem SHA-256 <code className="break-all">9905aa36df38112bdec4318c9796335044e13fddb9e63d3bb815ee8809d04c56</code>. O ZIP contém a APK de teste.</p>
              <p className="text-sm"><a className="underline underline-offset-4 hover:text-primary" href={androidRun} target="_blank" rel="noreferrer">Consultar execução CI</a></p>
            </CardContent>
          </Card>
        </div>
      </section>

      <section className="border-y border-border bg-secondary/20 px-6 py-14">
        <div className="mx-auto max-w-5xl space-y-6">
          <h2 className="text-2xl font-bold">Instruções de instalação</h2>
          <div className="grid gap-5 md:grid-cols-2">
            <Card><CardHeader><CardTitle className="flex items-center gap-2"><Monitor className="h-5 w-5" />Windows</CardTitle></CardHeader><CardContent className="space-y-2 text-sm text-muted-foreground"><ol className="list-decimal space-y-1 pl-5"><li>Descarregue e extraia o ZIP.</li><li>Execute o instalador MSI ou EXE incluído.</li><li>Siga os passos apresentados pelo instalador.</li><li>Abra o FKT Escritório e entre com a sua conta FKT.</li></ol><p>Se o Windows apresentar um aviso de segurança, não contorne o aviso nesta build experimental.</p></CardContent></Card>
            <Card><CardHeader><CardTitle className="flex items-center gap-2"><Apple className="h-5 w-5" />macOS</CardTitle></CardHeader><CardContent className="space-y-2 text-sm text-muted-foreground"><ol className="list-decimal space-y-1 pl-5"><li>Descarregue e extraia o ZIP.</li><li>Abra o ficheiro DMG.</li><li>Arraste a aplicação para a pasta Aplicações, se o instalador o indicar.</li><li>Abra o FKT Escritório e entre com a sua conta FKT.</li></ol><p>A assinatura e notarização não estão confirmadas. Não altere as definições de segurança para forçar a abertura.</p></CardContent></Card>
            <Card><CardHeader><CardTitle className="flex items-center gap-2"><Terminal className="h-5 w-5" />Linux</CardTitle></CardHeader><CardContent className="space-y-2 text-sm text-muted-foreground"><ol className="list-decimal space-y-1 pl-5"><li>Descarregue e extraia o ZIP.</li><li>Para DEB ou RPM, utilize o instalador de pacotes da sua distribuição.</li><li>Para AppImage, conceda permissão de execução ao ficheiro e execute-o.</li><li>Entre com a sua conta FKT.</li></ol><p>As dependências podem variar consoante a distribuição Linux.</p></CardContent></Card>
            <Card><CardHeader><CardTitle className="flex items-center gap-2"><Smartphone className="h-5 w-5" />Android — APK experimental</CardTitle></CardHeader><CardContent className="space-y-2 text-sm text-muted-foreground"><ol className="list-decimal space-y-1 pl-5"><li>Descarregue e extraia o ZIP no dispositivo.</li><li>Abra o ficheiro APK.</li><li>O Android poderá pedir autorização para instalar aplicações desta origem.</li><li>Não prossiga se não reconhecer a origem ou se o sistema apresentar um aviso que não compreenda.</li></ol><p>Esta POC não é uma versão de produção nem deve ser instalada em dispositivos de trabalho com dados reais.</p></CardContent></Card>
          </div>
          <div className="rounded-lg border border-border p-4 text-sm text-muted-foreground"><p className="font-semibold text-foreground">Antes de instalar</p><p className="mt-1">As versões de avaliação destinam-se a testes técnicos controlados. Campo e Escritório partilham a mesma conta, workspace e dados; não utilize informação real ou confidencial. A distribuição permanente, as assinaturas e a validação funcional continuam em preparação.</p></div>
        </div>
      </section>
    </main>
    <Footer />
  </div>;
}
