# FKT Core — decisão sobre módulo activo e inventário de RPCs privilegiadas

**Estado:** decisão técnica fundamentada para revisão; não altera produção.  
**Data da consulta remota:** 04/12/2026.  
**Projecto:** `gllrqrqonwuacjxbtgnp`.

## 1. Fonte de verdade para módulos

### Decisão proposta

- `workspace_modules` é a fonte de verdade para módulos activados num workspace. Uma linha com `is_active = true` concede a disponibilidade do módulo, sujeita às verificações de autorização.
- `user_workspace_preferences.active_module_slug` é apenas a preferência de navegação de cada utilizador dentro dos módulos activos.
- `workspaces.modulo` fica como campo legado de módulo inicial/primário, para compatibilidade histórica. Não concede, por si só, acesso a um módulo e não deve ser usado para activar módulos novos.
- O fallback do frontend para `workspace.modulo` só é válido quando o slug também consta de `activeModules`; o hook actual já aplica esta condição.

### Evidência

1. A migração `20261129133726_fkt_modular_onboarding_foundation.sql` cria `workspace_modules`, faz backfill de `workspaces.modulo` e copia a preferência inicial. O comentário da migração declara que preserva `workspaces.modulo` como legado.
2. A migração `20261129133859_create_workspace_with_module.sql` cria atomicamente workspace, linha activa em `workspace_modules`, preferência e onboarding.
3. `src/hooks/useModuloActivo.ts` lê os módulos activos de `workspace_modules`; só escolhe a preferência se estiver activa e, caso contrário, escolhe um módulo activo.
4. A migração Perito reserva a activação a uma RPC do Administrador Global, que escreve em `workspace_modules` e no onboarding; não altera `workspaces.modulo`.
5. Consulta read-only à Supabase: existem 2 workspaces, ambos com `modulo = 'obras'`; existem 3 linhas activas em `workspace_modules`: 2 `obras` e 1 `inspect`. Não há workspaces sem a linha correspondente ao módulo legado nem linhas órfãs.

### Consequências para Compliance

- Não acrescentar `compliance` à constraint `workspaces_modulo_check`: não é necessário para activar um módulo adicional e quebraria a distinção entre legado e catálogo activo.
- Acrescentar `compliance` a `workspace_modules_slug_check` apenas numa migração própria, depois da implementação F1 e da política de activação estar aprovada.
- Não criar função que permita activação por utilizador final. A política deve seguir o modelo de activação por Administrador Global, como Perito, caso essa seja a decisão comercial.
- Não mudar o módulo primário dos workspaces existentes.
- Antes de alterar constraints, confirmar o catálogo tipado `ModuloSlug`, `src/data/modulos.ts`, guards e onboarding para garantir que nenhum selector ou rota passa a expor Compliance prematuramente.

## 2. Inventário read-only de funções SECURITY DEFINER

Consulta ao catálogo da Supabase: 23 funções no schema `public` são `SECURITY DEFINER` e têm EXECUTE por `authenticated`; nenhuma das 23 tem EXECUTE por `anon`. Todas as 23 apresentam `search_path = ''` na configuração consultada.

**Isto não demonstra que as funções sejam vulneráveis nem que estejam seguras.** O risco depende da validação interna de actor, workspace, papel/capacidade, estado do módulo, integridade de relações e efeitos laterais.

