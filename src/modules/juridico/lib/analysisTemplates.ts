export type AnaliseTemplate = {
  id: string;
  nome: string;
  descricao: string;
  raciocinio: string;
  argumentosFavoraveis: string;
  argumentosContrarios: string;
  pressupostos: string;
  lacunas: string;
};

/**
 * Estruturas de trabalho reutilizáveis. São perguntas-guia, não regras jurídicas
 * nem conclusões: a análise concreta depende dos factos e fontes do dossier.
 */
export const modelosAnaliseJuridica: AnaliseTemplate[] = [
  {
    id: 'firac-geral',
    nome: 'Análise FIRAC geral',
    descricao: 'Estrutura transversal para organizar uma questão jurídica.',
    raciocinio: 'QUESTÃO\nQual é a questão jurídica concreta?\n\nREGRA E FONTES\nQue normas, decisões ou fontes identificadas podem ser relevantes? Indicar jurisdição, versão e vigência.\n\nAPLICAÇÃO\nComo se relacionam as fontes com os factos identificados? Distinguir factos confirmados, contestados, por confirmar e inferências.\n\nRESULTADO PROVISÓRIO\nQue resposta é sustentada e que limites tem?',
    argumentosFavoraveis: 'Que factos e fontes sustentam a posição?\nQue interpretação alternativa favorece esta posição?',
    argumentosContrarios: 'Que factos, fontes ou interpretações enfraquecem a posição?\nQue objecções previsíveis devem ser respondidas?',
    pressupostos: 'Que pressupostos estão a ser considerados?\nQuais estão comprovados e quais carecem de confirmação?',
    lacunas: 'Que factos, documentos ou fontes faltam?\nQue diligência poderá esclarecer cada lacuna?',
  },
  {
    id: 'contratual',
    nome: 'Incumprimento contratual',
    descricao: 'Organiza a análise de obrigações, cumprimento e consequências alegadas.',
    raciocinio: 'CONTRATO E OBRIGAÇÃO\nQual é a relação contratual e qual a obrigação concreta em análise? Identificar a cláusula e a versão do documento.\n\nCUMPRIMENTO E INCUMPRIMENTO\nO que estava previsto, o que foi realizado e o que é alegado como incumprimento?\n\nIMPUTAÇÃO E CONSEQUÊNCIAS\nQue elementos existem sobre imputação, justificação, dano e nexo causal? Não presumir estes elementos.\n\nRESULTADO PROVISÓRIO\nQue aspectos estão sustentados e quais dependem de prova ou interpretação?',
    argumentosFavoraveis: 'Que cláusulas, comunicações, entregas ou outros elementos sustentam a posição?',
    argumentosContrarios: 'Que elementos podem demonstrar cumprimento, alteração, justificação, inexigibilidade ou outra explicação?',
    pressupostos: 'Que pressupostos sobre validade, conteúdo, exigibilidade ou execução do contrato estão por confirmar?',
    lacunas: 'Faltam contrato integral, aditamentos, prova de entrega, comunicações, quantificação ou outros elementos?',
  },
  {
    id: 'responsabilidade-civil',
    nome: 'Responsabilidade civil',
    descricao: 'Estrutura a recolha de elementos sobre conduta, dano e causalidade.',
    raciocinio: 'FACTO OU CONDUTA\nQual é a conduta ou omissão em análise e quem é identificado como interveniente?\n\nCRITÉRIO JURÍDICO\nQue fundamento jurídico é invocado e que fonte o sustenta? Confirmar jurisdição e vigência.\n\nDANO E CAUSALIDADE\nQue danos são alegados, como são documentados e que elementos ligam a conduta ao dano?\n\nRESULTADO PROVISÓRIO\nQue elementos estão demonstrados, controvertidos ou em falta?',
    argumentosFavoraveis: 'Que elementos sustentam a conduta, o dano e a ligação causal alegada?',
    argumentosContrarios: 'Que elementos contestam a conduta, o dano, a causalidade ou a imputação?',
    pressupostos: 'Que pressupostos factuais ou jurídicos estão a ser assumidos e carecem de validação?',
    lacunas: 'Que prova da conduta, dano, causalidade, quantificação ou circunstâncias adicionais falta obter?',
  },
  {
    id: 'penal',
    nome: 'Análise penal',
    descricao: 'Organiza factos, elementos da infracção, prova e explicações alternativas.',
    raciocinio: 'FACTOS E INTERVENIENTES\nQue condutas são descritas, em que sequência e por que intervenientes? Separar factos documentados, declarações e inferências.\n\nENQUADRAMENTO\nQue norma e versão temporal são invocadas? Identificar jurisdição, vigência e elementos que têm de ser demonstrados, sem antecipar a qualificação.\n\nPROVA E EXPLICAÇÕES ALTERNATIVAS\nQue prova sustenta ou contraria cada elemento? Que explicações alternativas permanecem possíveis?\n\nRESULTADO PROVISÓRIO\nQue elementos estão sustentados, controvertidos ou por confirmar?',
    argumentosFavoraveis: 'Que prova sustenta cada elemento relevante e a ligação ao interveniente identificado?',
    argumentosContrarios: 'Que prova, contradição ou explicação alternativa enfraquece a hipótese em análise?',
    pressupostos: 'Que pressupostos sobre autoria, intenção, contexto ou sequência dos factos carecem de prova?',
    lacunas: 'Que diligências, documentos, perícias ou testemunhos poderão esclarecer as lacunas identificadas?',
  },
  {
    id: 'laboral',
    nome: 'Análise laboral',
    descricao: 'Estrutura relações de trabalho, obrigações, ocorrências e consequências alegadas.',
    raciocinio: 'RELAÇÃO E CONTEXTO\nQuem são as partes e qual a relação laboral alegada? Identificar contrato, instrumentos aplicáveis e versões.\n\nDIREITOS E OBRIGAÇÕES\nQue deveres, condições ou procedimentos estão em causa e que fontes os sustentam?\n\nOCORRÊNCIAS E PROVA\nO que aconteceu, quando foi comunicado e que registos confirmam ou contestam cada alegação?\n\nRESULTADO PROVISÓRIO\nQue aspectos estão documentados e quais exigem validação?',
    argumentosFavoraveis: 'Que cláusulas, comunicações, registos de horário, pagamentos ou outros elementos sustentam a posição?',
    argumentosContrarios: 'Que documentos, práticas, comunicações ou factos podem contrariar a interpretação apresentada?',
    pressupostos: 'Que pressupostos sobre vínculo, categoria, antiguidade, horário ou instrumentos aplicáveis carecem de confirmação?',
    lacunas: 'Faltam contrato, aditamentos, recibos, registos de horário, comunicações ou prova de procedimentos?',
  },
  {
    id: 'administrativo',
    nome: 'Análise administrativa',
    descricao: 'Organiza a análise de actos, competência, procedimento e fundamentação.',
    raciocinio: 'ACTO E ENTIDADE\nQue acto ou omissão é analisado, quem o praticou e qual a competência invocada?\n\nPROCEDIMENTO E FUNDAMENTAÇÃO\nQue etapas, audições, notificações e fundamentos constam do processo? Identificar as fontes e versões aplicáveis.\n\nEFEITOS E REACÇÃO\nQue efeitos são alegados, que elementos os demonstram e que meios de reacção são referidos nas fontes? Não calcular prazos sem validação específica.\n\nRESULTADO PROVISÓRIO\nQue aspectos estão documentados, controvertidos ou por confirmar?',
    argumentosFavoraveis: 'Que elementos sustentam a competência, regularidade do procedimento e fundamentação do acto?',
    argumentosContrarios: 'Que elementos podem apontar para incompetência, vício procedimental, falta de fundamentação ou outra interpretação?',
    pressupostos: 'Que pressupostos sobre competência, delegação, notificação, audiência ou regime aplicável carecem de confirmação?',
    lacunas: 'Faltam o acto integral, prova de notificação, processo administrativo, delegação de competências ou fontes vigentes?',
  },
];

export function obterModeloAnaliseJuridica(id: string) {
  return modelosAnaliseJuridica.find(modelo => modelo.id === id) ?? null;
}
