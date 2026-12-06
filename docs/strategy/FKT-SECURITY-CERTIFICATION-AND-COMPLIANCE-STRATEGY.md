# FKT — Estratégia de Segurança, Certificação e Conformidade

**Estado:** estratégia inicial para validação  
**Âmbito:** FKT Core e módulos Works, Inspect, Perito, Lex, Vet e Compliance

## 1. Objectivo

O FKT trabalha em duas direcções complementares:

1. **Segurança e conformidade do próprio FKT:** estruturar a organização, o desenvolvimento e a operação da plataforma com controlos proporcionais ao risco, preparando a eventual adopção e certificação de referenciais adequados.
2. **Apoio à conformidade dos clientes:** desenvolver módulos que ajudem cada organização a identificar requisitos, organizar procedimentos, conservar evidências, acompanhar controlos e registar acções.

A utilização do FKT não certifica o cliente, não garante conformidade legal e não substitui auditorias, autoridades, profissionais qualificados ou decisões da entidade responsável.

## 2. Princípios

- Não anunciar certificações, auditorias externas ou controlos que não estejam documentalmente comprovados.
- Distinguir obrigação legal, obrigação contratual, recomendação e diferenciador voluntário.
- Distinguir norma adoptada, preparação, auditoria em curso e certificação efectivamente obtida.
- Relacionar cada afirmação pública com evidência, âmbito, responsável e data de validação.
- Separar segurança transversal do Core dos controlos e riscos próprios de cada módulo.
- Não tratar testes locais ou CI como prova suficiente de segurança em produção.
- Aplicar minimização de dados, menor privilégio, segregação de funções e validação humana.

## 3. Referenciais para a organização FKT

| Referencial | Utilidade a avaliar | Estatuto inicial |
|---|---|---|
| RGPD e Lei n.º 58/2019 | Obrigações legais de protecção de dados, conforme os papéis e tratamentos concretos | Aplicabilidade legal a mapear; não é certificação |
| ISO/IEC 27001 | Sistema de gestão da segurança da informação | Referência prioritária a estudar |
| ISO/IEC 27701 | Sistema de gestão da informação de privacidade | Referência complementar a estudar |
| ISO 9001 | Gestão da qualidade e melhoria de processos | Avaliar utilidade e custo |
| ISO 37301 | Sistema de gestão de compliance | Avaliar para a organização e para o módulo Compliance |
| ISO 37001 | Sistema de gestão antissuborno | Só se o risco e o mercado justificarem |
| ISO/IEC 42001 | Sistema de gestão de IA | Avaliar se o âmbito de IA do FKT o justificar |

A selecção final depende da entidade que opera o serviço, dos processos incluídos no âmbito, dos fornecedores, dos clientes-alvo e do custo de implementação e auditoria. Não existe decisão de certificação assumida nesta fase.

## 4. Referenciais e obrigações a mapear por módulo

| Módulo | Domínio | Referências iniciais a avaliar | Limite |
|---|---|---|---|
| Core | Segurança e privacidade | RGPD; ISO/IEC 27001; ISO/IEC 27701 | Não declarar conformidade integral sem avaliação e evidência |
| Works | Obras, SST, qualidade e ambiente | Legislação aplicável; ISO 45001; ISO 9001; ISO 14001 | O módulo não certifica obras, empresas ou técnicos |
| Inspect | Segurança alimentar | Regulamento (CE) 852/2004; HACCP; Codex Alimentarius; ISO 22000 | O software não substitui o plano HACCP nem a responsabilidade do operador |
| Perito | Vistorias e relatórios técnicos | Normas técnicas e requisitos de qualificação aplicáveis ao tipo de perícia; ISO 9001 como referência de processo | Não presumir uma norma única ou certificação universal para todas as perícias |
| Lex | Informação e actividade jurídica | RGPD; deveres de segredo e confidencialidade aplicáveis; eIDAS quando existam assinaturas/serviços de confiança | Organização de informação não equivale a aconselhamento ou validação jurídica |
| Vet | Actividade veterinária e animal | Legislação aplicável à actividade, saúde e bem-estar animal, identificação e rastreabilidade | O software não substitui actos clínicos nem responsabilidade médico-veterinária |
| Compliance | Obrigações e controlos | RGPD e Lei n.º 58/2019; NIS2/DORA/AI Act quando o âmbito e a entidade estiverem abrangidos; ISO 37301; ISO 37001; ISO/IEC 42001 | Não apresentar regimes sectoriais como aplicáveis a todas as PME |

Esta matriz é exploratória. Cada requisito deve ser confirmado por fonte oficial actualizada, âmbito subjectivo e material, data de aplicação e análise jurídica. A lista não constitui parecer jurídico.

## 5. Matriz de implementação e evidência

Cada requisito interno deve ter, no mínimo:

- identificador e descrição;
- fonte legal, normativa ou contratual;
- edição/data e ligação à fonte;
- entidade, actividade, módulo e dados abrangidos;
- classificação: obrigatório, contratual, recomendado ou diferenciador;
- controlo esperado;
- implementação técnica ou processual;
- evidência verificável;
- responsável;
- estado: não iniciado, em desenvolvimento, implementado por validar, validado, não aplicável;
- data e âmbito da última validação;
- risco residual e acção pendente.

Não usar o estado "validado" sem evidência reproduzível e âmbito definido.

## 6. Segurança transversal — linhas de trabalho