| Função | Área | Revisão necessária |
|---|---|---|
| `create_application_with_factos` | Lex | workspace/processo, ownership dos factos e permissões de escrita |
| `create_juridico_conclusao_version` | Lex | workspace/processo, autoria e versionamento |
| `emitir_relatorio_visita` | Works | autorização sobre visita/obra, snapshot consistente e emissão versionada |
| `inspect_can_upload_record_evidence` | Inspect | workspace, tipo de registo e módulo activo |
| `inspect_close_nonconformity` | Inspect | papel, estado da NC e transição válida |
| `inspect_correct_cleaning_record` | Inspect | papel, autoria, motivo e imutabilidade do original |
| `inspect_correct_monitoring_record` | Inspect | papel, autoria, motivo e imutabilidade do original |
| `inspect_finalize_receipt` | Inspect | workspace, papel e estado do recebimento |
| `inspect_generate_cleaning_tasks` | Inspect | workspace/estabelecimento, intervalo e limites de volume |
| `inspect_generate_monitoring_tasks` | Inspect | workspace/estabelecimento, intervalo e limites de volume |
| `inspect_get_lot_traceability` | Inspect | acesso ao lote e isolamento por workspace |
| `inspect_record_lot_operation` | Inspect | acesso, papel, validação de evento e quantidade |
| `inspect_record_lot_transformation` | Inspect | isolamento de lotes de entrada/saída e consistência transaccional |
| `inspect_record_package_opening` | Inspect | acesso ao lote, validação temporal e quantidade |
| `inspect_register_audit_evidence` | Inspect | autorização do audit, path fixo, MIME/tamanho e objecto |
| `inspect_register_record_evidence` | Inspect | tipo/id, workspace, path, MIME/tamanho |
| `inspect_register_supplier_lot` | Inspect | recebimento/workspace e papel |
| `inspect_submit_cleaning_record` | Inspect | tarefa/workspace, autoria, retroactividade e limites |
| `inspect_submit_monitoring_record` | Inspect | tarefa/workspace, autoria, retroactividade e limites |
| `sincronizar_alertas_inspect` | Inspect | actor, escopo global vs workspace e execução em lote |
| `sincronizar_alertas_obras_acoes` | Works | actor, escopo global vs workspace e execução em lote |
| `transition_juridico_conclusao` | Lex | workspace/processo, transição e actor |
| `works_remove_photo` | Works | workspace/obra, papel, motivo e remoção física/lógica |

### Ordem de revisão

1. **Prioridade crítica — mutações e documentos:** RPCs de emissão, fecho, correcção, registo de evidência, remoção de fotografia e transições Lex.
2. **Prioridade alta — operações em lote:** sincronização de alertas e geração de tarefas Inspect; avaliar possibilidade de execução por qualquer utilizador autenticado e limites de carga.
3. **Prioridade alta — leitura de dados sensíveis:** rastreabilidade de lotes e consulta de permissões de upload.
4. Para cada função, registar: actor derivado de `auth.uid()`; verificação de membership; papel/capacidade; módulo activo; workspace de cada FK; validação de estados; grants; efeitos laterais; testes negativos entre workspaces.
5. Se a função for chamada por cron/service role, documentar explicitamente o caminho de execução e separar a função interna da RPC acessível ao cliente.

## 3. Próxima migração Compliance — pré-condições

- [ ] Aprovar esta decisão de fonte de verdade.
- [ ] Rever a política de activação global e criar a RPC de activação apenas numa fase separada.
- [ ] Rever o dicionário F1, especialmente relações compostas e papéis por actividade de tratamento.
- [ ] Fechar as decisões de evidências F1b: relações tipadas, formatos, tamanho, checksum e retenção.
- [ ] Especificar pgTAP para acesso cruzado, papéis, módulo inactivo e operações append-only.
- [ ] Criar migração local/CI; nunca executar DDL por SQL remoto.
- [ ] Confirmar que o conjunto de migrations locais corresponde ao histórico remoto antes de propor qualquer aplicação.

## 4. Limites desta auditoria

- A consulta ao catálogo confirma metadados e grants, não o comportamento interno completo das 23 funções.
- Não foram executados testes com JWTs de utilizadores de workspaces diferentes.
- Não foi alterada nenhuma função, grant, constraint, bucket ou configuração Auth.
- O alerta do Security Advisor sobre protecção de palavras-passe comprometidas continua por decidir; a activação deve ser tratada como alteração de configuração Auth separada, com avaliação de impacto no login e recuperação de conta.


## 5. Revisão aprofundada de sete funções — consulta read-only

Foram lidas as definições efectivas no catálogo PostgreSQL para sete RPCs públicas e três helpers privados relacionados.

### Controlos observados no código actual

