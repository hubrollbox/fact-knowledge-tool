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

## 6. Limites da POC Android

A entrada Android usa `AuthProvider`, `ProtectedRoute`, Supabase e os hooks comuns. A POC está delimitada ao piloto Inspect. Não se considera demonstrado, apenas por existir este código, o comportamento em dispositivo real para sessão expirada, revogação, alternância de workspace, isolamento entre workspaces ou envio de evidências.

## 7. Validação ainda necessária

- [ ] Teste em dispositivo Android de sessão expirada e renovação.
- [ ] Teste de revogação e rejeição server-side.
- [ ] Troca de conta/workspace sem exposição de dados anteriores.
- [ ] Tentativa de acesso a workspace/módulo não autorizado, confirmando negação no servidor.
- [ ] Erro de rede durante escrita sem falso estado de sucesso.
- [ ] Confirmar que nenhum fluxo Android de anexos/evidências é activado sem contrato próprio validado.

## 8. Referências de implementação

- `src/integrations/supabase/client.ts`
- `src/contexts/AuthContext.tsx`
- `src/hooks/workspaceSelection.ts`
- `src/hooks/useModuloActivo.ts`
- `src/hooks/useWorkspaceRole.ts`
- `src/components/layout/ProtectedRoute.tsx`
- `src/campo-android/CampoAndroidApp.tsx`

Este contrato descreve o código observado na branch `main`; não constitui certificação de segurança nem prova de testes em dispositivo.
