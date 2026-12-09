# FKT Works — remoção excepcional e preservação de fotografias

**Estado:** remoção lógica e autorização Owner-only aplicadas em produção; a função activa foi consultada directamente na BD oficial em 2026-12-09; validação funcional em browser/Storage pendente.  
**Aprovação do produto:** 2026-12-04.  
**Migrações de produção:** `20261204090657`, `20261204090712`, `20261204090746`, `20261204090833`.  
**Reconciliação Git:** PR #481 integrada em `main` (commit `53c10cc363de923158e0cb5995136c6c4b80b778`).  
**Relacionada com:** #475, #473, #476, #478, #479, #480, #481.

## 1. Política aprovada

1. A remoção é lógica; não apaga fisicamente o objecto Storage.
2. Apenas Owner podem remover, com motivo obrigatório.
3. A operação regista actor, instante e motivo através do histórico existente.
4. Uma fotografia removida deixa de poder ser consultada por qualquer papel, incluindo Owner.
5. O binário permanece no bucket privado; não existe recuperação visual nesta fase.
6. Fotografias submetidas não ficam disponíveis offline. Capturas ainda não submetidas podem permanecer pendentes no dispositivo.
7. A purga física está fora do âmbito até existir política de conservação aprovada.

## 2. Implementação base e alteração de autorização

- `obras_fotos` tem `removed_at`, `removed_by` e `removal_reason`, com constraint para exigir os três campos em conjunto.
- A RPC pública `works_remove_photo(uuid,text)` chama uma função privilegiada privada.
- A função actualmente em produção valida sessão, motivo, estado e acesso Owner através de `private.workspace_has_owner_access(v_workspace_id)`. A definição activa foi consultada directamente na BD oficial em 2026-12-09. A migração `20261208161000_global_admin_owner_equivalent_workspace_access.sql` consolidou esta regra no helper de acesso Owner.
- `authenticated` não tem UPDATE nem DELETE directo em `obras_fotos`; o INSERT está limitado às colunas de submissão.
- A policy SELECT de `obras_fotos` exclui linhas removidas.
- A policy SELECT do bucket `obras-fotos` exige uma linha de metadados activa e autorização no workspace.
- Não existe policy de DELETE autenticado para o bucket.
- As FKs das fotografias para visita, ocorrência e workspace, e da ocorrência para visita, usam RESTRICT para preservar as relações.
- O trigger `obras_fotos_historico` continua ligado à tabela.
- A galeria apresenta a acção apenas ao Owner e exige motivo. A verificação visual e o fluxo completo continuam pendentes em browser real.

As duas fotografias que já existiam na base de dados foram preservadas; na verificação efectuada, ambas permaneciam activas.

## 3. Limite de URLs assinadas

O frontend gera URLs assinadas com validade de **300 segundos (cinco minutos)**.

Uma URL emitida antes da remoção pode continuar válida até expirar. A remoção bloqueia novas consultas e novas emissões através das políticas de acesso, mas não revoga instantaneamente um URL já emitido. A interface deve comunicar este limite sem prometer bloqueio imediato.

Cópias exportadas ou capturas de ecrã fora da aplicação não são revogáveis por esta funcionalidade.

## 4. Cache e utilização offline

- A consulta de fotografias submetidas exige ligação à Internet.
- A cache local antiga é limpa pelo hook quando a funcionalidade é inicializada e nos eventos de conectividade.
- Capturas ainda não submetidas através da galeria de visitas/ocorrências podem permanecer pendentes na fila offline até poderem ser enviadas. O ecrã Campo usa um percurso distinto e exige ligação à Internet para submeter fotografias.
- A PR #476 limpa dados offline Works no logout, filtrando por utilizador e preservando dados de outras contas; falta ainda teste manual em browser com duas contas.
- Um dispositivo desligado não recebe uma alteração feita noutro dispositivo. Nesta implementação, fotografias submetidas não devem permanecer disponíveis como cache offline.

## 5. Testes e evidência

- Testes pgTAP estruturais: 24 verificações sobre colunas, privilégios, RPC, policies, FKs e trigger de histórico.
- Testes pgTAP comportamentais na branch da PR #578: 23 verificações com Owner, Editor, Viewer e utilizador externo; verificam que só o Owner remove e que todos deixam de consultar metadados/objectos depois da remoção.
- CI e testes Supabase Database da PR #481 passaram.
- As migrações foram aplicadas em produção e o esquema/policies foram consultados após a aplicação.

**Ainda não foi executado um teste real em browser e Storage com sessões autenticadas.** Os testes pgTAP não substituem esse teste. Não declarar a funcionalidade integralmente validada até confirmar:
1. O Owner consegue executar a operação na aplicação.
2. Editor, Viewer e utilizador externo são rejeitados pelo servidor.
3. A listagem e o acesso directo ao objecto deixam de funcionar após a remoção.
4. Uma URL previamente emitida deixa de funcionar depois dos cinco minutos.
5. O histórico conserva os metadados de auditoria sem expor o binário.

## 6. Limites e trabalho fora de âmbito

- Não foi feita purga física dos objectos removidos.
- Não foi definida política de conservação ou prazo de retenção.
- Não foi implementada uma relação formal entre fotografia original e fotografia de correcção.
- O histórico existente grava snapshots JSON dos registos. O campo `storage_path` pode constar desses snapshots; é um caminho interno, não o binário nem uma URL assinada. A exposição e retenção desses metadados devem ser revistas na política de auditoria.
- A validação jurídica/contratual da conservação de fotografias não está incluída nesta implementação.

Este documento descreve o estado técnico observado; não constitui parecer jurídico nem declaração de conformidade RGPD.