- `emitir_relatorio_visita(uuid)` (Works): deriva actor de `auth.uid()`; valida `private.obras_can_write(workspace_id)`; relê a visita sob lock; constrói snapshot a partir de uma única consulta; usa advisory lock por visita e gera versão sequencial. Não aceita o conteúdo do relatório do cliente.
- `inspect_close_nonconformity(uuid,text)`: exige sessão e justificação; bloqueia a NC; valida papel manager/HACCP; exige origem tipada, evidência, acção correctiva/preventiva com eficácia verificada e ausência de acções pendentes antes de fechar.
- `inspect_correct_cleaning_record(...)`: exige actor e motivo; bloqueia o registo; valida papel manager/HACCP; cria evento de correcção com valores anterior/novo, actor e motivo.
- `inspect_correct_monitoring_record(...)`: valida actor, motivo, papel e parâmetros; recalcula o resultado a partir do snapshot do parâmetro; cria evento de correcção com actor e valores anterior/novo.
- `inspect_register_record_evidence(...)`: valida actor, tipo e id de registo, permissão através de helper, MIME allowlist, limite de 10 MiB, caminho com actor/organização/estabelecimento/tipo/registo e existência do objecto no bucket privado com metadados coincidentes.
- `transition_juridico_conclusao(...)`: exige actor, bloqueia a conclusão, valida `workspace_can_write`, verifica transições permitidas e acrescenta evento com actor e estados.
- `works_remove_photo(...)`: delega num helper privado que exige sessão, motivo, bloqueia fotografia, valida papel owner e faz remoção lógica com actor e timestamp.

### Limites que ainda impedem aprovação

- A leitura de definições não substitui testes com utilizadores reais de workspaces diferentes.
- Para Inspect, confirmar por teste que os helpers de papel estão sempre ligados ao workspace/organização e que o módulo activo é exigido em todas as mutações.
- Para Works, testar a concorrência da emissão e a impossibilidade de associar fotografia/visita a outro workspace através de IDs manipulados.
- Para Lex, validar que a função pública e os seus helpers não permitem transições sem permissão de escrita no workspace e que todas as versões preservam histórico.
- Para Storage Inspect, testar objecto órfão, metadados manipulados, path reutilizado e remoção de membro.
- A classificação final das 23 RPCs continua pendente; estas sete são uma amostra aprofundada, não uma auditoria integral.

Nenhuma destas consultas alterou dados ou definições na Supabase.


## 6. Revisão aprofundada complementar — 04/12/2026

Foram lidas as restantes definições privilegiadas e consultadas as FKs compostas relevantes. A análise continua read-only; não foram executados testes com JWTs nem alterada a base de dados.

### 6.1 Lex — integridade relacional

- create_juridico_conclusao_version valida sessão, permissão de escrita no workspace, texto e estado inicial rascunho; usa advisory lock para sequenciar versões.
- A função não verifica explicitamente, no corpo PL/pgSQL, se processo, questão e aplicação pertencem ao workspace indicado.
- O catálogo confirmou FKs compostas em juridico_conclusoes: processo/workspace; questão/processo/workspace; aplicação/processo/workspace/questão. Estas relações impedem combinações cruzadas, desde que as constraints permaneçam activas e validadas.
- create_application_with_factos valida que dossier, issue, rule e factos pertencem ao dossier indicado e restringe tipo a pro ou contra. A autorização observada é ownership do dossier (dossiers.user_id = auth.uid()), não o modelo genérico de workspace. Confirmar se este legado Lex é intencional e coberto por RLS/constraints.

**Conclusão:** não foi demonstrado bypass de workspace no versionamento de conclusões; a integridade é complementada pelas FKs compostas. Falta teste negativo com IDs válidos de outro workspace.

### 6.2 Inspect — lotes e operações

- inspect_record_lot_operation bloqueia o lote, valida estado activo, tipo de evento, motivo e papel. used permite staff; returned e discarded exigem manager/HACCP. Regista evento, mas não altera directamente a quantidade do lote.
- inspect_record_lot_transformation resolve organização/estabelecimento pelo primeiro lote de entrada, valida papel, bloqueia todos os lotes por UUID, exige que todos pertençam ao mesmo estabelecimento e estejam activos, e grava transformação + relações de entrada/saída.
- As FKs compostas confirmadas em inspect_lot_transformations e inspect_lot_transformation_inputs prendem lotes e transformação à mesma organização/estabelecimento.
- A função de transformação não altera directamente estado nem quantidade dos lotes de entrada. Isto pode estar correcto se o modelo representar rastreabilidade sem gestão de stock; não deve ser apresentado como consumo automático de inventário sem confirmar o contrato funcional.
- inspect_register_supplier_lot bloqueia a linha da recepção, valida recepção finalizada/linha aceite e papel, soma quantidades já alocadas e impede exceder a quantidade recebida. O lock da linha serializa registos concorrentes para essa linha.
- inspect_record_package_opening bloqueia o lote e valida estado, papel, quantidade positiva, unidade, data, base documental e limite da validade original. Não vi na função validação explícita de que a quantidade aberta não excede a quantidade total do lote, nem limite temporal para opened_at. Verificar se constraints ou regras de domínio tratam estes casos.

