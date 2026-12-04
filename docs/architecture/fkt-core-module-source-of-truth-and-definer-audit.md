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
- `works_remove_photo(...)`: delega num helper privado que exige sessão, motivo, bloqueia fotografia, valida papel owner/admin e faz remoção lógica com actor e timestamp.

### Limites que ainda impedem aprovação

- A leitura de definições não substitui testes com utilizadores reais de workspaces diferentes.
- Para Inspect, confirmar por teste que os helpers de papel estão sempre ligados ao workspace/organização e que o módulo activo é exigido em todas as mutações.
- Para Works, testar a concorrência da emissão e a impossibilidade de associar fotografia/visita a outro workspace através de IDs manipulados.
- Para Lex, validar que a função pública e os seus helpers não permitem transições sem permissão de escrita no workspace e que todas as versões preservam histórico.
- Para Storage Inspect, testar objecto órfão, metadados manipulados, path reutilizado e remoção de membro.
- A classificação final das 23 RPCs continua pendente; estas sete são uma amostra aprofundada, não uma auditoria integral.

Nenhuma destas consultas alterou dados ou definições na Supabase.
