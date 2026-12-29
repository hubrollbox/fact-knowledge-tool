# FKT Compliance — contrato F1b de evidências e Storage

**Estado:** proposta técnica para revisão; não é migração, configuração de bucket ou autorização de publicação. A decisão inicial deste documento sobre um bucket dedicado foi identificada como incompatível com a arquitectura transversal do Cofre e fica substituída pela reconciliação abaixo.  
**Dependência:** dicionário físico F1 e auditoria read-only da Supabase de 04/12/2026.  
**Objectivo:** definir o contrato de ficheiros privados antes de criar `compliance_evidence` ou um bucket.

## 0. Reconciliação obrigatória com o FKT Cofre — 29/12/2026

O documento `docs/architecture/fkt-core-document-vault.md` define o FKT Core como proprietário do modelo documental canónico: `private.fkt_documents`, `private.fkt_document_versions` e `private.fkt_document_events`. Os módulos devem conservar o seu domínio e associar documentos por adaptadores tipados, sem duplicar o ciclo de vida documental.

**Decisão de direcção:** FKT Conformidade integra evidências no Cofre. A proposta antiga deste documento de criar o bucket dedicado `fkt-compliance-evidence` não deve ser implementada. Não criar bucket, identidade documental, versionamento, scanner, eventos ou fluxo de leitura/descarga paralelo para Compliance.

O domínio Compliance pode manter `compliance_evidence` como registo de contexto/classificação da evidência e as relações tipadas `compliance_control_evidence`, `compliance_assessment_evidence` e `compliance_action_evidence`, desde que referenciem a identidade documental canónica do Cofre com FKs compostas e sem duplicar metadados que já pertençam ao Core. O adaptador deve validar no servidor workspace, módulo, membership, papel/capacidade, alvo e operação. A autorização do Cofre não substitui a autorização do domínio.

O contrato físico exacto — incluindo se a ligação guarda apenas `document_id` ou também a versão exacta consultada — permanece por fechar com o modelo de dados do Cofre. Uma avaliação tem de preservar a versão documental efectivamente considerada, sem tornar mutável o histórico. Não avançar para DDL até esta decisão estar documentada e testada.

O estado parcial do Cofre, incluindo scanner, upload, leitura/descarga e integrações, mantém os gates de #568 e #571. A existência das tabelas centrais não prova que todos os fluxos estejam operacionais.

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

Formato canónico acordado:

`{workspace_uuid}/{evidence_uuid}`

- UUIDs em formato canónico, gerados/validados no servidor.
- Não incluir nome original, nome opaco adicional, nomes de pessoas, NIF, email, nome de cliente ou título de tratamento.
- Bucket fixo na RPC; o cliente não escolhe o bucket.
- A autorização confirma sempre o workspace e a ligação relacional tipada, não apenas o prefixo do caminho.
- Sem overwrite: substituir um documento cria nova evidência com novo UUID; a anterior é retirada por evento auditável.

## 5. Metadados mínimos propostos

Tabela `compliance_evidence`:
- `id uuid`
- `workspace_id uuid not null`
- `storage_bucket text not null` com CHECK para o bucket dedicado
- `storage_path text not null` com unicidade por bucket
- `original_name text null` (metadado privado opcional, comprimento limitado; nunca usado no caminho)
- `mime_type text not null` (detectado no servidor)
- `size_bytes bigint not null check (size_bytes > 0)` (tamanho real medido no servidor)
- `checksum_sha256 text not null` (calculado/verificado por processo confiável; nunca aceite apenas a declaração do cliente)
- estado de validação/inspecção e estado documental, com transições auditáveis
- `caption text null` (sem dados pessoais desnecessários)
- `evidence_date date null` (data documental, distinta da data de upload)
- `created_by uuid not null`
- `created_at timestamptz not null`
- `withdrawn_at timestamptz null`, `withdrawn_by uuid null`, `withdrawal_reason text null`

As ligações são múltiplas e tipadas, usando `compliance_control_evidence`, `compliance_assessment_evidence` e `compliance_action_evidence`, com FKs compostas por workspace, conforme o modelo lógico F0. Não usar uma coluna polimórfica `entity_type/entity_id`. Uma evidência pode estar ligada a vários alvos no mesmo workspace. As entidades externas e relações com actividades são modeladas separadamente por `compliance_parties`, `compliance_treatment_parties` e `compliance_treatment_designations`; não criar tabelas paralelas.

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

