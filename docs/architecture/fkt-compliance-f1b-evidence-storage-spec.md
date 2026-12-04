# FKT Compliance — especificação F1b de evidências e Storage

**Estado:** proposta técnica para revisão; não é autorização de DDL, criação de bucket, migração, activação ou utilização de dados reais.
**Relaciona-se com:** #433, dicionário físico F1 e modelo lógico F0.

## 1. Princípios
- Bucket privado, sem URLs públicas nem listagem pública.
- workspace_id é a fronteira de segurança; o caminho do objecto não substitui autorização.
- Cada operação valida no servidor membership actual, papel Core, módulo activo e autorização funcional.
- Nome original do ficheiro não é usado como caminho nem identificador.
- Falhas de validação, autorização, verificação ou persistência falham em segurança; ficheiros não validados nunca ficam disponíveis.
- Minimizar dados pessoais; não anexar registos individuais de titulares nem documentos desnecessários.
- Evidências, referências e eventos não são apagados silenciosamente.

## 2. Metadados e relações (contrato proposto; não criar nesta fase)
A entidade `compliance_evidence` é do domínio Compliance. O registo deve incluir, no mínimo, `id`, `workspace_id`, `storage_bucket` fixo, `storage_path` único, nome original apenas como metadado privado opcional e limitado, MIME detectado, tamanho real, SHA-256 calculado por processo confiável, estado de validação, estado documental, actor e timestamps de upload/verificação/retirada. O checksum nunca é aceite como prova apenas por ter sido enviado pelo cliente.

As relações são tipadas e usam as tabelas próprias já previstas no modelo físico: `compliance_control_evidence`, `compliance_assessment_evidence` e `compliance_action_evidence`, sempre com FKs compostas que incluem `workspace_id`. Não criar uma coluna polimórfica `entity_type/entity_id`. Uma evidência pode ter várias ligações tipadas dentro do mesmo workspace. As entidades de intervenientes e as suas relações com tratamentos pertencem ao modelo `compliance_parties`, `compliance_treatment_parties` e `compliance_treatment_designations`; não duplicar essas tabelas nem confundir intervenientes com alvos de evidência.

A política de retenção por categoria continua por aprovar. Não introduzir prazos ou estados de revisão de retenção fictícios como se já existisse uma política operacional. Esta dependência bloqueia dados reais/piloto.

## 3. Caminho canónico
Formato único: `{workspace_uuid}/{evidence_uuid}`. Ambos os UUIDs são gerados/validados no servidor. Não incluir tipo/nome da entidade, nome original, nome de cliente, pessoa, NIF, email ou título de tratamento. Não aceitar caminhos arbitrários do cliente nem permitir overwrite. Uma substituição gera novo UUID, novo objecto e evento de retirada/ligação da evidência anterior. A autorização é sempre relacional e validada no servidor; o prefixo do caminho não é prova de autorização.

## 4. Upload e validação
1. RPC valida utilizador, workspace, papel, módulo activo, entidade de destino e quota.
2. Servidor cria registo pending e autorização limitada a um único caminho.
3. Upload para zona privada de quarentena; sem leitura pelos utilizadores.
4. Serviço confiável valida tamanho real, assinatura/magic bytes e MIME detectado; não confiar em extensão ou Content-Type do browser.
5. Não existe evidência de serviço antimalware integrado nos fluxos Inspect/Perito auditados. Até existir serviço operacional comprovado, não declarar análise antivírus. Se a política de segurança exigir inspecção e esta estiver indisponível, manter em quarentena e não disponibilizar o ficheiro.
6. Calcular SHA-256 no servidor e confirmar tamanho/conteúdo.
7. RPC finaliza apenas após validação, regista evento e muda para available.
8. Falhas ficam rejeitadas/em quarentena, sem URL de leitura.

### Tipos e limites
Proposta inicial para o MVP: PDF, JPEG e PNG, até 10 MiB por ficheiro. É uma proposta baseada nos limites e formatos observados nos fluxos Inspect/Perito existentes, não uma capacidade já implementada no Compliance nem autorização para aceitar ficheiros reais. Antes do DDL, confirmar o limite no bucket, a validação efectiva de bytes/MIME e o tratamento de ficheiros malformados. SVG, HTML, executáveis, scripts, arquivos e formatos Office ficam excluídos por defeito. Quota por workspace e número máximo de ficheiros continuam por definir.

## 5. Leitura
- Bucket sempre privado; sem listagem de objectos pelo cliente e sem acesso anon.
- RPC verifica membership, papel, módulo activo, estado available e ligação ao workspace.
- URL assinada curta; proposta inicial de máximo 300 segundos. Nunca persistir URLs assinadas.
- Registar emissão de URL assinada com actor, evidência, workspace e timestamp.
- Revogação de membership ou desactivação bloqueia novas autorizações; URLs já emitidas podem manter-se válidas até expirar.

