import { BookOpen, Building2, FolderKanban, CalendarDays, Archive, Package, ClipboardList } from 'lucide-react';
import { Link } from 'react-router-dom';
import { PageHeader } from '@/modules/experience/components/PageHeader';
import { Card, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';

type Section = 'registos' | 'trabalho';
const pages = {
  registos: {
    title: 'Registos',
    description: 'Organize a informação de referência da organização e mantenha os registos relacionados num único espaço.',
    intro: 'Os registos são informação estruturada e reutilizável nas operações do FKT Core e dos módulos activos.',
    links: [
      { title: 'Entidades', description: 'Pessoas e organizações com as quais trabalha.', href: '/entidades', icon: Building2 },
      { title: 'Produtos e serviços', description: 'Catálogo de artigos e serviços utilizados nos registos.', href: '/produtos-servicos', icon: Package },
      { title: 'FKT Cofre', description: 'Documentação transversal, sujeita às permissões do espaço de trabalho.', href: '/cofre', icon: Archive },
    ],
    faq: [
      ['Para que servem os registos?', 'Permitem manter informação estruturada e reutilizável, evitando repetir os mesmos dados em diferentes operações.'],
      ['Quem pode consultar ou alterar registos?', 'A consulta e a alteração dependem do perfil e das permissões atribuídas no espaço de trabalho.'],
      ['Onde ficam os documentos?', 'A documentação transversal é gerida no FKT Cofre. O acesso depende das permissões do serviço.'],
    ],
  },
  trabalho: {
    title: 'Trabalho',
    description: 'Acompanhe projectos e assuntos e consulte os respectivos prazos na Agenda.',
    intro: 'Esta área reúne o trabalho organizado no FKT Core. A Agenda apresenta prazos e datas associados às tarefas, projectos e assuntos.',
    links: [
      { title: 'Projectos', description: 'Organize trabalho com objectivos, datas e acompanhamento.', href: '/projetos', icon: FolderKanban },
      { title: 'Assuntos', description: 'Registe e acompanhe temas que exigem seguimento.', href: '/assuntos', icon: ClipboardList },
      { title: 'Agenda', description: 'Consulte próximas datas, prazos e tarefas agendadas.', href: '/agenda', icon: CalendarDays },
    ],
    faq: [
      ['Onde crio uma tarefa?', 'Utilize o botão global «Criar» e escolha «Tarefa». As datas aplicáveis surgem na Agenda.'],
      ['A Agenda substitui os projectos e assuntos?', 'Não. A Agenda centraliza datas e prazos; os dados e operações continuam a ser geridos nas respectivas áreas.'],
      ['Como acompanho um projecto?', 'Abra «Projectos» para consultar e gerir a informação do projecto.'],
    ],
  },
} as const;

export default function CoreOrientationPage({ section }: { section: Section }) {
  const page = pages[section];
  return (
    <div className='space-y-6'>
      <PageHeader title={page.title} description={page.description} />
      <Card><CardHeader><CardTitle className='flex items-center gap-2'><BookOpen className='h-5 w-5' />Como funciona</CardTitle><CardDescription>{page.intro}</CardDescription></CardHeader></Card>
      <section className='grid gap-4 md:grid-cols-2 lg:grid-cols-3' aria-label='Áreas relacionadas'>
        {page.links.map(item => <Link key={item.href} to={item.href} className='block rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring'><Card className='h-full transition-colors hover:border-primary/50'><CardHeader><CardTitle className='flex items-center gap-2 text-base'><item.icon className='h-5 w-5 text-primary' />{item.title}</CardTitle><CardDescription>{item.description}</CardDescription></CardHeader></Card></Link>)}
      </section>
      <section className='space-y-3'><h2 className='text-lg font-semibold'>Perguntas frequentes</h2>{page.faq.map(([question, answer]) => <Card key={question}><CardHeader className='space-y-1'><CardTitle className='text-sm'>{question}</CardTitle><CardDescription>{answer}</CardDescription></CardHeader></Card>)}</section>
    </div>
  );
}