**Ponto de validação:** decidir/documentar se o Inspect mantém stock quantitativo ou apenas rastreabilidade de lotes. Se mantém stock, falta confirmar o ledger de movimentos e as invariantes de saldo; não assumir que os RPCs acima o implementam.

### 6.3 Inspect — tarefas, evidências e papéis

- inspect_generate_cleaning_tasks e inspect_generate_monitoring_tasks exigem actor, estabelecimento activo, papel manager/HACCP, janela temporal limitada a 14 dias, cursores bloqueados e limite de 5.000 tarefas por execução. Usam planos publicados e ON CONFLICT DO NOTHING para idempotência.
- inspect_submit_cleaning_record e inspect_submit_monitoring_record bloqueiam a tarefa pendente, validam papel ou atribuição activa, exigem justificação retroactiva e criam registo/evento com actor e snapshot das instruções/parâmetros.
- inspect_register_audit_evidence exige atribuição activa de auditor e auditoria num estado permitido; valida allowlist PDF/JPEG/PNG, limite 10 MiB, path por actor/organização/estabelecimento/auditoria e objecto no bucket privado com metadados coincidentes.
- private.inspect_has_active_establishment_role verifica membership activa, organização/estabelecimento activos, papel, validade temporal e associação do utilizador ao workspace (owner ou membro).
- private.inspect_can_access_record_evidence limita os tipos de registo permitidos e autoriza o autor com membership activa ou manager/HACCP.
- A validação de metadados do Storage não prova que o conteúdo real corresponda ao MIME declarado nem que tenha sido inspeccionado contra malware. O contrato de upload deve manter esta distinção.

### 6.4 Alertas

- sincronizar_alertas_inspect exige sessão e cria alertas apenas para o utilizador autenticado, com atribuição activa ao controlo/plano e papel activo no estabelecimento. Usa chave de conflito para evitar duplicados.
- sincronizar_alertas_obras_acoes exige sessão, filtra acções cujo responsável é o actor e valida private.obras_can_read(workspace_id). Também cria alertas apenas para o actor.
- As duas funções não verificam explicitamente, no corpo, se o módulo está activo no workspace. Confirmar se a política do produto exige bloquear alertas de módulos entretanto desactivados ou se se trata de sincronização histórica/operacional permitida.
- A sincronização é invocável pelo cliente autenticado, pelo que deve ser testada quanto a custo, repetição e volume, mesmo com ON CONFLICT.

### 6.5 Estado da revisão

**Sem vulnerabilidade confirmada nesta etapa.** Foram identificados pontos que exigem decisão funcional ou testes:

1. Teste de integridade Lex com IDs de processo/questão/aplicação de workspaces diferentes.
2. Confirmar semântica de stock vs rastreabilidade no Inspect.
3. Testar quantidade aberta de embalagem superior ao saldo do lote e datas de abertura.
4. Testar acesso a alertas após desactivação do módulo.
5. Testar concorrência de alocação de lotes e geração de tarefas.
6. Verificar conteúdo real dos ficheiros, não apenas metadados MIME/tamanho.
7. Testes negativos com JWTs de owner, manager, staff, membro removido e utilizador de outro workspace.

A implementação Compliance continua bloqueada: esta revisão de RPCs do Core não substitui migração F1, testes pgTAP executáveis, nem aprovação das decisões de evidências e retenção.


## 7. Verificação de constraints — lotes e embalagens

Consulta read-only ao catálogo PostgreSQL em 04/12/2026.