1. Inventário de dados, activos, fornecedores e fluxos.
2. Modelo de ameaças e avaliação de risco.
3. Autenticação, recuperação de conta e gestão de sessões.
4. Autorização server-side e RLS, incluindo testes negativos entre workspaces.
5. Segurança do Storage, URLs temporárias, tipos e tamanhos de ficheiros.
6. Gestão de segredos, dependências e vulnerabilidades.
7. Registo de eventos, retenção e rastreabilidade.
8. Backups, testes de restauro, RPO/RTO e continuidade.
9. Gestão de incidentes e comunicação.
10. Revisão periódica de acessos, fornecedores e controlos.
11. Processo de desenvolvimento seguro, revisão de código e CI.
12. Informação clara aos clientes sobre limites e responsabilidades.

O estado de cada controlo deve ser verificado no código, configuração remota, contratos dos fornecedores e testes operacionais. Não presumir que está implementado apenas por constar nesta estratégia.

## 7. Estratégia faseada

### Fase 1 — Baseline verificável
Inventariar dados, fluxos, fornecedores, permissões, Storage, logs, backups e processos. Fechar falhas críticas antes de promover garantias comerciais.

### Fase 2 — Controlos e documentação
Formalizar políticas, responsáveis, gestão de incidentes, retenção, acessos, desenvolvimento seguro, continuidade e avaliação de fornecedores.

### Fase 3 — Preparação para referenciais
Avaliar lacunas face à ISO/IEC 27001 e, se justificado, ISO/IEC 27701. Quantificar custo, esforço, âmbito e benefícios comerciais.

### Fase 4 — Apoio sectorial nos módulos
Criar matrizes de requisitos e fluxos de evidência por módulo, começando pelos módulos com clientes-piloto e obrigações mais claras.

### Fase 5 — Auditoria/certificação independente
Só contratar auditoria de certificação quando o sistema estiver implementado, existirem registos suficientes e o âmbito comercial justificar o investimento.

## 8. Comunicação pública

A página pública de Segurança será o ponto único de comunicação sobre os princípios, controlos, limitações e referenciais relevantes para a plataforma e os seus módulos. A estrutura e o conteúdo públicos serão revistos antes da publicação.

Regras editoriais:

- usar "a avaliar", "referência" ou "em preparação" quando aplicável;
- reservar "certificado" para certificação válida, emitida por entidade competente, com âmbito e validade confirmados;
- não usar "100% seguro", "segurança de nível bancário", "conforme com o RGPD", "backups garantidos", "monitorização 24/7" ou SLA sem prova;
- não sugerir que o uso do FKT certifica ou torna automaticamente conforme uma organização;
- rever páginas sempre que o estado técnico ou legal se altere.

## 9. Versionamento e identificação das versões

O FKT adopta o Versionamento Semântico (SemVer), no formato `MAJOR.MINOR.PATCH`, para identificar versões efectivamente disponibilizadas do Core e de cada módulo.

### 9.1 Regra de numeração

- **MAJOR:** alteração incompatível com contratos, dados, integrações ou comportamento anteriormente suportado.
- **MINOR:** funcionalidade nova compatível com o comportamento suportado.
- **PATCH:** correcção de erro ou melhoria compatível, sem alteração funcional incompatível.
- **Antes da versão 1.0.0:** o produto permanece em desenvolvimento; em versões `0.MINOR.PATCH`, o número MINOR identifica evolução funcional e pode incluir alterações incompatíveis. PATCH identifica correcções compatíveis.
- **1.0.0:** primeira versão estável, atribuída apenas depois de cumpridos e validados os critérios de aceitação aplicáveis. A existência de um piloto, por si só, não justifica a versão 1.0.0.

### 9.2 Versões independentes

- O FKT Core tem numeração própria.
- Cada módulo tem numeração própria e evolui independentemente dos restantes.
- A versão técnica da aplicação/repositório não substitui nem determina a versão pública do Core ou de qualquer módulo.
- Uma alteração transversal ao Core só altera a versão de um módulo quando afecta a versão desse módulo e é incluída numa disponibilização identificável.
- Não atribuir números retroactivos a módulos com base apenas no estado de desenvolvimento observado.

### 9.3 Pré-lançamentos e publicação

Quando necessário, podem usar-se identificadores de pré-lançamento, por exemplo `0.4.0-alpha.1`, `0.8.0-beta.1` ou `0.9.0-rc.1`. Estes identificadores não substituem a numeração base nem significam, por si só, que os critérios de piloto ou de produção foram cumpridos.

Uma versão só deve ser apresentada publicamente como actual quando corresponder a uma disponibilização concreta, identificável e validada no âmbito anunciado. A página Segurança deve distinguir:
- versão actualmente disponibilizada;
- estado da próxima versão (planeada, em desenvolvimento, em validação ou disponibilizada);
- limitações relevantes e critérios ainda por cumprir.

Não inventar versões, datas de lançamento ou estados de validação. Se ainda não existir uma versão formalmente atribuída, indicar **«Versão ainda não formalizada»**.

## 10. Decisões em aberto

- Entidade jurídica e âmbito exacto que procurará certificação.
- Responsáveis internos por segurança, privacidade e conformidade.
- Inventário actualizado de subprocessadores e contratos.
- Estado real de MFA, protecção contra abuso, logging, backups e restauro.
- Âmbito e evidência de testes de isolamento e Storage em produção.
- Prioridade comercial entre ISO/IEC 27001, ISO/IEC 27701 e referenciais sectoriais.
- Primeiro módulo para construir uma matriz legal completa e validada.

## 11. Critério de conclusão

A estratégia só passa a programa operacional quando cada controlo tiver responsável, evidência, estado e revisão definida. A publicação de uma página informativa não substitui a implementação nem a validação dos controlos descritos.
