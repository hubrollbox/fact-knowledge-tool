# FKT Vistoria — plano de produto e desenvolvimento

**Estado:** plano aprovado para orientar desenvolvimento; não representa funcionalidades entregues.
**Produto:** FKT Vistoria (identificador técnico legado: módulo/slug `perito`).
**Base:** FKT Core, FKT Cofre e fundação técnica já integrada na issue [#375](https://github.com/hubrollbox/fact-knowledge-tool/issues/375).

## 1. Definição do produto

O **FKT Vistoria** organiza vistorias técnicas imobiliárias, regista o estado observado, relaciona observações com evidências e preserva o histórico técnico do imóvel ao longo do tempo.

A proposta de valor tem três pilares:

1. **Vistoria:** registar de forma estruturada o estado do imóvel, por zonas e elementos.
2. **Evidência:** relacionar fotografias, documentos e medições com observações concretas, preservando autoria e histórico.
3. **Histórico:** permitir consultar a evolução técnica do mesmo imóvel através de vistorias, anomalias, intervenções e relatórios sucessivos.

Não é apenas uma checklist com fotografias, nem um serviço de peritagem prestado pelo FKT. É uma ferramenta para os profissionais que executam e documentam o trabalho.

## 2. Casos de utilização abrangidos

- Vistorias de entrada, saída e periódicas em arrendamento.
- Vistorias pré-compra e pré-venda.
- Inspecções técnicas a edifícios e fracções.
- Vistorias de obra e recepção de trabalhos, sem substituir o âmbito próprio do FKT Obras.
- Levantamento de patologias, anomalias e estado de conservação.
- Registo do estado de um imóvel após ocorrência ou intervenção.
- Acompanhamento de anomalias e recomendações ao longo do tempo.

Os tipos de vistoria devem ser configuráveis ou controlados por catálogo, sem criar um fluxo independente para cada caso de utilização.

## 3. Modelo funcional e limites de responsabilidade

### 3.1 Registo de uma vistoria

Cada vistoria deve permitir identificar:
- Imóvel e processo/encargo associado.
- Tipo, objectivo, âmbito e limitações.
- Data e técnico responsável.
- Zonas, divisões e elementos observados.
- Estado/avaliação do elemento, quando aplicável.
- Observações factuais, anomalias e respectivas classificações.
- Fotografias, documentos e medições ligados à observação.
- Hipóteses, análise, conclusões e recomendações, sempre distinguidas da observação factual.
- Revisão, emissão e versão do relatório.

A taxonomia e os campos concretos devem ser validados com técnicos do público-alvo; não presumir que uma única checklist serve todos os imóveis e tipos de vistoria.

### 3.2 Histórico técnico do imóvel

O imóvel é a referência longitudinal. Deve ser possível consultar, por ordem temporal:
- Vistorias e respectivos estados.
- Observações e anomalias registadas.
- Evidências e medições associadas.
- Relatórios emitidos e versões.
- Intervenções ou tarefas relacionadas, quando registadas no Core ou noutro módulo.
- Evolução do estado de uma anomalia, sem apagar a observação original.

Um imóvel pode estar associado a vários processos e vistorias ao longo do tempo. A associação não deve duplicar o registo do imóvel por cada nova vistoria. A separação entre propriedade física, processo/cliente e workspace deve manter-se explícita. Não permitir que a existência do mesmo endereço provoque fusão automática de imóveis.

### 3.3 Anomalias e intervenções

Uma anomalia deve manter a sua origem e evidência. O acompanhamento pode registar:
- Estado de acompanhamento (por exemplo: identificada, em análise, intervenção planeada, intervencionada, verificada ou encerrada).
- Responsável e prazo, se aplicável.
- Tarefa ou intervenção relacionada.
- Vistoria posterior que confirma o estado observado.

A alteração de estado não apaga nem reescreve a observação inicial. A relação entre anomalia e intervenção deve ser explícita; não inferir que uma tarefa concluída resolveu uma anomalia sem verificação.

## 4. Arquitectura FKT — responsabilidades sem duplicação

| Componente | Responsabilidade |
|---|---|
| FKT Core | Workspaces, identidade, membros, permissões, entidades, projectos, tarefas e Agenda. |
| FKT Cofre | Arquivo documental transversal de relatórios e evidências, conforme as permissões e integrações existentes. |
| FKT Vistoria | Imóveis, processos de vistoria, zonas/elementos, observações, anomalias, medições, análise e histórico técnico. |
| FKT Campo | Interface de execução no terreno e captura de evidências, reutilizando os serviços do módulo. |
| FKT Escritório | Preparação, coordenação, revisão, consulta e análise do trabalho. |

Não criar cópias de entidades, utilizadores, permissões, tarefas, Agenda ou arquivo documental que já pertençam ao Core/Cofre. Não usar tabelas de FKT Obras como substituto do modelo imobiliário.

O código e o slug `perito` são identificadores técnicos existentes. A designação de produto e comunicação é **FKT Vistoria**. Não fazer renomeações destrutivas de tabelas, rotas ou dados; qualquer alteração de identificador deve ser compatível e planeada separadamente.

## 5. Integridade, evidência e afirmações legais

- Registar autoria, instante de criação e histórico de alterações relevantes.
- Preservar o ficheiro original e associar metadados contextuais.
- Usar checksum para detectar alterações ao ficheiro relativamente ao checksum registado; não o apresentar como prova de autenticidade da captura.
- Timestamp e geolocalização podem ser metadados complementares. Geolocalização não é requisito universal nem prova, por si só, que a vistoria ocorreu naquele local.
- Distinguir captura original, carregamento, edição, anotação e inclusão em relatório.
- Relatórios emitidos devem preservar o snapshot e o histórico de versões; correcções posteriores devem seguir o mecanismo de adenda/versionamento existente.
- A confirmação de autoria/aceitação no produto não deve ser apresentada como assinatura electrónica qualificada.
- Não prometer validade probatória automática, autenticidade absoluta, certificação ou conformidade jurídica apenas pela utilização da plataforma.
- Acesso a imóveis, moradas, imagens e relatórios deve respeitar workspace, papel e autorização por recurso.

## 6. Plano faseado

### Fase 0 — Reconciliação da base existente
1. Usar a issue #375 como referência da fundação FKT Perito já implementada.
2. Confirmar no código e na BD local/remota, por leitura e evidência, o que existe para processos, imóveis, vistorias, zonas, observações, evidências, medições, análise, adendas e relatórios.
3. Não repetir nem reaplicar migrações já integradas.
4. Identificar apenas lacunas funcionais reais, distinguindo código integrado de fluxos autenticados efectivamente testados.
5. Confirmar o nome público FKT Vistoria e preservar o slug técnico `perito` enquanto necessário.

**Saída:** inventário curto de capacidades comprovadas e lacunas concretas; sem auditoria repetitiva.

### Fase 1 — Fluxo operacional mínimo
1. Criar/seleccionar processo e imóvel.
2. Criar vistoria com tipo, âmbito, data e responsável.
3. Registar zonas e elementos.
4. Registar observações/anomalias e avaliações.
5. Anexar evidências às observações, com metadados e autorização.
6. Registar medições quando aplicável.
7. Preparar, rever e emitir relatório versionado.
8. Validar o fluxo ponta-a-ponta por perfis e workspaces distintos em desktop e telemóvel.

**Critério de saída:** um profissional consegue executar e emitir uma vistoria realista sem recorrer a operações manuais na BD ou a funcionalidades simuladas.

### Fase 2 — Histórico técnico do imóvel
1. Criar uma vista de detalhe do imóvel com identificação e resumo.
2. Apresentar linha temporal de vistorias e relatórios emitidos.
3. Permitir navegar de cada evento para observações e evidências autorizadas.
4. Relacionar anomalias recorrentes entre vistorias sem fundir ou alterar os registos originais.
5. Associar tarefas/intervenções do Core ao imóvel ou à anomalia, usando relações explícitas e permissões existentes.
6. Disponibilizar pesquisa e filtros úteis por imóvel, data, tipo de vistoria e estado.

**Critério de saída:** o utilizador consegue reconstruir o percurso técnico do imóvel e distinguir claramente observações originais, intervenções registadas e verificações posteriores.

### Fase 3 — Comparação e acompanhamento
1. Comparar duas vistorias do mesmo imóvel quando exista correspondência suficientemente fiável entre zonas e elementos.
2. Mostrar elementos novos, mantidos, alterados ou não reavaliados; não inferir causalidade ou responsabilidade.
3. Acompanhar anomalias e recomendações com responsável, prazo e tarefa relacionada, quando aplicável.
4. Introduzir modelos iniciais por tipo de vistoria e tipologia, com possibilidade de evolução controlada.
5. Validar a utilidade com profissionais e corrigir apenas problemas observados.

**Critério de saída:** comparação e acompanhamento ajudam o técnico sem substituir o seu juízo nem transformar ausência de registo em prova de alteração.

### Fase posterior — não bloquear a primeira disponibilização
- Modo offline e sincronização robusta no FKT Campo.
- Marcação de anomalias em plantas.
- Portal externo de cliente/proprietário.
- Integrações com PMS e plataformas imobiliárias.
- IA assistiva para triagem de imagens, sempre sujeita a validação humana.
- Agendamento inteligente, optimização de deslocações ou despacho automático.

Estas capacidades exigem validação de procura, segurança, custos e requisitos próprios. Não são pré-requisitos para a Fase 1.

## 7. Critérios transversais de aceitação

- Isolamento multi-workspace em dados, Storage, relatórios, pesquisa, cache e links.
- Autorização no servidor em todas as operações e acesso a ficheiros.
- Perfis e permissões reutilizam o modelo real do Core; não criar papéis paralelos sem necessidade demonstrada.
- Registos originais e relatórios emitidos não são silenciosamente sobrescritos.
- Erros de upload, registo de metadados e limpeza são recuperáveis e comunicados claramente.
- O utilizador consegue identificar o estado real da vistoria e do relatório.
- Testes automatizados relevantes passam; os fluxos críticos são também exercitados com sessões autenticadas.
- Nenhum dado de demonstração se mistura com dados reais.
- Documentação e comunicação distinguem funcionalidades disponíveis, em preparação e planeadas.

## 8. Fora do âmbito e decisões adiadas

Não incluir na primeira disponibilização:
- Diagnóstico automático por IA apresentado como conclusão.
- Estimativa automática de custos de reparação.
- Avaliação certificada do valor de mercado.
- Assinatura electrónica qualificada nativa sem decisão e integração próprias.
- Geolocalização obrigatória em todas as evidências.
- Offline completo, PMS, portal externo e despacho inteligente.

Antes de fechar modelos e relatórios, validar com pelo menos um profissional do público-alvo:
- Tipos de vistoria mais frequentes.
- Campos mínimos do imóvel e da vistoria.
- Vocabulário de zonas, elementos e anomalias.
- Estrutura e utilidade do relatório.
- Requisitos de conservação, assinatura e partilha.
- Necessidade real de comparação e acompanhamento.

## 9. Relação com o backlog

- **#375** continua a ser a issue de fundação e substituição do antigo FKT Dev pelo módulo técnico imobiliário. Não duplicar os seus itens concluídos nem reabrir migrações integradas.
- A issue de acompanhamento do presente plano deve tratar a evolução para FKT Vistoria, com foco no fluxo operacional, histórico técnico longitudinal e integração Core/Cofre.
- Problemas descobertos durante a implementação que não bloqueiem os critérios acordados devem ser registados para versão seguinte, sem abrir ciclos de auditoria desnecessários.
