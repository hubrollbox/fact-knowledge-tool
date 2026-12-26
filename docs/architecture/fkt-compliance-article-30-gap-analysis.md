# FKT Conformidade — análise de cobertura do artigo 30.º do RGPD

**Estado:** análise técnica preliminar, baseada no texto oficial do Regulamento (UE) 2016/679, artigo 30.º. Não é parecer jurídico nem aprovação do modelo. Não autoriza migração, activação ou utilização com dados reais.

**Fonte normativa:** EUR-Lex, Regulamento (UE) 2016/679, artigo 30.º — https://eur-lex.europa.eu/legal-content/PT-EN/TXT/?uri=CELEX:32016R0679

## 1. Objectivo

Comparar o esquema candidato F1 (\`20261204180000_fkt_compliance_treatment_register.sql\`) com os elementos expressamente previstos nos n.os 1 e 2 do artigo 30.º. A análise identifica cobertura técnica aparente e lacunas de modelação; não decide se um tratamento concreto está sujeito ao dever de registo nem se os dados preenchidos são suficientes no caso concreto.

## 2. Responsável pelo tratamento — artigo 30.º, n.º 1

| Requisito | Campo F1 actual | Estado / lacuna |
|---|---|---|
| a) Nome e contactos do responsável | \`compliance_profiles.legal_name\`, \`contact_email\`, \`contact_phone\`, \`registered_address\` | Parcial: o perfil representa a organização, mas não modela expressamente responsáveis conjuntos, representante ou Encarregado de Protecção de Dados (EPD/DPO). |
| b) Finalidades | \`compliance_treatments.purposes\` | Cobertura inicial; confirmar granularidade e relação com cada actividade. |
| c) Categorias de titulares e dados pessoais | \`data_subject_categories\`, \`personal_data_categories\` | Cobertura inicial; conteúdo é introduzido pelo utilizador e não validado juridicamente. |
| d) Categorias de destinatários | \`recipient_categories\` | Cobertura inicial; confirmar representação de destinatários em países terceiros/organizações internacionais sem duplicar indevidamente o n.º 1, alínea e). |
| e) Transferências para países terceiros/organizações internacionais e garantias aplicáveis | \`third_country_transfers\`, \`transfer_destinations\`, \`transfer_safeguards\` | Parcial: texto livre não distingue claramente países de organizações internacionais, fundamento/garantia aplicável e documentação associada. |
| f) Prazos previstos para apagamento das diferentes categorias | \`retention_period\` | Insuficiente para várias categorias: existe apenas um campo de texto por actividade, sem ligação a categorias de dados e sem distinção entre prazo, evento inicial e fundamento. |
| g) Descrição geral das medidas técnicas e organizativas do artigo 32.º, n.º 1 | \`security_measures\` | Cobertura textual inicial; não é uma avaliação nem validação da eficácia das medidas. |

## 3. Subcontratante — artigo 30.º, n.º 2

| Requisito | Campo F1 actual | Estado / lacuna |
|---|---|---|
| a) Nome/contactos do subcontratante e de cada responsável por conta do qual actua; representantes e EPD, quando aplicável | `compliance_parties`, `compliance_treatment_parties` e `compliance_treatment_designations` no modelo lógico | O desenho já prevê a relação estruturada por tratamento, incluindo papéis `controller`, `joint_controller`, `processor`, `subprocessor`, `recipient` e `representative`, além da designação EPD. **Lacuna física:** falta implementar e testar estas tabelas e as suas FKs/RLS/RPCs na F1. |
| b) Categorias de actividades de tratamento efectuadas por conta de cada responsável | \`purposes\` | Não equivale necessariamente a categorias de actividades de tratamento; falta campo e associação explícita ao responsável correspondente. |
| c) Transferências para países terceiros/organizações internacionais e garantias aplicáveis | Campos genéricos de transferência | Parcial: falta associar transferências ao responsável por conta do qual o subcontratante actua e clarificar garantias/documentação. |
| d) Descrição geral das medidas técnicas e organizativas | \`security_measures\` | Cobertura textual inicial, sem validação de suficiência ou eficácia. |

## 4. Outros números do artigo 30.º

- **N.º 3 — forma escrita, incluindo electrónica:** o registo electrónico é compatível com o requisito.
- **N.º 4 — disponibilização à autoridade de controlo, a pedido:** existe exportação CSV das actividades, mas ainda não foi demonstrado um pacote completo que inclua perfil, relações com responsáveis, revisões e todos os campos necessários. Não declarar esta capacidade como concluída.
- **N.º 5 — excepção para organizações com menos de 250 pessoas:** o booleano \`article_30_exception_claimed\` e o texto livre \`article_30_exception_reason\` não permitem, por si só, verificar os pressupostos legais. A excepção não é automática: o n.º 5 afasta-se quando se verifique pelo menos uma das condições aí previstas (risco para direitos e liberdades, tratamento não ocasional, categorias especiais do artigo 9.º, ou dados relativos a condenações e infracções do artigo 10.º). Não implementar decisão automática sem revisão jurídica e sem recolha proporcional dos factos necessários.

## 5. Decisões de produto e desenho ainda necessárias

1. Confirmar com revisão jurídica o significado operacional dos campos para responsável e subcontratante, incluindo responsáveis conjuntos, representantes e EPD.
2. Decidir se o modelo de F1 deve suportar várias entidades responsáveis por actividade e como manter a relação histórica entre cada responsável e as operações efectuadas por sua conta.
3. Separar categorias de actividades de tratamento (n.º 2, alínea b)) de finalidades (n.º 1, alínea b)).
4. Modelar prazos de apagamento por categoria de dados, permitindo indicar que o prazo é desconhecido/não aplicável quando juridicamente justificado, sem impor períodos universais.
5. Clarificar transferências internacionais e associação de garantias/documentos por actividade e, no caso de subcontratante, por responsável.
6. Definir o conteúdo e âmbito de uma exportação integral para disponibilização à autoridade de controlo.
7. Definir como o utilizador documenta a avaliação da excepção do n.º 5 sem o FKT declarar automaticamente que a excepção se aplica.

## 6. Limites

- Não criar prazos de conservação universais.
- Não declarar automaticamente que uma organização está dispensada do registo por ter menos de 250 trabalhadores.
- Não tratar o campo \`status = active\` como declaração de conformidade legal.
- Não transformar o registo de tratamentos num inventário de dados pessoais recolhidos pelo próprio FKT.
- Não aplicar a migração F1 à Supabase oficial nem reactivar o módulo com base nesta análise.

**Conclusão técnica:** o modelo lógico já contempla entidades/contactos, responsáveis por conta de quem o subcontratante actua, categorias de actividades e designações EPD. A migration F1 candidata ainda não implementa esse modelo. A lacuna principal é, portanto, de concretização física e validação, não de ausência de desenho. Mantêm-se lacunas nos prazos de apagamento por categoria, nas transferências e na exportação integral. A F1 não está pronta para produção.