## 6. RLS, grants e Storage
- RLS activa na tabela de metadados; authenticated apenas SELECT filtrado; sem INSERT/UPDATE/DELETE directos.
- Escrita por RPC transaccional SECURITY DEFINER, SET search_path = '', actor de auth.uid(); EXECUTE revogado a PUBLIC e anon.
- Policies Storage verificam bucket privado, prefixo/workspace e helper de autorização. Prefixo não é prova suficiente.
- Testar leitura, upload, overwrite, move e delete cruzando dois workspaces.

## 7. Retenção, arquivo e eliminação
Decisão F0 D6: não definir prazos universais. O RGPD exige conservação limitada ao necessário e informação sobre o prazo ou critérios usados para o determinar (artigos 5.º, n.º 1, alínea e), e 13.º, n.º 2, alínea a)); o apagamento tem excepções e não é uma operação automática em todos os casos (artigo 17.º). Fonte: https://eur-lex.europa.eu/eli/reg/2016/679/oj?locale=pt. A ausência de prazo aprovado não autoriza conservação ilimitada; é uma dependência bloqueante antes de dados reais/piloto.

Contrato mínimo de retenção a suportar, sem presumir valores:
- Política versionada por categoria documental e finalidade, com fundamento/critério, responsável pela aprovação, data de aprovação e estado.
- Em cada evidência: categoria, versão da política aplicada e evento de início da contagem; guardar prazo ou critério de cálculo, nunca um número universal imposto pelo produto.
- Se o critério depender de evento futuro, guardar o evento e a data em que ocorreu; não calcular vencimento antes de existir esse facto.
- Suspensão (`legal_hold`) com motivo, actor, data de início e fim/levantamento; a suspensão impede eliminação automática.
- Revisão periódica com decisão registada: manter, arquivar, anonimizar quando aplicável ou eliminar, sempre com fundamento e actor.
- No MVP inicial, suportar apenas arquivo/indisponibilização lógica com evento auditável; não disponibilizar eliminação definitiva por utilizadores nem rotina automática.
- Uma futura eliminação física exige política aprovada, operação privilegiada idempotente, verificação de obrigações/litígios, registo do resultado e tratamento de backups.
- Não declarar eliminação completa sem conhecer os ciclos reais de backup e o prazo de expiração das cópias.

## 8. Testes obrigatórios
- Workspace A não lê, lista, substitui, move ou elimina objectos de B.
- Sem membership, viewer sem capacidade ou membro removido não cria/lê evidências.
- Módulo inactivo bloqueia preparação, finalização e novas leituras.
- MIME falso, extensão enganadora, magic bytes inválidos, ficheiro vazio, tamanho excessivo e checksum divergente são rejeitados.
- Quarentena, rejeitado ou scan indisponível nunca recebe URL.
- Caminho arbitrário, overwrite e associação a entidade de outro workspace são rejeitados.
- URLs não são persistidas e expiram no limite configurado.
- Arquivo lógico é auditável e não apaga o objecto; qualquer futura eliminação é bloqueada até política aprovada.
- Testes com sessões autenticadas e Storage reais em CI/staging isolado, sem dados pessoais reais.

## 9. Portas antes do DDL
- [ ] Inventariar upload/download e policies Storage existentes.
- [ ] Decidir e comprovar serviço de inspecção/antimalware; até lá, documentar explicitamente a ausência e manter fail-closed quando a inspecção for requisito.
- [ ] Aprovar a proposta inicial PDF/JPEG/PNG até 10 MiB e validar allowlist MIME/magic bytes e limites no pipeline real.
- [ ] Aprovar políticas versionadas por categoria/finalidade, critérios e eventos de início, suspensão legal, revisão, arquivo, eliminação e ciclo de vida de backups.
- [ ] Definir ligações permitidas e permissões.
- [ ] Mapear testes Storage para SEC-01 a SEC-26 e acrescentar casos em falta.
- [ ] Obter revisão profissional antes de dados reais/piloto.
- [ ] Só depois aprovar migração local e pgTAP; qualquer alteração remota exige autorização separada.

**Conclusão:** esta especificação define o desenho a validar; não prova que o pipeline actual o suporta. O caminho canónico é `{workspace_uuid}/{evidence_uuid}` e as relações de evidência são tipadas. A proposta inicial é PDF/JPEG/PNG até 10 MiB, sem alegação de antimalware. Retenção e inspecção segura continuam bloqueios. Não criar bucket, tabela, policy ou migração enquanto as portas estiverem abertas.