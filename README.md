# FKT

> FKT — Gestão técnica com evidência. Uma plataforma modular para organizar trabalho, gerir operações e preservar evidências, do campo à decisão.

O FKT é uma plataforma portuguesa de gestão técnica com evidência, orientada para PMEs técnicas, escritórios técnicos e profissionais independentes. O mercado inicial é Portugal e o idioma da comunicação é português europeu (PT-PT).

A plataforma combina o FKT Core, serviços transversais e módulos especializados. Uma conta pode participar em vários espaços de trabalho, trabalhando num espaço activo de cada vez. Os módulos especializados partilham a base comum, mas mantêm os seus próprios processos, dados e permissões.

A navegação autenticada organiza o trabalho transversal e apresenta apenas os módulos activos no workspace. A Agenda agrupa a entrada para Tarefas; a área «Criar» reúne operações gerais do Core e acrescenta operações dos módulos activos, respeitando as permissões do utilizador. Os painéis do Core apresentam estados explícitos de carregamento, ausência de dados e erro, com nova tentativa quando aplicável. Os registos especializados continuam a pertencer aos respectivos módulos.

O FKT não é uma ferramenta de fact-checking, um ERP genérico, um software de manutenção nem uma plataforma de detecção de desinformação.

## FKT Core

O FKT Core é a base funcional da plataforma e pode ser utilizado gratuitamente, sem período experimental ou prazo automático de conversão para pagamento. Inclui a gestão transversal de espaços de trabalho, membros, permissões, entidades, projectos, assuntos, tarefas, agenda e acompanhamento da actividade.

As tarefas podem ser associadas opcionalmente a um ou vários projectos, e um projecto pode reunir várias tarefas. A associação é independente da relação de uma tarefa com um assunto. O resumo de projectos no dashboard apresenta contagens de tarefas associadas, por estado (por concluir, atrasadas e concluídas); os registos continuam a ser mantidos na área de origem.

A Tesouraria integra o Core e não é um módulo adicional. O FKT Cofre é o serviço documental transversal do Core, partilhado pelas aplicações e módulos autorizados do mesmo workspace. A listagem de documentos do Cofre está disponível no Core para utilizadores autorizados. Os percursos de carregamento, análise antimalware, disponibilização/descarga segura e integração transversal continuam sujeitos a validação; não existe verificação universal de todos os ficheiros. A capacidade de armazenamento será definida por plano, com possibilidade de contratação de capacidade adicional através de addons; os limites e preços ainda não estão aprovados.

As condições de acesso e a regra de elegibilidade por inactividade constam dos Termos e Condições públicos.

## FKT Portal — acesso externo

O FKT Portal é a experiência transversal para pessoas externas à organização que lhes concede acesso. Existe um portal por organização e uma identidade externa comum; não cria um workspace nem uma membership interna. A mesma identidade pode ser externa numa organização e membro interno noutra, com separação de permissões por workspace.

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
- [FKT Frotas](https://v0-fact-knowledge-tool.vercel.app/modulos/fleet) — módulo disponível, activável por workspace pelo Administrador Global: activos, pessoas, afectações, contratos e versões, eventos, manutenção e importação/exportação CSV por lotes persistentes. Eventos com custo positivo podem originar compromissos a pagar na Tesouraria. Valores de receita expressamente registados numa versão contratual podem originar compromissos a receber associados ao contrato e à contraparte. Cálculos variáveis identificados em importações exigem revisão e aprovação humana antes de criar um compromisso. Os recebimentos e pagamentos efectivos são registados pela liquidação na Tesouraria; criar um compromisso não cria movimento de caixa. A integração documental pelo Cofre continua em desenvolvimento. Não existe sincronização automática nem API directa Uber/Bolt; os formatos específicos dessas plataformas não estão validados.

A apresentação de um módulo no catálogo descreve o seu âmbito e não significa que esteja operacional. A disponibilidade e o acesso são indicados na respectiva página.

## Modelo comercial

O FKT Core é gratuito permanentemente, sem período experimental nem conversão automática para um plano pago. A conta é bloqueada após 12 meses consecutivos sem actividade funcional iniciada por um utilizador autorizado e concluída com sucesso. Login, navegação, leitura e automações sem acção funcional iniciada pelo utilizador não contam como actividade. Se existir uma subscrição activa de qualquer módulo, a conta mantém-se activa até ao termo dessa subscrição. Terminado o período da subscrição, se a conta continuar sem actividade funcional há 12 meses ou mais, aplica-se o bloqueio. A reactivação depende do Administrador Global, com motivo obrigatório e registo de auditoria.

Os níveis comerciais Solo, Pro e Enterprise são transversais à plataforma e têm preços base aprovados: Solo 19 €/mês ou 190 €/ano; Pro 59 €/mês ou 590 €/ano; Enterprise desde 199 €/mês ou 1 990 €/ano. Os valores não incluem IVA e a modalidade anual corresponde ao pagamento de 10 mensalidades. O Core permanece gratuito e não é uma subscrição autónoma paga. Os módulos especializados são add-ons contratados separadamente, quando disponíveis; os preços dos módulos, armazenamento adicional e outros complementos continuam por definir. O Programa Fundador destina-se aos primeiros 20 clientes elegíveis: 3 meses gratuitos na subscrição base e, depois, 50% de desconto enquanto a subscrição base se mantiver activa sem interrupção. O benefício aplica-se apenas a Solo, Pro ou Enterprise; módulos e outros add-ons ficam excluídos. Não existe actualmente checkout ou cobrança automática na plataforma.

O procedimento de cópia de segurança actualmente documentado é manual e ainda não foi executado, automatizado ou validado por restauro de teste. Não existe anúncio de backup automático diário.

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
