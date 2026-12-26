# FKT Conformidade — modelo de prazos de conservação no registo de tratamentos

**Estado:** proposta de modelação para revisão; não é parecer jurídico, política de conservação pronta, migração SQL nem autorização para dados reais/piloto.

**Fontes normativas:** RGPD, artigos 5.º, n.º 1, alínea e), 13.º, n.º 2, alínea a), e 30.º, n.º 1, alínea f) — [EUR-Lex, Regulamento (UE) 2016/679](https://eur-lex.europa.eu/eli/reg/2016/679/oj?locale=pt).

## 1. Problema confirmado

A migration candidata F1 contém apenas \`compliance_treatments.retention_period text\`. Um único texto livre por actividade não permite representar com clareza os prazos previstos para diferentes categorias de dados, como exige o elemento do artigo 30.º, n.º 1, alínea f), quando aplicável.

Este campo também não deve ser confundido com a política de retenção dos ficheiros de evidência do próprio FKT. São domínios diferentes:
- **Registo de tratamentos:** o que a organização prevê para apagar diferentes categorias de dados tratados.
- **Evidências do FKT:** durante quanto tempo o FKT conserva os documentos carregados para demonstrar controlos, avaliações e decisões.

## 2. Proposta de modelo

Criar uma entidade filha por actividade:

### \`compliance_treatment_retention_rules\`

- \`id uuid primary key\`
- \`workspace_id uuid not null\`
- \`treatment_id uuid not null\`
- \`data_category text not null\` — categoria de dados a que a regra se aplica; deve corresponder a uma categoria registada na actividade.
- \`retention_criterion text not null\` — prazo previsto ou critério usado para o determinar, em linguagem compreensível.
- \`trigger_event text null\` — evento que inicia a contagem, quando exista (por exemplo, fim de contrato ou encerramento do processo); não assumir um evento universal.
- \`legal_or_operational_basis text null\` — fundamento ou regra interna documentada, sem o FKT decidir a licitude.
- \`review_note text null\`
- \`created_by uuid not null\`, \`created_at timestamptz not null\`, \`updated_at timestamptz not null\`
- FKs compostas para actividade e workspace; índices por \`(workspace_id, treatment_id)\`.
- Sem prazo calculado nem \`delete_at\` nesta entidade. É um registo descritivo da previsão/critério, não um motor de eliminação.
- Alterações relevantes ficam no snapshot imutável de revisão da actividade; se a regra evoluir para registo independente, deverá ter histórico próprio.

A RPC de escrita deve verificar que \`data_category\` pertence à lista de categorias de dados pessoais da actividade. A comparação deve ser normalizada de forma determinística e testada. Não aceitar uma regra órfã ou associada a outra actividade/workspace.

## 3. Comportamento de produto

1. Cada categoria de dados pessoais pode ter uma ou mais regras apenas quando a actividade o justificar; evitar duplicados activos da mesma categoria sem motivo.
2. O utilizador pode indicar um prazo concreto ou um critério (por exemplo, enquanto durar determinada relação), mas o FKT não sugere prazos legais por defeito.
3. Quando o prazo não é conhecido ou não pode ser indicado, o registo deve exigir explicação/critério, não inventar um número.
4. Não inferir que dados devem ser apagados só porque terminou um contrato ou decorreu um prazo: podem existir fundamentos de conservação ou excepções que exigem avaliação humana.
5. O estado do registo nunca declara, por si só, que a organização cumpre o RGPD.

## 4. Migração e compatibilidade

- Manter \`retention_period\` durante uma transição de esquema; não eliminar nem reinterpretar o valor existente sem migração e revisão.
- Não converter automaticamente o texto antigo numa regra por categoria: não há informação suficiente para uma associação segura.
- A UI só pode apresentar regras estruturadas depois de a tabela e a RPC existirem.
- O CSV de exportação deve incluir todas as regras por categoria, além do registo principal.
- Os snapshots de revisão devem incluir a lista completa e ordenada de regras, para que uma revisão antiga continue a ser reproduzível.

## 5. Testes mínimos antes de integrar

- Regra só pode referir categoria pertencente à mesma actividade.
- Workspace A não cria, lê nem altera regras do workspace B.
- Regra sem categoria ou critério é rejeitada.
- Alteração de regra cria revisão do tratamento; revisão anterior permanece imutável.
- Exportação inclui todas as regras e não as agrega num texto ambíguo.
- Nenhuma rotina automática elimina dados com base nestas regras.

## 6. Decisão pendente

Revisão por profissional de privacidade da terminologia, da relação com categorias de dados e dos exemplos de critérios. Depois dessa revisão, decidir se a entidade entra na F1 ou numa fase seguinte. Não aplicar a Supabase oficial nem activar o módulo com base nesta proposta.

**Conclusão:** substituir o campo único por regras descritivas associadas a categorias é a direcção técnica mais clara, mas requer revisão profissional. O FKT não deve transformar o registo do artigo 30.º num agendador automático de apagamentos.
