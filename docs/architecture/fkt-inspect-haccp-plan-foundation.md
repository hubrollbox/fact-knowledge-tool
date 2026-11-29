# FKT Inspect — fundação do plano HACCP versionado

**Estado:** migração local proposta, ainda não aplicada à BD remota.  
**Branch:** `feat/inspect-haccp-plan-foundation`  
**Migração:** `20261129010000_fkt_inspect_haccp_plan_foundation.sql`  
**Teste:** `fkt_inspect_haccp_plan_foundation.test.sql`

## Âmbito desta entrega

A primeira fatia técnica cria a estrutura normalizada para:

1. Planos HACCP por estabelecimento.
2. Versões numeradas de cada plano.
3. Processos e etapas por versão.
4. Perigos associados às etapas.
5. Medidas de controlo associadas aos perigos.
6. Parâmetros associados às medidas de controlo.

Todas as relações operacionais incluem organização e estabelecimento e usam FKs compostas para impedir cruzamento de âmbito. Os conteúdos ficam associados a uma versão concreta.

## Regras de autorização

- Leitura: gerente, responsável HACCP e colaborador com atribuição activa ao estabelecimento.
- Escrita: gerente e responsável HACCP.
- Utilizadores sem atribuição activa não lêem nem alteram o plano.
- Não há acesso `anon`, nem permissões DELETE para o cliente.
- O Core owner/admin apenas gere a atribuição do gerente; a pertença ao workspace, isoladamente, não concede acesso operacional.

## Ciclo de vida e limites

- Planos e versões começam em rascunho.
- O cliente não pode alterar directamente o estado da versão nem preencher campos de aprovação.
- A publicação ainda não está implementada: exige uma RPC transaccional, validação do conteúdo, registo de aprovação, hash reproduzível e substituição atómica da versão publicada.
- O conteúdo de versões não rascunho é protegido por trigger contra alteração/remoção.
- A migração não define perigos, limites, frequências, temperaturas ou prazos universais.
- Os parâmetros guardam unidade, operador, classe do limite e referência/fonte. Os valores concretos dependem do plano do estabelecimento e de validação competente.

## O que não está nesta entrega

- Interface para criar/editar planos e versões.
- Publicação e aprovação formal.
- Tarefas de monitorização e registos diários.
- Higienização.
- Recepção, lotes, rastreabilidade e validades.
- Não conformidades e acções correctivas.
- Relatórios e evidências.

## Validação obrigatória

Antes de qualquer aplicação remota:

1. Executar reconstrução completa local com Supabase CLI.
2. Executar o teste pgTAP desta migração e a suite integral.
3. Confirmar RLS, GRANTs, triggers, constraints e isolamento entre estabelecimentos.
4. Rever advisors e o diff SQL.
5. Implementar a interface e o fluxo de publicação antes de declarar o domínio disponível.
6. Obter validação de profissional HACCP e restaurante piloto para o conteúdo e os parâmetros concretos.

A BD remota permanece inalterada. A integração desta migração em `main`, se vier a ocorrer, não significa aplicação remota nem disponibilidade funcional.
