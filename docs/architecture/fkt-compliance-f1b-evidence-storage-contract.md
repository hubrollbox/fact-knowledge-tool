# FKT Compliance — contrato F1b de evidências e Storage

**Estado:** proposta técnica para revisão; não é migração, configuração de bucket ou autorização de publicação.  
**Dependência:** dicionário físico F1 e auditoria read-only da Supabase de 04/12/2026.  
**Objectivo:** definir o contrato de ficheiros privados antes de criar `compliance_evidence` ou um bucket.

## 1. Factos observados na Supabase única

Projecto `gllrqrqonwuacjxbtgnp`, PostgreSQL 17.6.1.

Buckets privados existentes relevantes:
- `fkt-perito-evidence`: privado, 10 MiB, JPEG/PNG/WebP/PDF.
- `inspect-evidencias`: privado, 10 MiB, PDF/JPEG/PNG.
- `fkt-support-attachments`: privado, 10 MiB, PDF/JPEG/PNG/WebP/TXT.

Padrões existentes:
- Perito usa caminho com workspace UUID, registo UUID e nome de ficheiro; upload exige permissão de escrita, módulo activo e registo existente; leitura exige workspace e evidência registada.
- Inspect liga objectos a evidências registadas e autoriza a leitura através das permissões do registo.
- Os fluxos existentes usam RPCs de registo de evidência e policies próprias de Storage; não se deve copiar uma policy sem adaptar a autorização e o modelo de dados de Compliance.

Não foi criado nem alterado qualquer bucket.

## 2. Decisão proposta

Criar um bucket dedicado `fkt-compliance-evidence`, privado, separado de Perito, Inspect e documentos genéricos.

Motivos:
- políticas e ciclo de vida próprios;
- evitar partilha acidental entre módulos;
- facilitar retenção, auditoria, exportação e futura eliminação;
- permitir desactivar upload sem eliminar o acesso histórico autorizado.

A criação só ocorre numa migração local/CI depois da aprovação do contrato.

## 3. Modelo de autorização

### Upload
- Utilizador autenticado.
- Membership actual no workspace.
- Papel com capacidade de escrita segundo o Core.
- Módulo Compliance activo no workspace.
- Entidade de destino existente e pertencente ao mesmo workspace.
- Caminho gerado pelo servidor/RPC; não aceitar workspace, registo ou bucket arbitrários do cliente.
- Limites de tamanho e MIME verificados na configuração do bucket e novamente na RPC de registo.

### Leitura
- Utilizador autenticado com acesso de leitura ao workspace.
- Evidência registada e ligada a entidade do mesmo workspace.
- Não depender apenas de UUIDs presentes no caminho.
- URL assinada curta, emitida após autorização; nunca tornar o bucket público.
- A desactivação do módulo deve impedir novas operações de escrita, sem apagar automaticamente o histórico nem retirar o acesso legítimo aos registos existentes.

### Eliminação
- Sem UPDATE directo de metadados de evidência.
- Remoção física apenas por fluxo explícito e auditado, após verificar que o objecto não está referenciado.
- A eliminação de uma entidade não pode deixar objectos órfãos sem política de retenção e limpeza definida.
- Não apagar evidência ligada a avaliação, revisão ou evento histórico apenas para corrigir um registo; usar aditamento/retirada auditada.

## 4. Contrato de caminho

Proposta de caminho:

`{workspace_uuid}/{evidence_uuid}/{opaque_filename}`

- UUIDs em formato canónico.
- Nome opaco gerado pelo servidor; não incluir nomes de pessoas, NIF, email, nome de cliente ou título de tratamento.
- Bucket fixo na RPC; o cliente não escolhe o bucket.
- A autorização confirma sempre o workspace e a ligação relacional, não apenas o prefixo do caminho.

## 5. Metadados mínimos propostos

