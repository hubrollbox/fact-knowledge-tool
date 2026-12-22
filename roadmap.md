# Harmonização da experiência FKT

## Consolidação FKT 1.0 — sequência aprovada
- [ ] P1: página de erro para módulos inexistentes, sitemap de páginas públicas, robots, typecheck e CI; verificar navegação e testes.
- [ ] Confirmar Deep Security Scan e verificar migrations, RPCs e RLS no projecto ligado, apenas por leitura.
- [ ] Validar medições ponta a ponta com Empreiteiro e Fiscal: permissões, rastreabilidade, aprovação/rejeição fundamentada e Auto A4.
- [ ] Implementar Registo de Campo online-first apenas depois da validação de medições e da disponibilidade das RPCs de acesso dedicado; não reutilizar a fila offline mutável.
- [ ] Fechar checklist Works apenas com evidência de aceitação.
- [ ] Actualizar README e manual com resultados e limitações reais.

## Fase 1 — estabilização após alterações recentes
- [x] Confirmar os erros na main disponível: seis diagnósticos em quatro ficheiros, reproduzidos pela verificação automática.
- [x] Corrigir exclusivamente as incompatibilidades de compilação: 120 testes aprovados; medições novamente verificadas (13 testes); compilação automática `build OK` em 04-12-2026 às 00:09:32 UTC.
- [ ] Integrar por PR — depende de acesso ao fluxo de PR do repositório.

- [x] Uniformizar contentores e espaços no layout autenticado, sem alterar o núcleo.
- [x] Aplicar cabeçalhos comuns às páginas dos módulos e às páginas de gestão, preservando os relatórios de impressão.
- [x] Uniformizar navegação pública e identidade neutra; preservar os novos acessos à Gestão e aos atalhos Works.
- [x] Consolidar avisos em Sonner e substituir controlos isolados na Ajuda e Suporte.
- [x] Executar os testes existentes e os testes de compatibilidade dos avisos (83 testes passaram na última verificação).
- [x] Verificar Privacidade → Início → Entrar em computador e telemóvel, sem erros de execução ou transbordo horizontal.
- [x] Corrigir apenas a importação duplicada no Resumo do núcleo — exceção autorizada pelo utilizador, sem outras alterações ao núcleo.
- [x] Confirmar que os erros anteriores da consola global já não aparecem na última verificação automática.
- [x] Corrigir incompatibilidades de apresentação dos anexos Inspect identificadas na última verificação.
- [ ] Verificar páginas autenticadas com dados reais — indisponível nesta sessão devido à ligação Supabase externa não gerida.

# FKT Obras — Orçamentação e controlo financeiro

A sequência aprovada está detalhada em `docs/architecture/fkt-works-budgeting.md` e nas issues #135–#139.

- [ ] #135 Modelo de dados de orçamentos, linhas e versões.
- [ ] #136 Criação, edição e exportação de orçamentos simples e detalhados.
- [ ] #137 Importação Excel/PDF com pré-visualização e validação humana.
- [ ] #138 Aprovação, estados e histórico imutável.
- [ ] #139 Medições, trabalhos executados e controlo de desvios.

## Entrega #139
- [ ] Ligar medições e execução separadamente às operações existentes, com perfis profissionais.
- [ ] Calcular acumulados aprovados/confirmados por versão contratual e desvios quantitativos.
- [ ] Disponibilizar auto de medição A4 com estado, proveniência e histórico.
- [ ] Testar cálculos, submissão e decisão; verificar computador e telemóvel.
- [ ] Demonstrar com empreiteiro e fiscal reais — depende de sessões autorizadas disponíveis.

A página pública de preços e regras de utilização está acompanhada pela issue #140. Os preços e limites comerciais permanecem por validar; não publicar valores hipotéticos como preços finais.