- `inspect_lots.quantity` tem CHECK de valor positivo quando não nulo e CHECK que obriga quantity e unit_code a serem ambos nulos ou ambos preenchidos.
- `inspect_lot_openings.opened_quantity` tem apenas CHECK de valor positivo. A FK composta garante que a abertura pertence ao mesmo lote/organização/estabelecimento, mas não limita a quantidade aberta à quantidade registada no lote.
- Não foi encontrada, nas constraints consultadas, regra que imponha `opened_quantity <= inspect_lots.quantity`.
- `inspect_lot_transformations` e `inspect_lot_transformation_inputs` têm FKs compostas que mantêm os lotes de entrada/saída no mesmo estabelecimento. As quantidades de entrada têm de ser positivas quando indicadas, mas não há nesta consulta uma regra de saldo agregado ou consumo do lote.
- `inspect_lot_events` mantém os eventos ligados ao lote através de FK composta; os tipos aceites incluem `used`, `returned`, `discarded`, `package_opened` e eventos de transformação.

**Conclusão técnica:** o modelo observado suporta rastreabilidade e registo de quantidades, mas a consulta não demonstra um ledger de stock nem uma invariante de saldo. A abertura de embalagem também não tem uma constraint de limite relativamente à quantidade do lote. Isto é uma lacuna confirmada no nível das constraints, não prova isolada de exploração: é necessário perceber o contrato de negócio e se há validação adicional noutra camada.

**Decisão necessária antes de alterar código:** não implementar consumo de stock por inferência. O responsável pelo produto deve decidir se o Inspect deve (A) controlar saldo quantitativo por lote, com movimentos e bloqueio de saldo negativo, ou (B) limitar-se à rastreabilidade, mantendo quantidades como informação declarativa. Em ambos os casos, a abertura de embalagem deve impedir incoerências de quantidade e preservar a fonte da validade após abertura. Não foi aplicada qualquer alteração à Supabase.


## 8. Finding de segurança — criação de conclusões Lex sem módulo activo (08/12/2026)

**Estado:** confirmado no código efectivo da produção; correcção pendente de reconciliação do histórico de migrações. Não foi alterada a base de dados.

### Evidência

A função remota `public.create_juridico_conclusao_version(uuid,uuid,uuid,uuid,text,text)` foi consultada directamente no catálogo PostgreSQL. É `SECURITY DEFINER`, tem `search_path = ''`, exige sessão autenticada, verifica `public.workspace_can_write(_workspace_id, auth.uid())`, valida texto e estado inicial `rascunho`, e serializa a numeração com advisory lock.

**Não verifica** `private.workspace_module_is_active(_workspace_id, 'juridico')`.

A função pode, por isso, aceitar a criação de uma conclusão por um membro com permissão de escrita num workspace cujo módulo Lex não esteja activo. A política RLS de INSERT em `juridico_conclusoes` também verifica apenas `workspace_can_write`; contudo, o INSERT directo de `authenticated` está revogado e a RPC privilegiada é o caminho de criação permitido.

A migração remota `gate_lex_documents_by_module_activation` protege `juridico_documentos` e os objectos Storage do Lex, mas não altera esta RPC nem a tabela `juridico_conclusoes`.

### Correcção técnica preparada

Na próxima migração forward autorizada, acrescentar à RPC, imediatamente depois da validação de `workspace_can_write`:

```sql
  IF NOT private.workspace_module_is_active(_workspace_id, 'juridico') THEN
    RAISE EXCEPTION 'O módulo Lex não está activo neste workspace'
      USING ERRCODE = '42501';
  END IF;
```

Manter a função `SECURITY DEFINER`, `search_path = ''`, validação do estado inicial, advisory lock e grants actuais. Não alterar dados históricos nem permissões de leitura.

### Testes obrigatórios antes de produção

1. No teste `fkt_public_rpc_authorization.test.sql`, criar explicitamente a linha activa `workspace_modules(workspace_id, module_slug='juridico', is_active=true)` para o workspace Lex existente; não depender de activação implícita.
2. Confirmar que owner e editor continuam a criar conclusões quando o módulo está activo.
3. Desactivar o módulo no fixture e confirmar que a mesma RPC falha com SQLSTATE `42501` e a mensagem definida.
4. Reactivar o módulo e confirmar que o fluxo normal continua funcional.
5. Confirmar que um viewer continua sem permissão e que o histórico append-only e os grants não mudaram.

### Bloqueio de aplicação

A reconciliação do ledger Supabase continua incompleta: o documento de reconciliação proíbe retomar DDL/migrações de esquema até existir correspondência de conteúdo e classificação das divergências. Assim, esta correcção fica especificada, mas não deve ser introduzida como migração executável nem aplicada remotamente antes de levantar formalmente esse bloqueio. Não usar SQL remoto directo como atalho.
