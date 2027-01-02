# FKT

> FKT — Gestão técnica com evidência. Uma plataforma modular para organizar trabalho, gerir operações e preservar evidências, do campo à decisão.

O FKT é uma plataforma portuguesa de gestão técnica com evidência, orientada para PMEs técnicas, escritórios técnicos e profissionais independentes. O mercado inicial é Portugal e o idioma da comunicação é português europeu (PT-PT).

A plataforma combina o FKT Core, serviços transversais e módulos especializados. Uma conta pode participar em vários espaços de trabalho, trabalhando num espaço activo de cada vez. Os módulos especializados partilham a base comum, mas mantêm os seus próprios processos, dados e permissões.

A navegação autenticada organiza o trabalho transversal e apresenta apenas os módulos activos no workspace. A Agenda agrupa a entrada para Tarefas; a área «Criar» reúne operações gerais do Core e acrescenta operações dos módulos activos, respeitando as permissões do utilizador. Os painéis do Core apresentam estados explícitos de carregamento, ausência de dados e erro, com nova tentativa quando aplicável. Os registos especializados continuam a pertencer aos respectivos módulos.

O FKT não é uma ferramenta de fact-checking, um ERP genérico, um software de manutenção nem uma plataforma de detecção de desinformação.

## FKT Core

O FKT Core é a base funcional da plataforma e pode ser utilizado gratuitamente, sem período experimental ou prazo automático de conversão para pagamento. Inclui a gestão transversal de espaços de trabalho, membros, permissões, entidades, projectos, assuntos, tarefas, agenda e acompanhamento da actividade.

As tarefas podem ser associadas opcionalmente a um ou vários projectos, e um projecto pode reunir várias tarefas. A associação é independente da relação de uma tarefa com um assunto. O resumo de projectos no dashboard apresenta contagens de tarefas associadas, por estado (por concluir, atrasadas e concluídas); os registos continuam a ser mantidos na área de origem.

A Tesouraria integra o Core e não é um módulo adicional. O FKT Cofre é o serviço documental transversal do Core, partilhado pelas aplicações e módulos autorizados do mesmo workspace. A consulta e a descarga de documentos estão disponíveis para o Owner do workspace e o Administrador Global, com validação de autorização e integridade. O carregamento de novos documentos directamente no Cofre e a integração com módulos ainda não estão disponíveis. Não existe verificação universal de todos os ficheiros.

As condições de acesso e a regra de elegibilidade por inactividade constam dos Termos e Condições públicos.

## FKT Portal — acesso externo

O FKT Portal é a experiência transversal para pessoas externas à organização que lhes concede acesso. Existe um portal por organização e uma identidade externa comum; não cria um workspace nem uma membership interna. A mesma identidade pode ser externa numa organização e membro interno noutra, com separação de permissões por workspace.

A página `/login` apresenta duas opções de acesso: **FKT Portal**, para utilizadores externos convidados, e **Plataforma FKT**, para utilizadores internos. Ambas usam a mesma autenticação FKT, mas encaminham para contextos distintos. A escolha não concede permissões; os acessos são validados no servidor.

O primeiro contexto é o **Portal do Motorista**, integrado no FKT Frotas. Mediante convite aceite e concessão explícita para uma afectação activa, o motorista pode consultar a viatura atribuída, comunicar ocorrências e acompanhar respostas, consultar tarefas publicadas e confirmar recepção, responder a checklists, consultar instruções e notificações. Não tem acesso à frota geral, contratos, Tesouraria, dados económicos ou registos de outros motoristas.

Os colaboradores internos continuam a utilizar o FKT Escritório ou o FKT Campo com o seu perfil interno. A aplicação FKT Campo apresenta uma escolha explícita entre entrada interna e externa; as rotas do Portal reutilizam a autenticação e os fluxos existentes, sem criar uma conta interna para o motorista. A abertura automática de ligações de convite por Android App Links/deep links ainda não está configurada, por depender do domínio FKT definitivo.

