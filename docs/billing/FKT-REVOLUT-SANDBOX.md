# FKT — Integração Revolut (Sandbox)

## Estado

A integração está em desenvolvimento e deve ser testada exclusivamente em Sandbox.

- O helper bloqueia qualquer chamada com `REVOLUT_ENVIRONMENT=production` através de `REVOLUT_PRODUCTION_DISABLED`.
- Não publicar as Edge Functions nem aplicar a migração candidata à base remota antes da reconciliação do ledger e validação.
- Não activar cobrança real.
- Não criar variações de plano na Revolut até a matriz de preços e fiscalidade estar operacionalmente fechada.

## Configuração de servidor

Configurar apenas como secrets/variáveis de ambiente das Edge Functions, nunca no frontend:

| Nome | Finalidade |
|---|---|
| `REVOLUT_ENVIRONMENT` | Deve ser `sandbox`. |
| `REVOLUT_API_KEY` | Chave Merchant API Sandbox. |
| `REVOLUT_WEBHOOK_SIGNING_SECRET` | Segredo de assinatura do webhook Sandbox. |
| `REVOLUT_WEBHOOK_SIGNING_SECRETS` | Opcional; lista separada por vírgulas para rotação de segredos. Se definido, substitui o segredo singular. |
| `FKT_APP_URL` | URL HTTPS do FKT usada no retorno do checkout. |
| `REVOLUT_PLAN_VARIATION_SOLO_MONTHLY` | UUID da variação mensal Solo criada no Sandbox. |
| `REVOLUT_PLAN_VARIATION_SOLO_ANNUAL` | UUID da variação anual Solo criada no Sandbox. |
| `REVOLUT_PLAN_VARIATION_PRO_MONTHLY` | UUID da variação mensal Pro criada no Sandbox. |
| `REVOLUT_PLAN_VARIATION_PRO_ANNUAL` | UUID da variação anual Pro criada no Sandbox. |
| `REVOLUT_PLAN_VARIATION_ENTERPRISE_MONTHLY` | UUID da variação mensal Enterprise criada no Sandbox. |
| `REVOLUT_PLAN_VARIATION_ENTERPRISE_ANNUAL` | UUID da variação anual Enterprise criada no Sandbox. |

Os IDs de variação não são inventados nem gerados pela aplicação. Se um ID estiver ausente ou não for UUID, o checkout é recusado.

## Endpoints

- `create-core-subscription-checkout`: autenticado; valida sessão, acesso à conta e propriedade do workspace; inicia a subscrição base e devolve o checkout hospedado.
- `confirm-core-subscription`: autenticado; consulta a subscrição na Revolut após o regresso do checkout e sincroniza o estado.
- `revolut-webhook`: endpoint público; exige assinatura HMAC válida e consulta sempre o estado actual na Revolut antes de actualizar o registo local.

O redireccionamento do checkout não concede acesso. Só o estado confirmado no servidor pode ser usado futuramente na avaliação dos direitos.

## Sequência de validação Sandbox

1. Configurar as secrets Sandbox no ambiente de teste Supabase.
2. Criar os planos/variações no painel Sandbox apenas após validar montantes, periodicidade, IVA e condições comerciais.
3. Guardar os UUIDs de cada variação nas variáveis acima.
4. Registar o URL HTTPS do webhook Sandbox na Revolut e seleccionar os quatro eventos de subscrição suportados.
5. Aplicar a migração apenas num ambiente local/de teste após rever o ledger e executar os testes de base de dados.
6. Testar o fluxo completo: cliente, checkout, primeira cobrança de teste, consulta de estado activo, webhook, repetição do evento, falha/atraso e cancelamento.
7. Só depois de aprovação explícita e implementação de assinatura das chamadas API, preparar produção numa tarefa separada.

## Limites actuais

- O modelo comercial aprovado deixou de ter uma subscrição base paga. O FKT Core é gratuito; apenas os módulos especializados são cobrados.
- Os preços Solo/Pro dos módulos estão definidos no documento normativo docs/product/FKT-MODELO-COMERCIAL.md; a componente por viatura de FKT Frotas permanece por definir.
- Não está comprovada a criação de produtos e variações dos módulos no ambiente Revolut Sandbox.
- O checkout legado de subscrição base e os endpoints Stripe legados de checkout/webhook foram desactivados no código da main e respondem HTTP 410. Não devem ser reactivados nem reutilizados para cobrar módulos.
- O checkout, a cobrança automática e a activação comercial de módulos não estão implementados. Não executar cobranças nem alterar a base de dados de produção nesta fase. Esta alteração no repositório não equivale a redeploy das Edge Functions na Supabase; o estado das versões remotas não foi alterado nem confirmado.
- O Programa Fundador tem condições especiais a formalizar individualmente; não aplicar descontos automaticamente.
- A integração não activa módulos nem altera permissões de workspace.
- A migração 20261227233000_fkt_revolut_workspace_subscriptions.sql continua a representar o modelo legado de subscrição base; não aplicar nem reutilizar sem uma revisão arquitectural específica.
- A assinatura das chamadas Merchant API para produção não está implementada; produção permanece bloqueada.
