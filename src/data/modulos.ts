import { Modulo } from '@/types/modulos';

export const modulos: Modulo[] = [
  {
    slug: 'obras',
    nome: 'FKT Works',
    descricao: 'Fiscalização de obra, diário de obra, ocorrências e ações',
    icone: 'HardHat',
    destaque: 'Piloto prioritário · acesso sujeito a confirmação',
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
      
      { q: 'O FKT Works já permite criar e importar orçamentos?', a: 'A área de orçamentação está em evolução. Já existe implementação no repositório para criação de orçamentos e variações, versões, medições, execução reportada e controlo de desvios, mas a validação operacional e a publicação das migrações mais recentes continuam pendentes. A importação PDF usa extracção heurística, sem OCR universal, e exige revisão humana. Não considerar o fluxo completo validado ou disponível em produção.' },
    ],
  },
  {
    slug: 'juridico',
    nome: 'FKT Lex',
    descricao: 'Processos, documentos e prazos',
    icone: 'Scale',
    emPreparacao: true,
    tagline: 'Transforma processos jurídicos dispersos em dossiers estruturados, relacionando factos, documentos, fontes, prazos e análise FIRAC.',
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
    emPreparacao: true,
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
    emPreparacao: true,
    tagline: 'Da vistoria ao relatório: observações por zona, fotografias, medições e análise técnica ligadas ao imóvel e ao processo.',
    problemas: [
      'Fotografias, medições e notas de vistoria dispersas por telemóveis, documentos e folhas de cálculo.',
      'Anomalias descritas sem ligação consistente à divisão, ao elemento construtivo e à evidência recolhida.',
      'Dificuldade em distinguir observações, hipóteses de causa, análise técnica e conclusões no relatório.',
    ],
    rotaPrincipal: '/perito',
    descricaoLonga: [
      'O FKT Perito está a ser preparado para organizar processos de vistoria e inspecção técnica imobiliária. O âmbito inicial contempla a identificação do imóvel e dos intervenientes, o registo por zonas e elementos construtivos, a documentação de anomalias, fotografias, medições e observações, bem como a preparação e revisão de relatórios técnicos.',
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
      { q: 'O que é o FKT Perito?', a: 'É o módulo em preparação para organizar processos de vistoria e inspecção técnica imobiliária, relacionando o imóvel, as zonas observadas, as evidências, as medições, a análise e os relatórios.' },
      { q: 'A quem se destina?', a: 'O primeiro público a validar são profissionais independentes e pequenas empresas que realizam vistorias e inspecções técnicas imobiliárias.' },
      { q: 'Que informação pretende organizar?', a: 'O âmbito inclui processos, imóveis, intervenientes, vistorias por zonas, observações, fotografias, documentos, medições, análise, conclusões, recomendações e versões de relatórios. A presença destas áreas no código não significa que estejam disponíveis em produção.' },
      { q: 'Como são tratadas rectificações e adendas?', a: 'O módulo permite registar rectificações e adendas a observações, medições e entradas de análise, sem alterar o registo original. A rectificação identifica o registo corrigido e exige motivo; a adenda acrescenta informação sem invalidar a anterior. Ambas ficam associadas ao autor e à data registada pelo servidor. A funcionalidade está implementada na BD, mas ainda carece de validação autenticada na aplicação publicada.' },
      { q: 'O FKT Perito faz avaliações do valor de mercado?', a: 'Não faz parte do âmbito inicial. A vistoria técnica ao estado de um imóvel não deve ser confundida com uma avaliação formal do seu valor de mercado.' },
      { q: 'Substitui o técnico ou certifica relatórios?', a: 'Não. A plataforma organiza informação e evidência. A análise, as conclusões, a assinatura e a responsabilidade profissional pertencem ao técnico responsável.' },
      { q: 'Já está disponível?', a: 'Não. O FKT Perito continua em preparação. Os fluxos existentes no repositório ainda não foram validados integralmente na aplicação publicada nem disponibilizados para utilização geral.' },
    ],
  },
  {
    slug: 'inspect',
    nome: 'FKT Inspect',
    descricao: 'Auditorias e verificações de segurança alimentar na restauração',
    icone: 'ClipboardCheck',
    destaque: 'Próximo MVP · em preparação',
    emPreparacao: true,
    tagline: 'Auditorias, critérios, evidências e acções correctivas: segurança alimentar e higiene na restauração com histórico rastreável.',
    problemas: [
      'Auditorias internas e verificações de segurança alimentar preparadas com informação dispersa por papel, folhas de cálculo e aplicações diferentes.',
      'Critérios, observações e evidências sem uma relação consistente com o resultado da avaliação.',
      'Não conformidades sem ligação clara à evidência, à decisão, ao responsável e ao prazo de correcção.',
      'Dificuldade em acompanhar a implementação e a eficácia das acções correctivas e preservar o histórico.',
    ],
    descricaoLonga: [
      'O FKT Inspect está em preparação como ferramenta de auditorias e verificações de segurança alimentar e higiene em restaurantes e estabelecimentos de preparação de alimentos.',
      'O âmbito funcional previsto inclui preparar e executar auditorias, organizar critérios de avaliação, registar resultados, observações e evidências, identificar não conformidades e acompanhar acções correctivas com responsáveis, prazos e verificação posterior.',
      'A primeira área de aplicação é a restauração. Os critérios, limites e frequências devem ter fonte, contexto e aplicabilidade identificados e ser validados por profissional competente; não se presume uma checklist legal universal.',
      'O FKT Inspect apoia o trabalho de auditoria e o acompanhamento das correcções. Não é uma autoridade inspectiva, entidade certificadora, garantia de conformidade legal ou substituto das responsabilidades do operador alimentar e dos profissionais competentes.',
    ],
    funcionalidades: [
      { icone: 'ClipboardList', titulo: 'Auditorias estruturadas', descricao: 'Preparação e execução de auditorias com âmbito, estabelecimento e responsável identificados.' },
      { icone: 'ListChecks', titulo: 'Critérios e resultados', descricao: 'Avaliação por critério, com estados justificados e distinção entre observação e conclusão.' },
      { icone: 'Camera', titulo: 'Evidências', descricao: 'Associação de fotografias, documentos, observações e medições aos critérios avaliados.' },
      { icone: 'AlertTriangle', titulo: 'Não conformidades', descricao: 'Registo de situações identificadas e ligação às evidências e decisões correspondentes.' },
      { icone: 'ClipboardCheck', titulo: 'Acções correctivas', descricao: 'Atribuição de responsáveis e prazos, submissão de medidas e verificação posterior.' },
      { icone: 'Clock', titulo: 'Relatórios e histórico', descricao: 'Preservação do percurso da auditoria, das evidências e das decisões.' },
    ],
    fluxo: [
      { titulo: 'Prepara a auditoria', descricao: 'Define o cliente, o estabelecimento, o âmbito e o responsável pela avaliação.' },
      { titulo: 'Executa a verificação', descricao: 'Percorre critérios e regista resultados, observações, fotografias, documentos e medições.' },
      { titulo: 'Avalia os resultados', descricao: 'Justifica os estados relevantes e identifica não conformidades sem converter automaticamente observações em conclusões legais.' },
      { titulo: 'Acompanha as acções', descricao: 'Associa responsáveis e prazos às correcções e regista a evidência apresentada.' },
      { titulo: 'Verifica e encerra', descricao: 'Confirma a implementação e eficácia, preservando o relatório e o histórico da auditoria.' }
    ],
    faq: [
      
      { q: 'O FKT Inspect serve apenas para auditorias?', a: 'O MVP inicial está orientado para auditorias e verificações de segurança alimentar e higiene. A gestão operacional diária integral do HACCP não faz parte do âmbito inicial aprovado.' },
      { q: 'Que áreas da segurança alimentar abrange?', a: 'A primeira área de aplicação é a restauração. O âmbito de auditoria inclui higiene e manipulação, limpeza e desinfecção, temperaturas e conservação, armazenamento, procedimentos baseados nos princípios HACCP e rastreabilidade.' },
      { q: 'Quem define os limites e a frequência dos controlos?', a: 'Os limites, frequências e controlos devem ser definidos para cada estabelecimento com base na avaliação de perigos, no plano HACCP e nas orientações técnicas aplicáveis. O sistema não deve impor um valor universal sem fundamento.' },
      { q: 'O FKT Inspect garante conformidade legal?', a: 'Não. Apoia o registo e o acompanhamento, mas não garante conformidade legal automática nem substitui a responsabilidade do operador alimentar ou o trabalho do profissional HACCP.' },
      { q: 'Destina-se apenas a restaurantes?', a: 'A primeira aplicação está orientada para restaurantes e estabelecimentos de preparação de alimentos. A expansão para outros sectores exige análise e validação próprias.' },
      { q: 'Pode gerir uma carteira de clientes e estabelecimentos?', a: 'A arquitectura prevê organizações, clientes e estabelecimentos com acessos delimitados. A gestão completa da carteira e os fluxos de auditoria ainda não estão disponíveis para utilização geral.' },
    ],
  },
  {
    slug: 'compliance',
    nome: 'FKT Compliance',
    descricao: 'Organização de obrigações, controlos e evidências RGPD',
    icone: 'ShieldCheck',
    emPreparacao: true,
    destaque: 'Em preparação · âmbito inicial RGPD',
    tagline: 'Liga obrigações de privacidade, requisitos, controlos, evidências e acções num percurso rastreável, com avaliação humana.',
    problemas: [
      'Inventários de tratamentos, políticas, contratos e evidências dispersos por documentos, folhas de cálculo e correio electrónico.',
      'Dificuldade em relacionar uma obrigação aplicável com o controlo adoptado, a evidência disponível e a avaliação realizada.',
      'Lacunas identificadas sem um seguimento estruturado de responsáveis, prazos, decisões e verificações.',
    ],
    descricaoLonga: [
      'O FKT Compliance está em preparação para apoiar micro e pequenas empresas portuguesas na organização da informação relacionada com privacidade e protecção de dados. O âmbito inicial definido é o RGPD e a Lei n.º 58/2019, começando pelo inventário das actividades de tratamento e pela organização dos requisitos, controlos, evidências, avaliações e acções.',
      'A proposta de valor é manter a ligação entre a fonte normativa considerada, o requisito operacional, a prática adoptada, a evidência disponível, a avaliação humana e o seguimento das lacunas. O objectivo é tornar o trabalho mais organizado e rastreável — não declarar automaticamente que uma organização cumpre a lei.',
      'O módulo não substitui aconselhamento jurídico, consultoria especializada ou as funções do Encarregado de Protecção de Dados. A aplicabilidade e as avaliações são decisões humanas fundamentadas. O âmbito inicial não inclui monitorização legislativa automática, certificação ou parecer jurídico automático.',
    ],
    funcionalidades: [
      { icone: 'ClipboardList', titulo: 'Inventário de tratamentos', descricao: 'Organização das actividades de tratamento e da informação necessária ao registo previsto no artigo 30.º do RGPD.' },
      { icone: 'BookOpen', titulo: 'Fontes e requisitos', descricao: 'Ligação a fontes oficiais, artigos e versões normativas identificadas.' },
      { icone: 'ListChecks', titulo: 'Controlos e práticas', descricao: 'Tradução de requisitos em controlos verificáveis, separados do texto legal.' },
      { icone: 'FileText', titulo: 'Evidências e proveniência', descricao: 'Documentos e registos associados ao controlo, com origem, autoria e data.' },
      { icone: 'Scale', titulo: 'Avaliação humana', descricao: 'Registo do estado, fundamento, responsável e data da avaliação.' },
      { icone: 'ClipboardCheck', titulo: 'Lacunas e acções', descricao: 'Acompanhamento de medidas, responsáveis, prazos e verificação posterior.' },
      { icone: 'Clock', titulo: 'Histórico e dossiê', descricao: 'Preservação das decisões e preparação de exportações com âmbito e limitações identificados.' },
    ],
    fluxo: [
      { titulo: 'Define a organização e o âmbito', descricao: 'Identifica o contexto e o papel da organização no tratamento de dados.' },
      { titulo: 'Inventaria os tratamentos', descricao: 'Organiza finalidades, categorias de dados, titulares, destinatários, conservação e medidas.' },
      { titulo: 'Relaciona fontes e requisitos', descricao: 'Identifica a fonte normativa e os requisitos a avaliar, sem presumir aplicabilidade.' },
      { titulo: 'Associa controlos e evidências', descricao: 'Regista práticas adoptadas e os elementos que as documentam.' },
      { titulo: 'Avalia e acompanha', descricao: 'Uma pessoa autorizada fundamenta a avaliação e acompanha as lacunas e acções.' },
      { titulo: 'Consulta e exporta', descricao: 'Prepara um dossiê com data, fontes, âmbito, estado e limitações.' },
    ],
    faq: [
      { q: 'Que legislação integra o âmbito inicial?', a: 'A preparação inicial está limitada ao RGPD (Regulamento (UE) 2016/679) e à Lei n.º 58/2019. A inclusão de outros regimes não faz parte deste âmbito inicial.' },
      { q: 'O FKT Compliance garante conformidade com o RGPD?', a: 'Não. O módulo pretende organizar requisitos, controlos, evidências, avaliações humanas e acções. Não certifica, não emite selos e não garante que uma organização cumpre a lei.' },
      { q: 'O preenchimento do registo de actividades prova conformidade?', a: 'Não. O registo de actividades é um instrumento documental relevante, mas o seu preenchimento, isoladamente, não demonstra conformidade com todas as obrigações aplicáveis.' },
      { q: 'O sistema decide automaticamente o que se aplica à empresa?', a: 'Não. A aplicabilidade, as excepções e as avaliações devem ser decididas por pessoa autorizada, com fundamento e registo. A ausência de evidência não deve ser interpretada como conformidade.' },
      { q: 'Substitui um advogado ou um Encarregado de Protecção de Dados?', a: 'Não. É uma ferramenta de organização e acompanhamento. Não substitui aconselhamento jurídico, consultoria especializada ou as funções legalmente atribuídas ao Encarregado de Protecção de Dados.' },
      { q: 'Já está disponível?', a: 'Não. O FKT Compliance está em preparação. A definição do produto está aprovada, mas o módulo ainda não foi implementado nem disponibilizado para utilização geral.' },
    ],
  },
];

export function getModulo(slug: string) {
  return modulos.find((m) => m.slug === slug);
}
