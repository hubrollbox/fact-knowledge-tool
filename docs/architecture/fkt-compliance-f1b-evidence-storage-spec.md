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

## 2. Metadados propostos (não criar nesta fase)
Tabela privada compliance_evidence: id UUID; workspace_id UUID; object_path único; original_filename opcional e sanitizado; media_type detectado no servidor; file_size_bytes > 0; checksum_sha256 calculado no servidor; scan_status pending | clean | rejected | unavailable; evidence_status draft | available | archived; uploaded_by, uploaded_at, verified_at, verified_by; retention_category e retention_review_at.

As ligações a tratamentos, controlos, avaliações, lacunas e acções são explícitas e validadas por workspace. Uma evidência pode ter várias ligações, nunca entre workspaces. Alterações geram eventos auditáveis.

## 3. Caminhos
Formato proposto: {workspace_uuid}/{entity_type}/{entity_uuid}/{evidence_uuid}. UUIDs gerados no servidor; sem nomes de clientes, pessoas, tratamentos ou ficheiros. Não aceitar caminhos arbitrários do cliente nem permitir overwrite. Cada nova versão é novo objecto e nova referência.

## 4. Upload e validação
1. RPC valida utilizador, workspace, papel, módulo activo, entidade de destino e quota.
2. Servidor cria registo pending e autorização limitada a um único caminho.
3. Upload para zona privada de quarentena; sem leitura pelos utilizadores.
4. Serviço confiável valida tamanho real, assinatura/magic bytes e MIME detectado; não confiar em extensão ou Content-Type do browser.
5. Executar antimalware quando existir serviço operacional comprovado. Se a análise for obrigatória e estiver indisponível, manter em quarentena.
6. Calcular SHA-256 no servidor e confirmar tamanho/conteúdo.
7. RPC finaliza apenas após validação, regista evento e muda para available.
8. Falhas ficam rejeitadas/em quarentena, sem URL de leitura.

### Tipos e limites
Não fechar allowlist antes de inventariar formatos necessários e capacidades do scanner. PDF, JPEG e PNG são apenas candidatos iniciais. SVG, HTML, executáveis, scripts, arquivos e formatos Office não devem ser aceites por defeito. A allowlist MIME + magic bytes tem de ser testada.
Definir tamanho máximo, número de ficheiros, quota por workspace e dimensões máximas após medir o pipeline existente. Não inventar limites sem evidência. Validar no servidor e nas policies, não apenas no formulário.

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
Decisão F0 D6: não definir prazos universais nem disponibilizar eliminação definitiva no MVP inicial. A ausência de prazo aprovado não autoriza conservação ilimitada; é uma dependência bloqueante antes de dados reais/piloto.
- Antes de dados reais, aprovar retenção por categoria documental, finalidade, fundamento, evento inicial, suspensão, revisão e responsável.
- No MVP inicial, suportar apenas arquivo/indisponibilização lógica com evento auditável; não disponibilizar eliminação definitiva por utilizadores nem rotina automática.
- Uma futura eliminação física exige política aprovada, operação privilegiada idempotente, verificação de obrigações/litígios, registo de resultado e tratamento de backups.
- Não declarar eliminação completa sem conhecer os ciclos reais de backup.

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
- [ ] Confirmar antimalware e comportamento fail-closed.
- [ ] Fechar allowlist MIME/magic bytes e limites com base em formatos e capacidade medida.
- [ ] Aprovar retenção por categoria, backups, arquivo e eliminação.
- [ ] Definir ligações permitidas e permissões.
- [ ] Mapear testes Storage para SEC-01 a SEC-26 e acrescentar casos em falta.
- [ ] Obter revisão profissional antes de dados reais/piloto.
- [ ] Só depois aprovar migração local e pgTAP; qualquer alteração remota exige autorização separada.

**Conclusão:** esta especificação define o desenho a validar; não prova que o pipeline actual o suporta. Não criar bucket, tabela, policy ou migração enquanto as portas estiverem abertas.