Tabela `compliance_evidence`:
- `id uuid`
- `workspace_id uuid not null`
- `storage_bucket text not null` com CHECK para o bucket dedicado
- `storage_path text not null` com unicidade por bucket
- `original_name text not null` (metadado privado; comprimento limitado)
- `mime_type text not null`
- `size_bytes bigint not null check (size_bytes > 0)`
- `checksum_sha256 text not null` (formato hexadecimal validado; origem do checksum explicitada)
- `caption text null` (sem dados pessoais desnecessários)
- `evidence_date date null` (data documental, distinta da data de upload)
- `created_by uuid not null`
- `created_at timestamptz not null`
- `withdrawn_at timestamptz null`, `withdrawn_by uuid null`, `withdrawal_reason text null`

As ligações a tratamentos, controlos, avaliações e acções devem usar FKs compostas por workspace. Não usar uma coluna polimórfica `entity_type/entity_id` sem integridade referencial. A decisão entre uma evidência ligada a uma única entidade ou várias relações tipadas fica pendente de validação do modelo F1.

## 6. Regras de integridade e segurança

- RLS activa e privilégios explícitos; nenhuma escrita directa por `anon` ou `authenticated`.
- RPCs transaccionais com actor derivado de `auth.uid()`, membership actual, capacidade e módulo verificados no servidor.
- Funções privilegiadas, se inevitáveis, em schema não exposto, `search_path = ''`, EXECUTE revogado de PUBLIC/anon e grants apenas necessários.
- Não confiar em MIME indicado pelo browser; validar assinatura/formato do ficheiro no servidor sempre que possível.
- O checksum tem de ser calculado/verificado por processo confiável; o valor enviado pelo cliente, isoladamente, não prova integridade.
- Definir limite de tamanho e allowlist MIME após validar os tipos de documentos realmente necessários ao MVP.
- Definir análise antimalware/quarentena antes de aceitar formatos activos ou executáveis; não prometer análise antivírus se não existir serviço configurado.
- Storage privado, sem URLs públicas permanentes.
- Logs e eventos não devem conter conteúdo do ficheiro nem dados pessoais desnecessários.

## 7. Decisões ainda necessárias

- [ ] Tipos de ficheiro aceites no MVP (PDF, JPEG, PNG, WebP e outros apenas se justificados).
- [ ] Limite máximo por ficheiro e limite por workspace.
- [ ] Evidência pode estar ligada a múltiplos alvos? Se sim, aprovar tabelas de ligação tipadas.
- [ ] Política de retenção por classe documental, suspensão por litígio/obrigação e eliminação verificável.
- [ ] Processo de validação de checksum e eventual inspecção antimalware.
- [ ] Quem pode retirar evidências e em que estados; preservar eventos e referências históricas.
- [ ] Regras de exportação e inclusão de ficheiros no dossiê F1c.

## 8. Testes obrigatórios antes de piloto

- Utilizador anónimo não lê nem escreve.
- Membro de workspace A não lê, substitui, elimina nem regista objecto de workspace B.
- Viewer não carrega, retira nem altera evidências.
- Editor sem capacidade de avaliação não altera decisões nem eventos.
- Membro removido perde acesso mesmo com URL antiga após expiração.
- Módulo inactivo bloqueia upload e registo; leitura histórica segue a política aprovada.
- Caminho com workspace correcto e entidade de outro workspace é rejeitado.
- MIME, extensão, tamanho e checksum inconsistentes são rejeitados.
- Upload sem linha de metadados não fica acessível como evidência.
- Evidência referenciada não é eliminada pelo fluxo de limpeza de órfãos.
- Falha entre upload e registo é recuperável sem expor ficheiro órfão.
- Eventos de retirada são append-only e preservam actor, motivo e timestamp.

## 9. Fora de âmbito

- Criar bucket ou tabela na Supabase remota.
- Activar Compliance, selector, rota ou UI.
- Upload de documentos reais em ambiente de demonstração.
- Prometer antivírus, certificação, conformidade ou retenção legal automática.

**Conclusão:** F1b estabelece os controlos necessários, mas não fecha a implementação. O DDL só deve ser escrito depois de aprovadas as decisões de tipo/tamanho, relações tipadas, retenção e tratamento de ficheiros.
