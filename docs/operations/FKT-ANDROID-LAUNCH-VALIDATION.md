# FKT Android — gate de validação e lançamento

**Estado:** não aprovado para publicação  
**Data:** 27-12-2026  
**Âmbito:** FKT Escritório e FKT Campo

Este documento define a evidência mínima necessária antes de qualquer publicação das aplicações Android. Não constitui autorização para distribuir APKs, publicar nas lojas ou afirmar disponibilidade geral.

## Decisão de lançamento

As aplicações só podem passar o gate quando todas as linhas aplicáveis estiverem verificadas em sessões autenticadas e ligadas ao backend FKT.

| Área | Estado | Evidência requerida |
|---|---|---|
| Perfis e revogação | Bloqueado | Testes negativos com Owner, Editor, Viewer, utilizador sem acesso e utilizador de outro workspace; convite e revogação durante sessão activa |
| Sessões expiradas | Bloqueado | Reautenticação, refresh/revogação, token expirado e encerramento seguro; sem navegação como substituto da autorização |
| Rede e recuperação | Bloqueado | Falha antes da confirmação, timeout, reconexão e retentativa; nenhum sucesso falso |
| Continuidade Escritório/Campo | Bloqueado | Conta e workspace iguais; gravação concluída numa aplicação aparece na outra após sincronização online |
| Consistência de dados | Bloqueado | Operações Core e módulos piloto comparadas por ID, versão, actor, timestamp e estado final |
| Dispositivo real | Bloqueado | Execução em equipamento físico Android com câmara, ficheiros, navegação, erro e recuperação de sessão |
| Distribuição | Bloqueado | Processo assinado, canal de distribuição, actualizações, reversão e responsável documentados |
| Suporte | Bloqueado | Canal, horas de atendimento, escalonamento e dados mínimos necessários ao diagnóstico |
| Telemetria | Bloqueado | Eventos aprovados, finalidade, retenção, exclusões de dados sensíveis e consentimento aplicável |
| Documentação pública | Bloqueado | Textos correspondem exactamente àquilo que foi demonstrado; não anunciar módulos não validados |

## Testes de segurança mínimos

1. Owner, Editor e Viewer executam apenas operações permitidas pelo respectivo papel.
2. Utilizador sem membership não consegue listar, abrir ou alterar dados.
3. Utilizador de outro workspace não consegue aceder por ID conhecido, link, deep link, conteúdo exportado ou pedido directo.
4. Convite, alteração de papel e revogação surtam efeito na sessão/ecrã seguinte sem cache/client side como mecanismo de segurança.
5. Sessão expirada bloqueia o comportamento funcional e leva à reautenticação ou encerramento seguro.
6. Um ficheiro ou evidência só fica disponível ao utilizador autorizado pelo backend e pelo modelo de objecto.
7. Falhas de rede não são mostradas como gravações concluídas.

## Evidência exigida

Cada ensaio deve ficar registado com:

- versão/commit do código;
- versão das aplicações;
- versão Android e modelo do dispositivo;
- conta fictícia e workspace fictício usados;
- perfil testado;
- resultado esperado;
- resultado observado;
- captura ou registo técnico necessário;
- falhas encontradas e decisão;
- data, responsável e aprovação.

Dados reais de clientes não devem ser usados em ensaios de lançamento. Dados fictícios devem ser identificados e isolados.

## Distribuição e suporte

Antes da publicação, documentar separadamente:

- assinatura Android e cadeia de confiança;
- canal Google Play ou distribuição controlada;
- política de versões e actualização;
- reversão ou mitigação de incidentes;
- suporte ao utilizador e escalonamento técnico;
- telemetria mínima sem anexar conteúdo técnico ou dados pessoais desnecessários;
- limites e funcionalidades não validadas;
- responsável pela decisão de lançamento.

## Funcionalidades não validadas

Qualquer fluxo que não tenha evidência fica explícito como indisponível ou não validado. Esta regra inclui, mas não se limita a:

- modos offline e sincronização diferida;
- notificação push;
- compatibilidade por módulo;
- disponibilidade nas lojas;
- consistência de dados não ensaiada num dispositivo real;
- integração completa do FKT Cofre;
- telemetria que ainda não tenha sido aprovada.

## Processo de fecho

1. Executar os testes negativos e anexar os resultados.
2. Executar os ensaios em dispositivos físicos Android.
3. Verificar a continuidade entre Escritório, Campo e web no mesmo workspace.
4. Confirmar distribuição, suporte e telemetria mínima.
5. Actualizar a comunicação pública apenas depois da aprovação.
6. Publicar apenas após revisão conjunta de produto, segurança e operação.

Não fechar esta issue enquanto houver critérios sem evidência. A ausência de um projecto Android nativo no repositório actual, por si só, mantém o gate bloqueado.
