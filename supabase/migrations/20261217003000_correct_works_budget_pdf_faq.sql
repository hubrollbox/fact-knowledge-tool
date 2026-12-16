-- Align the budget PDF FAQ with the actual A4 report contents.
UPDATE public.fkt_support_faq
SET answer = 'Na lista «Orçamentos desta obra», escolha «PDF A4» junto da versão pretendida. A página de relatório apresenta a identificação da obra e do orçamento, a versão e o estado, a entidade proponente, o modo de preço, a validade, o prazo e as condições comerciais (quando preenchidas). Inclui o mapa de trabalhos e preços, com referência, rubrica, descrição, quantidade/unidade ou verba global, preço, desconto, taxa de IVA, base tributável, IVA e total por linha; apresenta também o resumo financeiro e a discriminação do IVA por taxa. A secção final mostra o estado, a última submissão e, quando exista, a decisão, a data e a observação do aprovador. Escolha «Imprimir / Guardar PDF A4» e, na janela de impressão do navegador, seleccione «Guardar como PDF». O relatório corresponde à versão seleccionada.',
    reviewed_at = NULL,
    updated_at = now()
WHERE id = '3ffcd45e-fe3d-4dc7-89c2-c316dd8bccf3'
  AND module = 'works';