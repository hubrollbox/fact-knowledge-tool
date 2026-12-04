import { Modulo } from '@/types/modulos';

export const modulos: Modulo[] = [
  {
    slug: 'obras',
    nome: 'FKT Works',
    descricao: 'Fiscalização de obra, diário de obra, ocorrências e ações',
    icone: 'HardHat',
    availability: 'invite',
    activationStatus: 'enabled',
    tagline: 'Do terreno ao escritório: visitas, diário, ocorrências, evidências, análise e acções de fiscalização reunidos no contexto de cada obra.',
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
      
    ],
  },
  {
    slug: 'juridico',
    nome: 'FKT Lex',
    descricao: 'Processos, documentos e prazos',
    icone: 'Scale',
    availability: 'info',
    activationStatus: 'disabled',
    tagline: 'Âmbito previsto: organização de dossiers jurídicos, relacionando factos, documentos, fontes, prazos e análise estruturada pelo método FIRAC.',
    problemas: [
      'Factos, documentos, fontes e prazos distribuídos por emails, pastas e apontamentos sem uma relação comum.',
      'Dificuldade em reconstruir o percurso entre os factos do processo, a questão jurídica, as fontes consultadas e a conclusão.',
      'Alterações, diligências e decisões sem um histórico de consulta simples e coerente.',
    ],
    rotaPrincipal: '/juridico',
    descricaoLonga: [
      'O âmbito previsto para o FKT Lex é organizar o trabalho jurídico em dossiers estruturados. A proposta relaciona intervenientes, factos, questões jurídicas, documentos, fontes, prazos e conclusões, mantendo o contexto necessário para compreender como a análise foi construída. Estas áreas não estão actualmente disponíveis para utilização.',
      'Está prevista a possibilidade de estruturar a análise segundo o método FIRAC — Factos, Issue (questão), Rule (regra), Application (aplicação) e Conclusion (conclusão). Esta estrutura separa o que aconteceu, a questão a resolver, as normas e fontes relevantes, a aplicação ao caso e a conclusão fundamentada. Não constitui aconselhamento jurídico nem valida automaticamente prazos ou conclusões.',
    ],
    funcionalidades: [
      { icone: 'FolderKanban', titulo: 'Processos estruturados', descricao: 'Cada processo num dossier com factos, partes e documentos.' },
      { icone: 'Clock', titulo: 'Controlo de prazos', descricao: 'Âmbito previsto: registo e consulta de prazos definidos pelo utilizador. Não está anunciada qualquer validação ou cálculo automático de prazos legais.' },
      { icone: 'FileText', titulo: 'Documentos centralizados', descricao: 'Âmbito previsto: associação de documentos ao dossier. Limites de armazenamento e formatos ainda não publicados.' },
      { icone: 'GitBranch', titulo: 'FIRAC integrado', descricao: 'Âmbito previsto: estruturação da análise por questão jurídica, factos, fontes, aplicação e conclusão, sempre sob responsabilidade do profissional.' },
      { icone: 'Users', titulo: 'Clientes e partes', descricao: 'Liga processos a clientes ou mantém-nos isolados.' },
      { icone: 'Printer', titulo: 'Relatórios imprimíveis', descricao: 'Âmbito previsto: preparação de uma versão imprimível do dossier. A exportação não está disponível para contratação ou utilização pública.' },
    ],
    fluxo: [
      { titulo: 'Cria o dossier', descricao: 'Define título, assunto e cliente (opcional).' },
      { titulo: 'Adiciona factos e documentos', descricao: 'Carrega ficheiros e regista factos relevantes.' },
      { titulo: 'Estrutura o FIRAC', descricao: 'Define a questão jurídica, as regras aplicáveis e a aplicação aos factos.' },
      { titulo: 'Prevê-se o acompanhamento de prazos', descricao: 'O âmbito conceptual inclui a organização de datas e próximas acções definidas pelo utilizador. Não é anunciado um motor de cálculo de prazos legais.' },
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
    availability: 'info',
    activationStatus: 'disabled',
    tagline: 'Uma visão organizada de cada animal: identificação, histórico sanitário, documentos, ninhadas, agenda e alojamento.',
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
    slug: 'perito',
    nome: 'FKT Perito',
    descricao: 'Vistorias e inspeções técnicas imobiliárias',
    icone: 'ClipboardSearch',
    availability: 'info',
    activationStatus: 'disabled',
    tagline: 'Da vistoria ao relatório: observações por zona, fotografias, medições e análise técnica ligadas ao imóvel e ao processo.',
    problemas: [
      'Fotografias, medições e notas de vistoria dispersas por telemóveis, documentos e folhas de cálculo.',
      'Anomalias descritas sem ligação consistente à divisão, ao elemento construtivo e à evidência recolhida.',
      'Dificuldade em distinguir observações, hipóteses de causa, análise técnica e conclusões no relatório.',
    ],
    rotaPrincipal: '/perito',
    descricaoLonga: [
      'O FKT Perito organiza processos de vistoria e inspecção técnica imobiliária. A sua estrutura contempla a identificação do imóvel e dos intervenientes, o registo por zonas e elementos construtivos, a documentação de anomalias, fotografias, medições e observações, bem como a preparação e revisão de relatórios técnicos.',
      'A prioridade é manter uma ligação rastreável entre o que foi observado, a evidência recolhida, a análise realizada e as conclusões e recomendações apresentadas. A plataforma não substitui a competência, a independência nem a responsabilidade do profissional que realiza e assina o trabalho.',
    ],
    funcionalidades: [
      { icone: 'Building2', titulo: 'Imóveis e processos', descricao: 'Identificação do imóvel, cliente, intervenientes e âmbito da vistoria.' },
      { icone: 'MapPin', titulo: 'Zonas e elementos', descricao: 'Organização do registo por divisões, zonas e elementos construtivos.' },
      { icone: 'AlertTriangle', titulo: 'Anomalias observadas', descricao: 'Registo estruturado de fissuras, humidades, infiltrações e outros defeitos observados.' },
      { icone: 'Camera', titulo: 'Evidência e medições', descricao: 'Associação de fotografias, documentos, medições e notas às observações.' },
      { icone: 'GitBranch', titulo: 'Análise e conclusões', descricao: 'Separação entre observação, hipótese de causa, análise e conclusão técnica.' },
      { icone: 'FileText', titulo: 'Relatórios técnicos', descricao: 'Preparação, revisão e histórico de versões de relatórios.' },
    ],
    fluxo: [
      { titulo: 'Abre o processo', descricao: 'Regista o pedido, o cliente, os intervenientes e o imóvel.' },
      { titulo: 'Estrutura a vistoria', descricao: 'Identifica as zonas, divisões e elementos a observar.' },
      { titulo: 'Regista observações', descricao: 'Documenta anomalias, fotografias, medições e documentos.' },
      { titulo: 'Desenvolve a análise', descricao: 'Relaciona evidência, hipóteses, análise e conclusões técnicas.' },
      { titulo: 'Prepara o relatório', descricao: 'Revê o conteúdo e mantém o histórico das versões emitidas.' },
    ],
    faq: [
      { q: 'O que é o FKT Perito?', a: 'Organiza processos de vistoria e inspecção técnica imobiliária, relacionando o imóvel, as zonas observadas, as evidências, as medições, a análise e os relatórios.' },
      { q: 'A quem se destina?', a: 'Destina-se a profissionais independentes e pequenas empresas que realizam vistorias e inspecções técnicas imobiliárias.' },
      { q: 'Que informação pretende organizar?', a: 'O âmbito inclui processos, imóveis, intervenientes, vistorias por zonas, observações, fotografias, documentos, medições, análise, conclusões, recomendações e versões de relatórios. A presença destas áreas no código não significa que estejam disponíveis em produção.' },
      { q: 'Como são tratadas rectificações e adendas?', a: 'As rectificações e adendas devem preservar o registo original e identificar o autor, a data e o motivo da alteração. A aplicação destas regras depende da configuração e dos controlos efectivamente disponíveis no módulo.' },
      { q: 'O FKT Perito faz avaliações do valor de mercado?', a: 'Não faz parte do âmbito inicial. A vistoria técnica ao estado de um imóvel não deve ser confundida com uma avaliação formal do seu valor de mercado.' },
      { q: 'Substitui o técnico ou certifica relatórios?', a: 'Não. A plataforma organiza informação e evidência. A análise, as conclusões, a assinatura e a responsabilidade profissional pertencem ao técnico responsável.' },
      { q: 'Já está disponível?', a: 'O acesso ainda não está aberto. A página descreve o âmbito funcional do módulo, não uma declaração de disponibilidade operacional.' },
    ],
  },
  {
    slug: 'inspect',
    nome: 'FKT Inspect',
    descricao: 'Organização e acompanhamento dos processos HACCP em restauração',
    icone: 'ClipboardCheck',
    availability: 'info',
    activationStatus: 'disabled',
    tagline: 'Segurança alimentar organizada no dia-a-dia: plano HACCP, temperaturas, higienização, recepção, rastreabilidade, desvios e acções correctivas por estabelecimento.',
    problemas: [
      'Registos HACCP diários distribuídos por papel, folhas de cálculo e aplicações diferentes.',
      'Dificuldade em acompanhar temperaturas, higienização, receção de mercadorias e validades num histórico coerente.',
      'Desvios e ações corretivas sem ligação clara ao registo, ao responsável e à verificação posterior.',
      'Preparação de auditorias exige reunir evidências e registos que estão dispersos.',
    ],
    descricaoLonga: [
      'O FKT Inspect organiza a gestão diária da segurança alimentar em restaurantes e estabelecimentos de preparação de alimentos, ligando o plano HACCP à execução dos procedimentos, aos responsáveis, aos equipamentos, aos registos e à evidência associada.',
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
  },
  {
    slug: 'compliance',
    nome: 'FKT Compliance',
    descricao: 'Organização de obrigações, controlos e evidências RGPD',
    icone: 'ShieldCheck',
    availability: 'info',
    activationStatus: 'disabled',
    tagline: 'Âmbito previsto: organização de informação RGPD, relacionando obrigações, controlos, evidências e avaliações humanas.',
    problemas: [
      'Inventários de tratamentos, políticas, contratos e evidências dispersos por documentos, folhas de cálculo e correio electrónico.',
      'Dificuldade em relacionar uma obrigação aplicável com o controlo adoptado, a evidência disponível e a avaliação realizada.',
      'Lacunas identificadas sem um seguimento estruturado de responsáveis, prazos, decisões e verificações.',
    ],
    descricaoLonga: [
      'O âmbito conceptual do FKT Compliance foi definido para apoiar micro e pequenas empresas portuguesas na organização de informação relacionada com privacidade e protecção de dados. A preparação documental considera inicialmente o RGPD e a Lei n.º 58/2019, incluindo como áreas previstas o inventário das actividades de tratamento, requisitos, controlos, evidências, avaliações e acções. O módulo não está implementado para utilização operacional.',
      'A proposta funcional é relacionar a fonte normativa considerada, o requisito operacional, a prática adoptada, a evidência disponível, a avaliação humana e o seguimento das lacunas. Esta descrição representa o âmbito previsto e não uma funcionalidade actualmente disponível ou uma declaração de conformidade.',
      'O módulo não substitui aconselhamento jurídico, consultoria especializada ou as funções do Encarregado de Protecção de Dados. A aplicabilidade e as avaliações são decisões humanas fundamentadas. O âmbito inicial não inclui monitorização legislativa automática, certificação ou parecer jurídico automático.',
    ],
    funcionalidades: [
      { icone: 'ClipboardList', titulo: 'Inventário de tratamentos', descricao: 'Âmbito previsto: organização dos elementos relevantes para o registo de actividades de tratamento previsto no artigo 30.º do RGPD.' },
      { icone: 'BookOpen', titulo: 'Fontes e requisitos', descricao: 'Âmbito previsto: associação de fontes oficiais, disposições e versões normativas identificadas; não existe monitorização legislativa automática anunciada.' },
      { icone: 'ListChecks', titulo: 'Controlos e práticas', descricao: 'Âmbito previsto: relacionar requisitos com controlos documentados, distinguindo a fonte normativa da prática adoptada.' },
      { icone: 'FileText', titulo: 'Evidências e proveniência', descricao: 'Âmbito previsto: associação de documentos e registos a controlos, com proveniência identificada.' },
      { icone: 'Scale', titulo: 'Avaliação humana', descricao: 'Âmbito previsto: registo de avaliações humanas, com fundamento, responsável e data.' },
      { icone: 'ClipboardCheck', titulo: 'Lacunas e acções', descricao: 'Âmbito previsto: organização de lacunas, medidas, responsáveis, prazos e verificações posteriores.' },
      { icone: 'Clock', titulo: 'Histórico e dossiê', descricao: 'Âmbito previsto: histórico de decisões e preparação de dossiês documentais com âmbito e limitações identificados.' },
    ],
    fluxo: [
      { titulo: 'Define a organização e o âmbito', descricao: 'Identifica o contexto e o papel da organização no tratamento de dados.' },
      { titulo: 'Prevê-se o inventário dos tratamentos', descricao: 'O âmbito conceptual considera finalidades, categorias de dados, titulares, destinatários, conservação e medidas.' },
      { titulo: 'Relaciona fontes e requisitos', descricao: 'Identifica a fonte normativa e os requisitos a avaliar, sem presumir aplicabilidade.' },
      { titulo: 'Associa controlos e evidências', descricao: 'Regista práticas adoptadas e os elementos que as documentam.' },
      { titulo: 'Avalia e acompanha', descricao: 'Uma pessoa autorizada fundamenta a avaliação e acompanha as lacunas e acções.' },
      { titulo: 'Consulta e exporta', descricao: 'Prepara um dossiê com data, fontes, âmbito, estado e limitações.' },
    ],
    faq: [
      { q: 'Que legislação integra o âmbito inicial?', a: 'O âmbito inicial está limitado ao RGPD (Regulamento (UE) 2016/679) e à Lei n.º 58/2019. A inclusão de outros regimes não faz parte deste âmbito inicial.' },
      { q: 'O FKT Compliance garante conformidade com o RGPD?', a: 'Não. O módulo pretende organizar requisitos, controlos, evidências, avaliações humanas e acções. Não certifica, não emite selos e não garante que uma organização cumpre a lei.' },
      { q: 'O preenchimento do registo de actividades prova conformidade?', a: 'Não. O registo de actividades é um instrumento documental relevante, mas o seu preenchimento, isoladamente, não demonstra conformidade com todas as obrigações aplicáveis.' },
      { q: 'O sistema decide automaticamente o que se aplica à empresa?', a: 'Não. A aplicabilidade, as excepções e as avaliações devem ser decididas por pessoa autorizada, com fundamento e registo. A ausência de evidência não deve ser interpretada como conformidade.' },
      { q: 'Substitui um advogado ou um Encarregado de Protecção de Dados?', a: 'Não. É uma ferramenta de organização e acompanhamento. Não substitui aconselhamento jurídico, consultoria especializada ou as funções legalmente atribuídas ao Encarregado de Protecção de Dados.' },
      { q: 'Já está disponível?', a: 'O acesso ainda não está aberto. A página descreve o âmbito funcional do módulo, não uma declaração de disponibilidade operacional.' },
    ],
  },
];

export function getModulo(slug: string) {
  return modulos.find((m) => m.slug === slug);
}