**Estado e limites:** a implementação de código e os testes automatizados estão no repositório. As migrations do Portal ainda não foram aplicadas à Supabase oficial e o percurso runtime com contas reais continua por validar. O carregamento de fotografias/evidências e a publicação de documentos do Cofre no Portal não estão disponíveis; dependem dos controlos transversais antimalware. Não tratar a presença do código como prova de disponibilidade operacional em produção.

## Módulos especializados

- [FKT Obras](https://v0-fact-knowledge-tool.vercel.app/modulos/obras) — fiscalização e acompanhamento de obras, visitas, diário, ocorrências, evidências e acções. Estado público: em preparação; sem acesso público aberto.
- [FKT Inspeção](https://v0-fact-knowledge-tool.vercel.app/modulos/inspect) — organização e acompanhamento de processos HACCP e segurança alimentar. Estado público: em preparação; sem acesso público aberto.
- [FKT Conformidade](https://v0-fact-knowledge-tool.vercel.app/modulos/compliance) — organização de obrigações, controlos, evidências e avaliações humanas de conformidade. Estado público: em preparação; sem acesso público aberto.
- [FKT Vistoria](https://v0-fact-knowledge-tool.vercel.app/modulos/perito) — organização de vistorias técnicas imobiliárias. Estado público: em preparação; sem acesso público aberto.
- [FKT Jurídico](https://v0-fact-knowledge-tool.vercel.app/modulos/juridico) — dossiers, factos, documentos, prazos e estruturação de análise FIRAC. Está em avaliação exclusivamente por convite e não está disponível para utilização operacional.
- [FKT Veterinária](https://v0-fact-knowledge-tool.vercel.app/modulos/vet) — informação de animais, ninhadas e alojamento. Estado público: em preparação; sem acesso público aberto.
- [FKT Frotas](https://v0-fact-knowledge-tool.vercel.app/modulos/fleet) — base operacional implementada para utilização controlada, activável pelo Administrador Global num workspace seleccionado: activos, pessoas, afectações, contratos e versões, eventos, manutenção e importação/exportação CSV por lotes persistentes. Eventos com custo positivo podem originar compromissos a pagar na Tesouraria. Valores de receita expressamente registados numa versão contratual podem originar compromissos a receber associados ao contrato e à contraparte. Cálculos variáveis identificados em importações exigem revisão e aprovação humana antes de criar um compromisso. Os recebimentos e pagamentos efectivos são registados pela liquidação na Tesouraria; criar um compromisso não cria movimento de caixa. A integração documental pelo Cofre continua em desenvolvimento. Não existe sincronização automática nem API directa Uber/Bolt; os formatos específicos dessas plataformas não estão validados.

A apresentação de um módulo no catálogo descreve o seu âmbito e não significa que esteja operacional. A disponibilidade e o acesso são indicados na respectiva página.

## Modelo comercial

O FKT Core é permanentemente gratuito, sujeito às condições de utilização e à regra de inactividade descritas nos Termos e Condições. Não existe subscrição paga apenas pelo acesso à plataforma nem cobrança sem contratação de módulos. Os módulos especializados são contratados individualmente, por organização, no escalão Solo ou Pro; Enterprise é apresentado sob proposta. Preços mensais sem IVA: FKT Obras — Solo 29 €, Pro 69 €; FKT Inspeção — 19 €, 39 €; FKT Conformidade — 19 €, 49 €; FKT Vistoria — 15 €, 35 €; FKT Jurídico — 19 €, 49 €; FKT Veterinária — 19 €, 49 €; FKT Frotas — base de 19 € ou 49 €, acrescida de componente por viatura ainda por definir. O valor base de Frotas não é o preço final completo. Enterprise: sob proposta.

Descontos por acumulação: 2 módulos 5%; 3 a 4 módulos 10%; 5 ou mais módulos 15%. Pagamento anual: 10% de desconto sobre 12 mensalidades. O desconto anual não acumula com o desconto por módulos; aplica-se apenas o mais vantajoso. Os valores não incluem IVA. FKT Campo e FKT Escritório estão incluídos na utilização dos módulos, sem cobrança separada. A disponibilidade operacional de cada módulo deve ser consultada na respectiva página.

O Programa Fundador prevê condições comerciais especiais para clientes elegíveis, comunicadas e formalizadas individualmente. Não divulgar números, limites de adesão ou benefícios quantitativos não aprovados. Não existe actualmente checkout ou cobrança automática na plataforma.
## Aplicações instaláveis — FKT Campo e FKT Escritório

O FKT disponibiliza duas aplicações instaláveis com funções distintas, mantendo uma única plataforma, identidade e backend:

- **FKT Campo:** aplicação Android dedicada aos fluxos de trabalho no terreno. A release assinada [FKT Campo v1.0.0](https://github.com/hubrollbox/fact-knowledge-tool/releases/tag/campo-v1.0.0) está publicada para avaliação. APK: `fkt-campo-android-release.apk`. SHA-256: consultar o ficheiro de checksum incluído na própria release.
- **FKT Escritório:** aplicação desktop baseada em Tauri 2 para Windows, macOS e Linux. Os três pacotes de avaliação estão publicados na [release Desktop](https://github.com/hubrollbox/fact-knowledge-tool/releases/tag/desktop-evaluation). A aplicação abre directamente no início de sessão; as páginas institucionais públicas não integram a aplicação instalada. A versão web continua disponível e utiliza a mesma plataforma.
- **Distribuição:** a página oficial [Transferências](https://v0-fact-knowledge-tool.vercel.app/downloads) é o ponto de descoberta dos pacotes. As releases do GitHub alojam os ficheiros nesta fase; não afirmar que os instaladores estão alojados directamente no domínio FKT.
- **Estado:** a instalação e o arranque inicial do FKT Campo em Android e do FKT Escritório em Windows foram confirmados pelo utilizador. A actualização entre versões, a validação funcional completa e os testes dos pacotes macOS/Linux continuam por concluir. São versões de avaliação, não versões finais aprovadas para produção.
- **Segurança:** a APK Android está assinada e a assinatura foi verificada no workflow de release. A assinatura/notarização dos pacotes Desktop não está confirmada.
- **Offline:** não incluído nesta primeira fase.

As aplicações partilham a mesma conta, workspace, permissões, dados e backend FKT. Não existe uma APK do FKT Escritório nem uma aplicação Android separada por módulo. Não utilizar estas versões de avaliação com dados reais ou confidenciais.

## Páginas públicas

> URL actual do alojamento Vercel. Substituir estas ligações quando o domínio próprio do FKT estiver configurado.

- [Página principal](https://v0-fact-knowledge-tool.vercel.app/)
- [Catálogo de módulos](https://v0-fact-knowledge-tool.vercel.app/aplicacoes)
- [Complementos e integrações](https://v0-fact-knowledge-tool.vercel.app/aplicacoes/addons)
- [Preços e utilização](https://v0-fact-knowledge-tool.vercel.app/precos)
- [Ajuda e Suporte](https://v0-fact-knowledge-tool.vercel.app/ajuda-suporte)
- [Segurança](https://v0-fact-knowledge-tool.vercel.app/seguranca)
- [Termos e Condições](https://v0-fact-knowledge-tool.vercel.app/termos)
- [Política de Privacidade](https://v0-fact-knowledge-tool.vercel.app/privacidade)
- [Licença de Utilização](https://v0-fact-knowledge-tool.vercel.app/licenca)

## Contacto e acesso

- Formulário de contacto: https://v0-fact-knowledge-tool.vercel.app/contacto
- [Entrar ou criar conta](https://v0-fact-knowledge-tool.vercel.app/login)

A documentação de utilização está disponível na área Ajuda e Suporte da aplicação, após iniciar sessão. Não existe actualmente uma página pública autónoma em `/docs`.
