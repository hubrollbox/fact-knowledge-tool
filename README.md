# FKT

> FKT — Gestão técnica com evidência. Uma plataforma modular para organizar trabalho, gerir operações e preservar evidências, do campo à decisão.

O FKT é uma plataforma portuguesa de gestão técnica com evidência, orientada para PMEs técnicas, escritórios técnicos e profissionais independentes. O mercado inicial é Portugal e o idioma da comunicação é português europeu (PT-PT).

A plataforma combina o FKT Core, serviços transversais e módulos especializados. Uma conta pode participar em vários espaços de trabalho, trabalhando num espaço activo de cada vez. Os módulos especializados partilham a base comum, mas mantêm os seus próprios processos, dados e permissões.

O FKT não é uma ferramenta de fact-checking, um ERP genérico, um software de manutenção nem uma plataforma de detecção de desinformação.

## FKT Core

O FKT Core é a base funcional da plataforma e pode ser utilizado gratuitamente, sem período experimental ou prazo automático de conversão para pagamento. Inclui a gestão transversal de espaços de trabalho, membros, permissões, entidades, projectos, assuntos, tarefas, agenda e acompanhamento da actividade.

A área Finance (Tesouraria) integra o Core e não é um módulo adicional. O FKT Cofre é o serviço documental transversal do Core, partilhado pelas aplicações e módulos autorizados do mesmo workspace. A listagem de documentos do Cofre está disponível no Core para utilizadores autorizados. Os percursos de carregamento, análise antimalware, disponibilização/descarga segura e integração transversal continuam sujeitos a validação; não existe verificação universal de todos os ficheiros. A capacidade de armazenamento será definida por plano, com possibilidade de contratação de capacidade adicional através de addons; os limites e preços ainda não estão aprovados.

As condições de acesso e a regra de elegibilidade por inactividade constam dos Termos e Condições públicos.

## Módulos especializados

- [FKT Obras](https://v0-fact-knowledge-tool.vercel.app/modulos/obras) — fiscalização e acompanhamento de obras, visitas, diário, ocorrências, evidências e acções. Estado público: em preparação; sem acesso público aberto.
- [FKT Inspeção](https://v0-fact-knowledge-tool.vercel.app/modulos/inspect) — organização e acompanhamento de processos HACCP e segurança alimentar. Estado público: em preparação; sem acesso público aberto.
- [FKT Conformidade](https://v0-fact-knowledge-tool.vercel.app/modulos/compliance) — organização de obrigações, controlos, evidências e avaliações humanas de conformidade. Estado público: em preparação; sem acesso público aberto.
- [FKT Vistoria](https://v0-fact-knowledge-tool.vercel.app/modulos/perito) — organização de vistorias técnicas imobiliárias. Estado público: em preparação; sem acesso público aberto.
- [FKT Jurídico](https://v0-fact-knowledge-tool.vercel.app/modulos/juridico) — dossiers, factos, documentos, prazos e estruturação de análise FIRAC. Está em avaliação exclusivamente por convite e não está disponível para utilização operacional.
- [FKT Veterinária](https://v0-fact-knowledge-tool.vercel.app/modulos/vet) — informação de animais, ninhadas e alojamento. Estado público: em preparação; sem acesso público aberto.
- [FKT Frotas](https://v0-fact-knowledge-tool.vercel.app/modulos/fleet) — base operacional em regime de activação controlada por workspace: activos, pessoas, afectações, contratos, eventos, manutenção e importação/exportação CSV. Eventos com custo positivo geram automaticamente um compromisso a pagar na Tesouraria do mesmo workspace, sem criar movimento de caixa ou liquidação. A criação automática de receitas, o acesso documental pelo Cofre e o pipeline persistente de importações não estão implementados. Não existe integração automática Uber/Bolt nem formatos específicos validados.

A apresentação de um módulo no catálogo descreve o seu âmbito e não significa que esteja operacional. A disponibilidade e o acesso são indicados na respectiva página.

## Modelo comercial

O FKT Core é gratuito. A conta FKT fica sujeita a bloqueio após 12 meses consecutivos sem actividade funcional. A actividade funcional realizada por qualquer membro autorizado em qualquer workspace da conta reinicia o período global. Criar ou alterar registos, executar tarefas, carregar evidências e outras operações funcionais contam; login, navegação, leitura e automações sem acção funcional humana não contam. A activação de módulos não suspende esta regra. A reactivação de uma conta bloqueada é exclusiva do Administrador Global, exige motivo e fica sujeita a registo de auditoria. A reactivação de uma conta bloqueada é exclusiva do Administrador Global, exige motivo e fica sujeita a registo de auditoria. Os níveis comerciais Solo, Pro e Enterprise são transversais à plataforma. Os módulos especializados são contratados separadamente, quando estiverem disponíveis. Os preços gerais, limites e condições comerciais ainda não estão definidos e serão comunicados antes de qualquer contratação.

O procedimento de cópia de segurança actualmente documentado é manual e ainda não foi executado, automatizado ou validado por restauro de teste. Não existe anúncio de backup automático diário.

## Aplicação Android — FKT Campo

O **FKT Campo** é a única aplicação Android do FKT. O **FKT Escritório** mantém-se como aplicação web, optimizada para desktop, e não terá APK.

- **Estado:** APK de teste (debug/POC) gerada e instalação inicial confirmada num dispositivo Android.
- **Disponibilidade temporária:** [abrir a execução no GitHub Actions](https://github.com/hubrollbox/fact-knowledge-tool/actions/runs/52126628930) e descarregar o artefacto `fkt-campo-android-debug-poc-not-for-production`. O artefacto actual expira em **03-01-2027**.
- **Limites:** não é uma versão de produção nem uma publicação na Google Play. A validação funcional completa (autenticação, workspace, permissões, rede e evidências) continua pendente.
- **Instalação:** por ser instalada fora da Google Play, o Android pode apresentar um aviso do Google Play Protect. Confirmar sempre que a origem é o repositório oficial FKT; não instalar cópias de origem desconhecida.
- **Offline:** não incluído na primeira versão.

O Campo e o Escritório utilizam a mesma conta, workspace, permissões, dados e backend FKT. O APK actual destina-se exclusivamente a testes e não deve ser utilizado para trabalho operacional ou dados reais.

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
