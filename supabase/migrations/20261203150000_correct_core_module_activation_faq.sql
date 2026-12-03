-- Correct Core FAQ paths for changing the active module.
-- Module cards open their detail page; the activation CTA is on that page.
BEGIN;

UPDATE public.fkt_support_faq
SET answer = 'Na aplicação, abra «Módulos» no menu lateral. Em telemóvel, toque em «Mais» e depois em «Módulos». Seleccione o módulo pretendido; a selecção abre a página de detalhe desse módulo. Nessa página, utilize «Activar este módulo». Se o módulo já estiver activo, o botão permite «Abrir módulo». A activação exige o papel de proprietário (owner), administrador (admin) ou editor no workspace. Os módulos identificados como «Em preparação» não podem ser activados para utilização geral.'
WHERE module = 'core'
  AND question = 'Como escolho ou altero o módulo activo?';

UPDATE public.fkt_support_faq
SET answer = 'Na aplicação, abra «Módulos» no menu lateral. Em telemóvel, toque em «Mais» e depois em «Módulos». Escolha o módulo pretendido. Na página de detalhe, seleccione «Activar este módulo». Se o módulo já estiver activo, escolha «Abrir módulo» para entrar. Só pode estar activo um módulo de cada vez no mesmo workspace. A mudança exige o papel de proprietário (owner), administrador (admin) ou editor. Os módulos em preparação não podem ser activados para utilização geral. Mudar de módulo não cria um novo workspace.'
WHERE module = 'core'
  AND question = 'Como mudo o módulo activo do meu workspace?';

COMMIT;
