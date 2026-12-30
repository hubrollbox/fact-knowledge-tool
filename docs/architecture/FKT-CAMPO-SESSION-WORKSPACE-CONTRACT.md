# FKT Campo Android — contrato de sessão e workspace

**Estado:** contrato documentado a partir da implementação existente na `main`.
**Âmbito:** FKT Campo Android / Capacitor. Não cria identidade, workspace, backend ou persistência paralelos.

## 1. Fonte de verdade

- Identidade e sessão: Supabase Auth, através do cliente partilhado `src/integrations/supabase/client.ts`.
- Estado React da sessão: `AuthProvider` em `src/contexts/AuthContext.tsx`.
- Workspace e módulos: dados Supabase consultados por `useModuloActivo`; a selecção local é apenas uma preferência de workspace.
- Autorização: RLS/RPCs e validações no servidor. `ProtectedRoute`, hooks e controlos de interface são barreiras de experiência, não fronteiras de segurança.

## 2. Sessão

1. O `AuthProvider` subscreve `onAuthStateChange` antes de pedir `getSession()`, evitando perder alterações ocorridas durante a leitura inicial.
2. Um contador de eventos impede que uma resposta inicial antiga substitua uma sessão mais recente.
3. Supabase Auth mantém persistência e renovação automática de token (`persistSession` e `autoRefreshToken`).
4. As operações de login, registo e recuperação usam o mesmo cliente Supabase.
5. A mudança de utilizador limpa o React Query cache e trata as caches de leitura offline do utilizador anterior.
6. Antes de mudar de conta ou terminar sessão, a aplicação verifica operações offline pendentes; se não conseguir confirmar o estado, bloqueia a operação.
7. O logout usa âmbito local e limpa a sessão persistida localmente em caso de falha da chamada Auth.

**Limite conhecido:** o comportamento acima está implementado no cliente. A revogação efectiva e a rejeição de tokens/operações têm de continuar a ser aplicadas pelo Supabase/servidor; este documento não afirma que foi feito um ensaio Android de expiração ou revogação.

## 3. Resolução do workspace

1. A aplicação consulta workspaces próprios e memberships do utilizador autenticado.
2. Reconsulta os workspaces acessíveis através do cliente autenticado e das políticas RLS.
3. O workspace seleccionado é guardado localmente por utilizador, nunca como prova de autorização.
4. `resolveWorkspaceId` só aceita a selecção se o ID existir na lista de workspaces já autorizados; caso contrário, escolhe o workspace próprio ou, quando existe apenas um, esse único workspace.
5. A troca de workspace invalida as queries de contexto, módulos, preferências e papel.
6. O Global Admin segue percurso separado e não herda um papel de membro/owner do workspace.

A resolução de workspace falha fechada quando a consulta necessária falha: a aplicação não deve substituir um erro de autorização por um workspace presumido.

## 4. Papéis e módulos

- O proprietário é identificado por `workspaces.user_id`.
- Editor e Viewer são lidos de `workspace_members`.
- O papel legado `admin` não é promovido a Owner ou Editor.
- A identidade Global Admin é verificada separadamente; erro nessa verificação não concede papel de workspace.
- Módulos activos são consultados em `workspace_modules` para o workspace resolvido.
- `ProtectedRoute` valida conta, termos, Core, módulo e contexto antes de apresentar a rota.
- Estas decisões no cliente não substituem RLS, RPCs e validação de cada operação no servidor.

## 5. Estados de operação

- Loading: enquanto autenticação, conta, workspace, papel ou módulo necessários não estão resolvidos, mostrar estado de carregamento.
- Erro de consulta/autorização: não assumir ausência de dados nem conceder acesso; apresentar erro e permitir nova tentativa quando aplicável.
- Sucesso de escrita: só comunicar depois de a operação remota devolver confirmação sem erro.
- Erro de rede: não apresentar a operação como gravada. Operações offline só podem ser consideradas pendentes/sincronizadas segundo o contrato específico do domínio e a confirmação do servidor.

## 6. Aplicação FKT Campo e limites de validação

A aplicação Android usa `AuthProvider`, Supabase e os componentes comuns. O ecrã inicial permite escolher explicitamente «Sou colaborador» (`/campo`) ou «Tenho acesso externo» (`/portal`). A rota interna `/campo` continua protegida por `ProtectedRoute`; as rotas `/portal` e `/portal/convite/aceitar` usam `PortalAuthRoute` e não resolvem workspace activo nem criam membership interna. Esta escolha explícita é necessária porque a mesma identidade pode ser interna numa organização e externa noutra.

A integração de rotas e o teste de componente estão no código. Isto não comprova, por si só, a validação runtime com contas reais, o funcionamento de App Links/deep links ou a disponibilidade das migrations na Supabase oficial. Não existe domínio FKT confirmado para configurar a associação Android.

## 7. Validação ainda necessária

- [ ] Teste em dispositivo Android de sessão expirada e renovação.
- [ ] Teste de revogação e rejeição server-side.
- [ ] Troca de conta/workspace sem exposição de dados anteriores.
- [ ] Tentativa de acesso a workspace/módulo não autorizado, confirmando negação no servidor.
- [ ] Erro de rede durante escrita sem falso estado de sucesso.
- [ ] Confirmar que nenhum fluxo Android de anexos/evidências é activado sem contrato próprio validado.

## 8. FKT Portal — contrato externo

- O Portal é uma experiência separada da aplicação interna, com identidade Supabase comum e relações externas por workspace.
- Convites externos não criam linhas em `workspace_members`. A criação e aceitação validam no servidor que o destinatário não é titular nem membro interno do workspace.
- A relação externa e as concessões Fleet são separadas. A aceitação do convite não concede acesso a viaturas ou operações; o acesso ao motorista depende de concessão para uma afectação concreta.
- As RPCs do Portal revalidam a relação, concessão, afectação e estado do recurso. A interface e a navegação não são fronteiras de segurança.
- A revogação da relação externa invalida as concessões Fleet associadas nessa organização; os acessos válidos noutras organizações mantêm-se.
- O primeiro contexto é o Portal do Motorista: viatura atribuída, ocorrências, tarefas publicadas, checklists, instruções e notificações.
- Uploads de fotografias/evidências e publicação de documentos do Cofre não estão disponíveis no Portal enquanto os controlos antimalware transversais não estiverem concluídos.
- App Links/deep links Android não estão configurados. Os convites podem ser aceites no navegador; a aplicação Campo permite depois entrar no Portal através da escolha «Tenho acesso externo».

## 9. Estado de disponibilização e validação

As migrations do Portal permanecem no repositório e não foram aplicadas à Supabase oficial. Os testes pgTAP/CI anteriores cobrem os contratos e fluxos automatizados, mas não substituem o teste runtime com contas reais em duas ou mais organizações. A implementação não deve ser apresentada como produção validada antes desses passos.

## 10. Referências de implementação

- `src/integrations/supabase/client.ts`
- `src/contexts/AuthContext.tsx`
- `src/hooks/workspaceSelection.ts`
- `src/hooks/useModuloActivo.ts`
- `src/hooks/useWorkspaceRole.ts`
- `src/components/layout/ProtectedRoute.tsx`
- `src/campo-android/CampoAndroidApp.tsx`

Este contrato descreve o código observado na branch `main`; não constitui certificação de segurança nem prova de testes em dispositivo.
