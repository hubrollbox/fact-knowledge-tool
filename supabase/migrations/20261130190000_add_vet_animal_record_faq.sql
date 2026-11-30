-- FKT Vet: practical guidance verified against the current animal record screens.
INSERT INTO public.fkt_support_faq
  (module, category, question, answer, is_published, sort_order, reviewed_at)
SELECT v.module, v.category, v.question, v.answer, true, v.sort_order, now()
FROM (VALUES
  ('vet', 'Animais', 'Como crio a ficha de um animal?', 'No módulo FKT Vet, abra a área «Canil» e escolha a opção para adicionar um novo animal. Na página «Novo animal», o nome é o único campo obrigatório. Preencha os restantes dados que tiver disponíveis e termine em «Criar». Depois de guardada, a plataforma abre a ficha individual do animal.', 130),
  ('vet', 'Animais', 'Que dados posso guardar na ficha de um animal?', 'A ficha permite registar nome, raça, sexo, data de nascimento, número de microchip, número LOP, nome e contacto do proprietário e observações. Os campos, excepto o nome, são opcionais no formulário de criação. Os dados podem ser consultados no separador «Ficha».', 140),
  ('vet', 'Historial clínico', 'Como consulto ou acrescento informação clínica?', 'Abra a ficha do animal e escolha o separador «Historial clínico». Aí pode consultar os registos existentes, incluindo tipo, data, descrição, produto, veterinário, próxima data e custo, quando preenchidos. Os utilizadores com permissão de escrita podem escolher «Adicionar registo» para criar um novo registo clínico.', 150),
  ('vet', 'Animais', 'Como arquivo ou restauro a ficha de um animal?', 'Na ficha individual, os utilizadores com permissão de escrita podem escolher «Arquivar» para retirar o animal da lista de animais activos. Os animais arquivados ficam disponíveis na lista própria de arquivados e podem ser recuperados através da opção «Restaurar» na ficha. O registo não é apagado.', 160),
  ('vet', 'Ninhadas', 'Onde consulto as ninhadas em que um animal participou?', 'Abra a ficha individual do animal e escolha o separador «Ninhadas». A lista apresenta as ninhadas associadas ao animal como mãe ou pai, a data de parto quando registada e o número de cachorros quando esse dado existe. Se não houver associações, é apresentada a indicação de que o animal não participou em ninhadas.', 170)
) AS v(module, category, question, answer, sort_order)
WHERE NOT EXISTS (
  SELECT 1 FROM public.fkt_support_faq existing
  WHERE existing.module = v.module
    AND existing.question = v.question
);
