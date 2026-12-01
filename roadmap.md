# Harmonização da experiência FKT

- [x] Uniformizar contentores e espaços no layout autenticado, sem alterar o núcleo.
- [x] Aplicar cabeçalhos comuns às páginas dos módulos e às páginas de gestão, preservando os relatórios de impressão.
- [x] Uniformizar navegação pública e identidade neutra; preservar os novos acessos à Gestão e aos atalhos Works.
- [x] Consolidar avisos em Sonner e substituir controlos isolados na Ajuda e Suporte.
- [x] Executar os testes existentes e os testes de compatibilidade dos avisos (58 testes passaram).
- [x] Verificar Privacidade → Início → Entrar em computador e telemóvel, sem erros de execução ou transbordo horizontal.
- [ ] Corrigir a importação duplicada no Resumo do núcleo — aguarda autorização explícita para a exceção à imutabilidade.
- [ ] Resolver os erros anteriores da consola global — as operações não existem no Supabase ligado e exigem implantação das migrações, fora desta alteração de apresentação.
- [ ] Verificar páginas autenticadas com dados reais — indisponível nesta sessão devido à ligação Supabase externa não gerida.

# FKT Works — Orçamentação e controlo financeiro

A sequência aprovada está detalhada em `docs/architecture/fkt-works-budgeting.md` e nas issues #135–#139.

- [ ] #135 Modelo de dados de orçamentos, linhas e versões.
- [ ] #136 Criação, edição e exportação de orçamentos simples e detalhados.
- [ ] #137 Importação Excel/PDF com pré-visualização e validação humana.
- [ ] #138 Aprovação, estados e histórico imutável.
- [ ] #139 Medições, trabalhos executados e controlo de desvios.

A página pública de preços e regras de utilização está acompanhada pela issue #140. Os preços e limites comerciais permanecem por validar; não publicar valores hipotéticos como preços finais.