- [ ] Aprovar formalmente a proposta inicial de PDF, JPEG e PNG até 10 MiB por ficheiro; validar no servidor a assinatura/MIME e confirmar que o limite é aplicado no bucket e no fluxo de upload.
- [ ] Definir quota por workspace e número máximo de ficheiros.
- [x] Relações múltiplas: usar as tabelas de ligação tipadas já previstas no modelo F0 (`compliance_control_evidence`, `compliance_assessment_evidence`, `compliance_action_evidence`); não usar associação polimórfica.
- [ ] Política de retenção versionada por categoria documental e finalidade, com critério/prazo aprovado, evento inicial, responsável e data de aprovação; não fixar prazos universais.
- [ ] Suspensão de eliminação (`legal_hold`) com motivo, actor, início e levantamento; revisão periódica com decisão e fundamento.
- [ ] Definir arquivo, anonimização quando aplicável, eliminação física idempotente e ciclo de vida dos backups; bloqueia dados reais/piloto.
- [ ] Processo confiável de checksum e inspecção. Não existe evidência de antimalware integrado nos fluxos existentes; não afirmar que existe.
- [ ] Quem pode retirar evidências e em que estados; preservar eventos e referências históricas.
- [ ] Regras de exportação e inclusão de ficheiros no dossiê F1c.

## 8. Contrato de retenção (sem prazos universais)

O RGPD exige limitação da conservação ao período necessário e que o responsável informe o prazo ou, quando não seja possível, os critérios usados para o determinar (artigos 5.º, n.º 1, alínea e), e 13.º, n.º 2, alínea a)). O direito ao apagamento tem condições e excepções (artigo 17.º). Fonte oficial: https://eur-lex.europa.eu/eli/reg/2016/679/oj?locale=pt.

O produto não deve impor um número de dias/anos comum a todas as evidências. Antes de dados reais/piloto, cada workspace tem de ter uma política aprovada por categoria documental e finalidade, com:
- `retention_category` e `retention_policy_version_id` aplicados à evidência;
- prazo ou critério de conservação documentado, fundamento e responsável pela aprovação;
- `retention_trigger_type` e `retention_trigger_at` (evento/data que inicia a contagem); o vencimento só é calculado quando o evento existir e a regra for determinável;
- estado de revisão e próxima data de revisão, quando aplicável;
- suspensão (`legal_hold`) com motivo, actor, início e levantamento; enquanto activa, bloqueia eliminação automática;
- decisão de destino: manter, arquivar, anonimizar quando tecnicamente e juridicamente aplicável, ou eliminar, com motivo, actor e timestamp;
- regra de eliminação dos objectos e prazo/ciclo de expiração das cópias de backup.

A política deve ser versionada e alterações não podem reescrever retroactivamente a política aplicada a evidências existentes sem evento e justificação. O MVP inicial limita-se a arquivo/indisponibilização lógica auditável. Não disponibilizar eliminação definitiva nem rotina automática até a política, as excepções e os backups estarem implementados e validados.

## 9. Testes obrigatórios antes de piloto

- Utilizador anónimo não lê nem escreve.
- Membro de workspace A não lê, substitui, elimina nem regista objecto de workspace B.
- Viewer não carrega, retira nem altera evidências.
- Editor sem capacidade de avaliação não altera decisões nem eventos.
- Membro removido perde acesso mesmo com URL antiga após expiração.
- Módulo inactivo bloqueia novos uploads e registos. A leitura de evidências históricas exige membership actual, autorização relacional e estado documental permitido; não deve ser revogada automaticamente apenas por desactivação do módulo, salvo decisão de acesso documentada.
- Caminho com workspace correcto e entidade de outro workspace é rejeitado.
- MIME, extensão, tamanho e checksum inconsistentes são rejeitados.
- Upload sem linha de metadados não fica acessível como evidência.
- Evidência referenciada não é eliminada pelo fluxo de limpeza de órfãos.
- Falha entre upload e registo é recuperável sem expor ficheiro órfão.
- Eventos de retirada são append-only e preservam actor, motivo e timestamp.

## 10. Fora de âmbito

- Criar bucket ou tabela na Supabase remota.
- Activar Compliance, selector, rota ou UI.
- Upload de documentos reais em ambiente de demonstração.
- Prometer antivírus, certificação, conformidade ou retenção legal automática.

**Conclusão:** F1b estabelece os controlos necessários, mas não fecha a implementação. O caminho é `{workspace_uuid}/{evidence_uuid}`; as relações são múltiplas e tipadas; a proposta inicial é PDF/JPEG/PNG até 10 MiB. Não há antimalware comprovado. O DDL só deve ser escrito depois de aprovadas a política de retenção, quota, validação efectiva dos ficheiros e estratégia de inspecção/quarentena.