## Checklist #140 — Passo 1
- [x] Confirmar que a página corresponde à orientação aprovada em `docs/product/FKT-MODELO-COMERCIAL.md`, sem alterar o conteúdo comercial.
- [x] Reproduzir as três falhas anteriores e actualizar os testes, preservando as garantias de ausência de preços definitivos, informação pré-contratual, aceitação antes de cobrança e ligações institucionais.
- [x] Verificar a suite completa: 145/145 testes em 29 ficheiros, em 06-12-2026; evidência reproduzível com `bunx vitest run --maxWorkers=2`.
- [x] Verificar em telemóvel `/precos`, abertura da FAQ de preços e navegação para `/modulos`; compilação automática `build OK` às 12:59:39 UTC.

Este checklist fecha apenas o Passo 1 da issue #140, não a definição comercial pendente nem os achados de segurança.


# FKT Finance — checklist da entrega Core V1

**Referência:** PR #899 integrada em `main`. Finance é parte integrante do Core, sem módulo, subscrição ou activação próprios. Em 15-12-2026, a implantação Vercel de produção está `READY` no commit `e361068` (que inclui o merge da PR #899), a fundação e a RPC de capacidades estão aplicadas na Supabase oficial e foram confirmadas por consulta read-only; a migration de FAQ continua por aplicar e a validação autenticada em browser permanece pendente.

- [x] Definir Finance como capacidade transversal do Core, sob responsabilidade do Owner.
- [x] Integrar Finance na navegação e criar a rota `/finance`; manter redireccionamento da rota legada.
- [x] Implementar a fundação de contas, activos, compromissos, movimentos e transferências internas.
- [x] Implementar isolamento por workspace, RLS e concessões explícitas de capacidades Finance.
- [x] Criar RPC segura para o Owner consultar concessões activas sem expor a tabela privada.
- [x] Disponibilizar na página Finance a gestão de capacidades dos membros (consulta, contas, compromissos e movimentos/transferências), com concessão e revogação.
- [x] Actualizar os tipos Supabase e o Manual de Utilizador para a gestão de acessos Finance.
- [x] Alinhar a autorização Finance com o gate global de conta: pending/approved podem aceder segundo as permissões; rejected fica bloqueado.
- [x] Documentar limites da entrega, incluindo ausência de importação/reconciliação bancária, Open Banking, pagamentos, emissão fiscal e migração de dados locais.
- [x] Actualizar o catálogo funcional do Core e a arquitectura Finance.
- [x] Actualizar o Manual de Utilizador com o Finance e os seus limites.
- [x] Actualizar a orientação editorial de Ajuda e Suporte e identificar Finance como categoria de FAQ do Core.
- [x] Preparar migration idempotente com 11 FAQ Finance sob `module = 'core'`, categoria «Finanças».
- [ ] Aplicar a migration de FAQ Finance à Supabase oficial, após revisão do conteúdo duplicado detectado numa resposta; confirmar 11 registos publicados.
- [x] GitHub CI da aplicação passou no commit `8d67c1a`; a suite Supabase/pgTAP passou no mesmo commit após aplicar localmente todas as migrations, incluindo as 11 FAQ Finance (2.459 testes, incluindo 33 verificações Finance).
- [ ] Resolver/aguardar o check Vercel: o estado reportado é `build-rate-limit`, não uma falha de compilação confirmada.
- [ ] Confirmar CI/pgTAP após a nova RPC de listagem e a interface de concessões.
- [ ] Validar em browser autenticado os percursos de Owner e membro delegado, incluindo bloqueios e estados de erro.
- [ ] Rever a documentação/FAQ depois da validação funcional e só então preencher datas de revisão editorial.
- [x] Confirmar por consulta read-only a aplicação remota da fundação e da RPC de capacidades; a migration de FAQ é uma operação separada e continua pendente de autorização explícita.
- [ ] Decidir separadamente se e como os dados legados da Tesouraria local devem ser exportados/migrados; não assumir migração automática.

**Estado:** PR #899 integrada em `main`; fundação e RPC de capacidades aplicadas e verificadas na Supabase oficial. A FAQ Finance não está publicada (migration não aplicada). Finance V1 continua sem validação funcional autenticada em browser. O check Vercel foi reportado com `build-rate-limit`; confirmar o estado actual antes de considerar a CI concluída.
