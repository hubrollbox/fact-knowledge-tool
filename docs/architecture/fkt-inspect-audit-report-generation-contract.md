# FKT Inspect — contrato de geração de relatórios PDF

**Registo histórico de 04/12/2026:** nessa data a migration ainda não constava do histórico remoto e a Edge Function `generate-inspect-audit-report` estava na versão 1.

**Estado actual verificado em 13/12/2026:** a migration `20261203171000_fkt_inspect_immutable_audit_pdf_reports` consta como aplicada na Supabase oficial. `generate-inspect-audit-report` está ACTIVE v20 e `download-inspect-audit-report` ACTIVE v11, ambas com JWT obrigatório. `InspectAudits.tsx` invoca a geração e chama a função de descarga separada. A geração devolve apenas metadados; a descarga revalida autorização, confirma dimensão/SHA-256 e transmite os bytes, sem URL Storage reutilizável. A validação autenticada/browser ponta a ponta continua pendente.

## 1. Objectivo e unidade documental

O relatório PDF é um artefacto documental de uma submissão concreta de auditoria. A unidade de origem é sempre `inspect_audit_submissions.id`, nunca o estado vivo da auditoria.

- A submissão original gera o relatório da versão original.
- Cada adenda gera, se solicitado, um novo relatório ligado à submissão dessa adenda.
- O relatório anterior não é substituído nem reescrito.
- A emissão do PDF não altera auditoria, resultados, medições, evidências, submissões ou adendas.
- Uma nova versão do gerador pode emitir um novo artefacto, com versão própria, sem apagar o anterior.

## 2. Conteúdo e fonte

A geração recebe o snapshot através de `inspect_get_audit_submission_report_payload(uuid)`. A RPC:

1. exige sessão autenticada;
2. valida owner ou atribuição activa à auditoria (auditor, reviewer ou observer);
3. só permite auditorias submetidas/fechadas;
4. recalcula SHA-256 no PostgreSQL e compara-o com `snapshot_hash`;
5. devolve o snapshot exacto e os metadados da submissão.

Para snapshots originais, o conteúdo está na raiz. Para snapshots de adenda, o conteúdo efectivo está em `effective_snapshot`; os metadados e itens da adenda permanecem na raiz.

O gerador não consulta dados operacionais vivos para preencher o relatório. Isto evita que uma alteração posterior reescreva retrospectivamente o documento. O PDF v1 inclui:
- título, âmbito e identificadores da auditoria/submissão;
- número e tipo da submissão, data e hash SHA-256;
- modelo de auditoria e versão disponíveis no snapshot;
- identificação do operador que esteja efectivamente registada no snapshot;
- critérios, secções, resultados, observações, justificações e referências;
- medições e limites/regras registados no snapshot;
- metadados das evidências;
- esclarecimentos e, no caso de adenda, motivo global, submissão anterior e itens de alteração;
- limites de interpretação e aviso de não certificação.

### Limitações explícitas da versão 1

- O snapshot actual não contém nome nem morada do estabelecimento; o relatório apresenta a referência UUID e declara a ausência desses dados, em vez de ir buscar valores actuais.
- Os ficheiros de evidência não são incorporados no PDF; são listados apenas os metadados existentes no snapshot.
- Não inclui NC/acções correctivas que não estejam no snapshot da submissão.
- Não inclui assinatura electrónica, selo temporal qualificado, certificação ou parecer legal.
- Não declara conformidade HACCP nem substitui operador alimentar, profissional competente ou autoridade.

Estas limitações não devem ser ocultadas por copy comercial.

## 3. Persistência e integridade

A tabela `inspect_reports` regista:
- organização, estabelecimento e auditoria;
- FK composta para a submissão concreta;
- bucket e caminho Storage;
- SHA-256 do PDF, MIME e tamanho;
- versão do gerador;
- actor e instante de emissão.

A unicidade `(submission_id, generator_version)` torna a geração idempotente por submissão/versão. Os registos são append-only: sem UPDATE/DELETE concedidos ao cliente e com trigger de imutabilidade.

