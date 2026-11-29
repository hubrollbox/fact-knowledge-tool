import { Modulo } from '@/types/modulos';

export const modulos: Modulo[] = [
  {
    slug: 'obras',
    nome: 'FKT Works',
    descricao: 'Fiscalização de obra, diário de obra, ocorrências e ações',
    icone: 'HardHat',
    destaque: 'Piloto fechado',
    tagline: 'Organiza o acompanhamento da obra, desde as visitas e observações no terreno até à análise das ocorrências, às decisões e ao seguimento das ações.',
    problemas: [
      'Visitas, fotografias e observações dispersas por cadernos, mensagens, folhas de cálculo e pastas.',
      'Ocorrências sem ligação clara à análise técnica, à decisão tomada, ao responsável e ao prazo de resolução.',
      'Retrabalho e perda de contexto na passagem da informação recolhida no terreno para o trabalho de análise e acompanhamento.',
    ],
    rotaPrincipal: '/obras',
    descricaoLonga: [
      'O FKT Works liga o trabalho realizado no terreno ao acompanhamento no escritório. Cada obra reúne os seus dados de identificação, visitas, registos do Diário, fotografias e ocorrências. Uma observação pode ser desenvolvida com contexto, referências, análise e decisão, e acompanhada através de ações com responsáveis, prazos e estado.',
      'Foi pensado para fiscais de obra independentes, diretores de fiscalização e pequenas equipas técnicas. Não pretende substituir um ERP, o planeamento global da empreitada ou os sistemas de gestão do empreiteiro. O seu foco é manter evidência, análise e seguimento ligados ao contexto da obra.',
    ],
    funcionalidades: [
      { icone: 'Building2', titulo: 'Obras', descricao: 'Nome, morada, cliente e responsável, com histórico de visitas.' },
      { icone: 'ClipboardList', titulo: 'Visitas de obra', descricao: 'Data, hora, notas gerais e localização quando autorizada.' },
      { icone: 'Camera', titulo: 'Ocorrências com fotografia', descricao: 'Captura rápida no telemóvel: foto, nota curta e prioridade.' },
      { icone: 'GitBranch', titulo: 'Análise estruturada', descricao: 'Contexto, problema, referências, análise e decisão — completáveis no escritório.' },
      { icone: 'ListChecks', titulo: 'Ações e prazos', descricao: 'Correções com responsável, prazo e estado até ao fecho.' },
    ],
    fluxo: [
      { titulo: 'Cria a obra', descricao: 'Identifica a obra, o cliente e a morada.' },
      { titulo: 'Regista no Diário', descricao: 'Documenta o que aconteceu na obra e acrescenta a informação relevante.' },
      { titulo: 'Adiciona ocorrências', descricao: 'Fotografia, descrição curta, prioridade e estado.' },
      { titulo: 'Completa a decisão', descricao: 'Referências, análise e ação corretiva com prazo.' },
      { titulo: 'Acompanha as ações', descricao: 'Consulta responsáveis, prazos e estado das ações registadas.' },
    ],
    faq: [
      { q: 'Para quem é?', a: 'Fiscais de obra, diretores de obra, técnicos de qualidade e empresas de remodelação.' },
      { q: 'Tenho de preencher tudo em obra?', a: 'Não. No terreno basta a fotografia e uma nota; a análise pode ser completada mais tarde.' },
      { q: 'A localização é certificada?', a: 'Não. É um registo de localização e hora, guardado apenas com a sua autorização.' },
      
      { q: 'O FKT Works já permite criar e importar orçamentos?', a: 'A evolução funcional em estudo para orçamentação contempla criação de orçamentos, importação de ficheiros Excel e PDF com validação antes de gravar, gestão de versões e acompanhamento de medições. Esta área deve ser apresentada como evolução planeada, não como capacidade incluída no fluxo actual.' },
    ],
  },
  {
    slug: 'juridico',
    nome: 'FKT Lex',
    descricao: 'Processos, documentos e prazos',
    icone: 'Scale',
    destaque: 'Em preparação',
    emPreparacao: true,
    tagline: 'Organiza processos, prazos e documentos com rigor.',
    problemas: [
      'Factos, documentos, fontes e prazos distribuídos por emails, pastas e apontamentos sem uma relação comum.',
      'Dificuldade em reconstruir o percurso entre os factos do processo, a questão jurídica, as fontes consultadas e a conclusão.',
      'Alterações, diligências e decisões sem um histórico de consulta simples e coerente.',
    ],
    rotaPrincipal: '/juridico',
    descricaoLonga: [
      'O FKT Lex organiza o trabalho jurídico em dossiers estruturados. Em cada processo, relaciona intervenientes, factos, questões jurídicas, documentos, fontes, prazos e conclusões, mantendo o contexto necessário para compreender como a análise foi construída.',
      'A análise pode ser organizada segundo o método FIRAC — Factos, Issue (questão), Rule (regra), Application (aplicação) e Conclusion (conclusão). Esta estrutura ajuda a separar o que aconteceu, a questão a resolver, as normas e fontes relevantes, a aplicação ao caso e a conclusão fundamentada.',
    ],
    funcionalidades: [
      { icone: 'FolderKanban', titulo: 'Processos estruturados', descricao: 'Cada processo num dossier com factos, partes e documentos.' },
      { icone: 'Clock', titulo: 'Controlo de prazos', descricao: 'Alertas visuais para prazos críticos (vermelho <3d, amarelo <7d).' },
      { icone: 'FileText', titulo: 'Documentos centralizados', descricao: 'Carregamento privado, URLs assinados, 50MB por ficheiro.' },
      { icone: 'GitBranch', titulo: 'FIRAC integrado', descricao: 'Análise jurídica estruturada por questão jurídica, com factos e conclusões.' },
      { icone: 'Users', titulo: 'Clientes e partes', descricao: 'Liga processos a clientes ou mantém-nos isolados.' },
      { icone: 'Printer', titulo: 'Relatórios imprimíveis', descricao: 'Exportação otimizada para impressão (Ctrl+P).' },
    ],
    fluxo: [
      { titulo: 'Cria o dossier', descricao: 'Define título, assunto e cliente (opcional).' },
      { titulo: 'Adiciona factos e documentos', descricao: 'Carrega ficheiros e regista factos relevantes.' },
      { titulo: 'Estrutura o FIRAC', descricao: 'Define a questão jurídica, as regras aplicáveis e a aplicação aos factos.' },
      { titulo: 'Acompanha prazos', descricao: 'Usa o Planner para próximas ações e prazos.' },
      { titulo: 'Conclui e arquiva', descricao: 'Fecha conclusões, exporta relatório, arquiva.' },
    ],
    faq: [
      
      
      { q: 'O FKT Lex presta aconselhamento jurídico?', a: 'Não. É concebido como ferramenta de organização factual e de apoio à estruturação de processos. Não substitui a análise nem o aconselhamento de um profissional habilitado.' },
    ],
  },
  {
    slug: 'canil',
    nome: 'FKT Vet',
    descricao: 'Animais, ninhadas e alojamento',
    icone: 'Dog',
    destaque: 'Em preparação',
    emPreparacao: true,
    tagline: 'Gere animais, ninhadas e reservas de alojamento.',
    problemas: [
      'Identificação, documentos e histórico de saúde repartidos por suportes e aplicações diferentes.',
      'Dificuldade em consultar a sequência de vacinas, desparasitações, tratamentos, exames e ocorrências de cada animal.',
      'Ninhadas, tarefas diárias, reservas e estadias geridas sem uma visão articulada.',
    ],
    rotaPrincipal: '/canil',
    descricaoLonga: [
      'O FKT Vet organiza a informação de cada animal numa ficha longitudinal, reunindo identificação, origem, microchip, documentos e histórico sanitário. Relaciona essa informação com a gestão de ninhadas, agenda, tarefas e alojamento, de acordo com a actividade do estabelecimento.',
      'Destina-se a estruturas que acompanham animais ao longo do tempo, como centros de alojamento, criadores responsáveis, associações e unidades veterinárias. A informação fica organizada por animal e pode ser consultada no contexto da ninhada, estadia ou acompanhamento.',
    ],
    funcionalidades: [
      { icone: 'Dog', titulo: 'Fichas de animais', descricao: 'Identificação, raça, microchip, histórico sanitário.' },
      { icone: 'CalendarDays', titulo: 'Agenda diária', descricao: 'Vista rápida de tarefas, consultas e tratamentos.' },
      { icone: 'Heart', titulo: 'Ninhadas', descricao: 'Acompanha gestações, partos e crias.' },
      { icone: 'BedDouble', titulo: 'Reservas de alojamento', descricao: 'Gestão de boxes e estadias.' },
      { icone: 'Syringe', titulo: 'Registos sanitários', descricao: 'Vacinas, desparasitações e tratamentos.' },
      { icone: 'FileText', titulo: 'Documentos por animal', descricao: 'Anexa exames, receitas e certificados.' },
    ],
    fluxo: [
      { titulo: 'Regista o animal', descricao: 'Cria a ficha com identificação básica.' },
      { titulo: 'Atualiza histórico', descricao: 'Vacinas, tratamentos e ocorrências.' },
      { titulo: 'Cria reservas', descricao: 'Aloja com datas de entrada e saída.' },
      { titulo: 'Consulta agenda', descricao: 'Vê o que está marcado para hoje.' },
    ],
    faq: [
      
      
    ],
  },
  {
    slug: 'dev',
    nome: 'FKT Dev',
    descricao: 'Projetos, tarefas técnicas e decisões técnicas',
    icone: 'Code',
    destaque: 'Em preparação',
    emPreparacao: true,
    tagline: 'Decisões técnicas documentadas, projetos sob controlo.',
    problemas: [
      'Decisões de arquitetura e implementação registadas em conversas ou documentos sem ligação duradoura ao projeto.',
      'Tarefas, documentação e decisões acompanhadas em locais diferentes.',
      'Dificuldade em recuperar as alternativas consideradas, os critérios da escolha e as consequências de uma decisão.',
    ],
    rotaPrincipal: '/dev',
    descricaoLonga: [
      'O FKT Dev reúne a informação de trabalho de desenvolvimento por projeto. Permite organizar objetivos e contexto, acompanhar tarefas técnicas e documentar decisões de arquitetura através de ADRs (Architecture Decision Records), relacionando cada decisão com o problema, as opções consideradas e as consequências.',
      'O foco está na memória técnica do projeto: perceber o que está a ser feito, por que razão foi tomada determinada decisão e que impacto se espera. Complementa ferramentas de código e gestão de trabalho; não pressupõe substituir plataformas como GitHub.',
    ],
    funcionalidades: [
      { icone: 'FolderGit2', titulo: 'Projetos', descricao: 'Organiza trabalho por projeto com contexto e estado.' },
      { icone: 'GitPullRequest', titulo: 'Tarefas técnicas', descricao: 'Regista bugs, tarefas e melhorias.' },
      { icone: 'BookOpen', titulo: 'ADRs', descricao: 'Architectural Decision Records com contexto e consequências.' },
      { icone: 'ListChecks', titulo: 'Planner', descricao: 'Próximas ações por projeto, sem fricção.' },
      { icone: 'FileText', titulo: 'Documentação anexa', descricao: 'Liga documentos relevantes a cada projeto.' },
      { icone: 'BarChart3', titulo: 'Visão analítica', descricao: 'Vê estado dos projetos e tendências.' },
    ],
    fluxo: [
      { titulo: 'Cria o projeto', descricao: 'Define nome, contexto e objetivos.' },
      { titulo: 'Regista decisões (ADRs)', descricao: 'Captura contexto, opções e consequências.' },
      { titulo: 'Acompanha tarefas técnicas', descricao: 'Bugs, melhorias e tarefas técnicas.' },
      { titulo: 'Mantém Planner ativo', descricao: 'Próxima ação sempre visível.' },
    ],
    faq: [
      
      
      { q: 'O FKT Dev substituirá o GitHub Issues?', a: 'Não. O âmbito previsto contempla o registo interno de issues e decisões técnicas. Não está prevista sincronização automática com o GitHub Issues.' },
    ],
  },
  {
    slug: 'inspect',
    nome: 'FKT Inspect',
    descricao: 'Organização e acompanhamento dos processos HACCP em restauração',
    icone: 'ClipboardCheck',
    destaque: '',
    emPreparacao: true,
    tagline: 'Relaciona o plano HACCP com os registos operacionais, a equipa, os equipamentos, os desvios e as ações corretivas de cada estabelecimento.',
    problemas: [
      'Registos HACCP diários distribuídos por papel, folhas de cálculo e aplicações diferentes.',
      'Dificuldade em acompanhar temperaturas, higienização, receção de mercadorias e validades num histórico coerente.',
      'Desvios e ações corretivas sem ligação clara ao registo, ao responsável e à verificação posterior.',
      'Preparação de auditorias exige reunir evidências e registos que estão dispersos.',
    ],
    descricaoLonga: [
      'O FKT Inspect estrutura a gestão diária da segurança alimentar em restaurantes e estabelecimentos de preparação de alimentos. Liga o plano HACCP à execução dos procedimentos: quem verifica, o que é verificado, em que local ou equipamento, quando é feito o registo e que evidência fica associada.',
      'A organização funcional abrange planos e versões HACCP, identificação de perigos e medidas de controlo, equipamentos, monitorização de temperaturas, higienização, receção de mercadorias, identificação de lotes, conservação e validades, óleos alimentares, desvios, ações corretivas, documentação e consulta do histórico. A rastreabilidade deve permitir relacionar entradas, lotes, operações e destinos, de acordo com os registos mantidos pelo operador.',
      'Cada estabelecimento mantém os seus próprios procedimentos, parâmetros, frequências e responsabilidades. O sistema não impõe limites ou periodicidades universais: estes devem ser definidos com base na avaliação de perigos, nos requisitos aplicáveis e no plano HACCP validado para a actividade.',
      'O FKT Inspect é uma ferramenta de organização, registo e acompanhamento. Não substitui a responsabilidade do operador alimentar nem o trabalho do profissional competente que concebe, implementa, verifica ou revê o sistema HACCP. A utilização da plataforma, por si só, não garante conformidade legal.',
    ],
    funcionalidades: [
      { icone: 'ClipboardList', titulo: 'Plano HACCP e procedimentos', descricao: 'Organização dos perigos, medidas de controlo, procedimentos e documentos aplicáveis a cada estabelecimento.' },
      { icone: 'Thermometer', titulo: 'Temperaturas e equipamentos', descricao: 'Registos associados a equipamentos, horários, responsáveis e limites definidos no plano do estabelecimento.' },
      { icone: 'SprayCan', titulo: 'Higienização', descricao: 'Plano de limpeza por zona, tarefa, frequência, produto e confirmação de execução.' },
      { icone: 'PackageCheck', titulo: 'Receção e rastreabilidade', descricao: 'Registo de fornecedores, produtos, lotes, validades e controlos efetuados na receção.' },
      { icone: 'CalendarClock', titulo: 'Validades e conservação', descricao: 'Acompanhamento de produtos abertos ou preparados, datas e identificação.' },
      { icone: 'ListChecks', titulo: 'Desvios e ações corretivas', descricao: 'Registo de ocorrências, responsáveis, prazos, medidas tomadas e verificação.' },
      { icone: 'ClipboardCheck', titulo: 'Auditorias e histórico', descricao: 'Consulta estruturada de registos, evidências, auditorias e relatórios.' },
    ],
    fluxo: [
      { titulo: 'Configura o estabelecimento', descricao: 'Regista equipamentos, zonas, procedimentos e parâmetros definidos no plano HACCP.' },
      { titulo: 'Executa os controlos do dia', descricao: 'A equipa consulta e regista temperaturas, higienização, receções e outros controlos aplicáveis.' },
      { titulo: 'Regista desvios', descricao: 'Quando existe um desvio, fica associado ao registo, ao responsável e à ação necessária.' },
      { titulo: 'Acompanha a correção', descricao: 'O responsável acompanha prazos, medidas tomadas e verificação posterior.' },
      { titulo: 'Consulta o histórico', descricao: 'A gerência e o profissional responsável consultam registos, documentos e evidências.' },
    ],
    faq: [
      
      { q: 'O FKT Inspect serve apenas para auditorias?', a: 'Não. A sua finalidade é apoiar a gestão diária dos procedimentos de segurança alimentar. A consulta de histórico e a preparação de auditorias são consequências de manter os registos organizados ao longo da operação.' },
      { q: 'Que áreas da segurança alimentar abrange?', a: 'O modelo funcional abrange plano HACCP, monitorização, higienização, receção, lotes e rastreabilidade, conservação, validades, óleos alimentares, desvios, ações corretivas, documentação e histórico.' },
      { q: 'Quem define os limites e a frequência dos controlos?', a: 'Os limites, frequências e controlos devem ser definidos para cada estabelecimento com base na avaliação de perigos, no plano HACCP e nas orientações técnicas aplicáveis. O sistema não deve impor um valor universal sem fundamento.' },
      { q: 'O FKT Inspect garante conformidade legal?', a: 'Não. Apoia o registo e o acompanhamento, mas não garante conformidade legal automática nem substitui a responsabilidade do operador alimentar ou o trabalho do profissional HACCP.' },
      { q: 'Destina-se apenas a restaurantes?', a: 'A primeira aplicação está orientada para restaurantes e estabelecimentos de preparação de alimentos. A expansão para outros sectores exige análise e validação próprias.' },
      { q: 'Pode organizar vários estabelecimentos?', a: 'A estrutura de dados separa organizações e estabelecimentos, permitindo manter os registos operacionais associados ao local a que dizem respeito. A configuração e as permissões devem respeitar essa separação.' },
    ],
  }

];

export function getModulo(slug: string) {
  return modulos.find((m) => m.slug === slug);
}
