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
];

export function obterModeloAnaliseJuridica(id: string) {
  return modelosAnaliseJuridica.find(modelo => modelo.id === id) ?? null;
}