O bucket `inspect-relatorios` é privado. O cliente não recebe acesso directo ao objecto Storage. A Edge Function:
1. autentica o utilizador;
2. obtém o payload por RPC autenticada;
3. reutiliza o artefacto existente ou gera o PDF no servidor;
4. calcula SHA-256 do PDF;
5. carrega o ficheiro no bucket privado;
6. regista o artefacto pela RPC autenticada;
7. volta a descarregar e verificar o hash do objecto antes de confirmar a emissão;
8. devolve apenas os metadados do relatório, nunca um URL Storage reutilizável;
9. a Edge Function `download-inspect-audit-report` volta a autenticar o utilizador e chama `inspect_get_audit_submission_report_payload(uuid)` em cada descarga;
10. só depois da autorização actual ser confirmada, descarrega o objecto com service role, verifica tamanho e SHA-256 e transmite o PDF directamente na resposta, com cache desactivada.

A autorização é reavaliada no momento de cada descarga. A revogação de uma atribuição bloqueia pedidos subsequentes, sem depender de um TTL de URL assinado. URLs assinados emitidos por versões anteriores podem manter-se válidos até ao fim do TTL que tinham na emissão; o fluxo actual não emite URLs Storage reutilizáveis e as duas Edge Functions já estão publicadas e ligadas à interface.

## 4. Autorização

A interface inicial apresenta a cadeia e a acção de relatório a owner, de acordo com o acesso actual à cadeia de metadados. O backend aceita owner ou utilizador com atribuição activa à auditoria nos papéis auditor, reviewer ou observer.

A autorização é validada na BD/RPC e na Edge Function, nunca apenas na interface. Não existe acesso anónimo nem bucket público. A leitura da tabela de relatórios é limitada a owner e utilizadores com atribuição activa.

## 5. Versão e apresentação

- Versão inicial do gerador: `inspect-audit-pdf-v1`.
- Formato: PDF A4, várias páginas, língua portuguesa.
- Nome de download: `FKT-Inspect-auditoria-{número}.pdf`.
- O PDF identifica claramente o número da submissão e, nas adendas, a submissão anterior.
- Os textos longos devem quebrar entre linhas e páginas; não truncar observações ou justificações silenciosamente.
- Os caracteres portugueses devem ser preservados.

Uma alteração de estrutura, conteúdo ou paginação que mude o artefacto exige nova versão do gerador; não substituir um PDF emitido.

## 6. Testes obrigatórios

1. Só uma submissão submetida/fechada pode gerar relatório.
2. Snapshot com hash divergente é recusado.
3. Utilizador sem atribuição nem papel owner não consegue obter payload nem URL.
4. Auditoria A não permite aceder a relatório da organização B.
5. O relatório fica ligado à submissão exacta, incluindo adendas.
6. A geração repetida para a mesma submissão/versão reutiliza o mesmo artefacto.
7. Não existem INSERT/UPDATE/DELETE directos de `authenticated` na tabela.
8. O objecto Storage é privado e não pode ser descarregado directamente pelo cliente.
9. Cada descarga revalida a atribuição actual e verifica o hash antes de transmitir o PDF.
10. Um auditor cuja atribuição foi revogada recebe 403 numa nova tentativa de descarga.
10. Uma nova adenda não altera o PDF anterior.
11. Snapshot v1 e v2 são renderizados sem consultar dados vivos.
12. Testar caracteres portugueses, texto longo e paginação multi-página.
13. Confirmar que notas internas e paths Storage nunca aparecem no PDF.

## 7. Sequência de publicação

1. PR #446 integrada na main; CI, Database Tests e type-check Deno passaram.
2. Aplicar a migração à Supabase única, apenas com autorização explícita.
3. As Edge Functions de geração e descarga exigem JWT; confirmar que ambas estão publicadas com o código da main antes de as considerar validadas.
4. Validar com contas reais owner e auditor/reviewer atribuídos, incluindo utilizador sem atribuição.
5. Confirmar download, hash, privacidade do bucket e isolamento entre organizações.
6. Só depois marcar o PDF como funcionalidade disponível.

A presença do código no repositório, por si só, não prova que a migração ou Edge Function estejam aplicadas na Supabase remota.
