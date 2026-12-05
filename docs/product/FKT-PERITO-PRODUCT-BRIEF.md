# FKT Perito — definição de produto e âmbito inicial

**Finalidade:** definir o público, o âmbito funcional, os limites e os critérios de validação do produto.  
**Âmbito:** vistorias e inspecções técnicas imobiliárias.

Este documento descreve o produto pretendido. Não constitui, por si só, uma declaração de disponibilidade ou prontidão para piloto.

## 1. Posicionamento inicial

O FKT Perito começa como ferramenta de organização de **vistorias e inspeções técnicas imobiliárias** para profissionais independentes e pequenas empresas de engenharia, arquitetura ou inspeção.

A proposta central é manter uma cadeia rastreável:

**processo → imóvel → vistoria → observação → evidência → análise → conclusão/recomendação → relatório.**

Não é, nesta fase, uma plataforma transversal para todas as modalidades de peritagem.

## 2. Cliente e utilizadores a validar

- Comprador prioritário: profissional independente ou pequena empresa que realiza inspeções técnicas imobiliárias.
- Utilizador principal: técnico que prepara e executa a vistoria e elabora o relatório.
- Outros perfis possíveis: revisor técnico, assistente administrativo e cliente destinatário do relatório.
- Hipótese comercial por validar: a principal dor é transformar observações e evidências recolhidas no imóvel num relatório coerente, verificável e fácil de rever.

Seguradoras, grandes redes periciais e entidades públicas não são o primeiro mercado-alvo.

## 3. Âmbito funcional planeado

1. **Processos:** pedido, referência, estado, datas, âmbito, cliente e intervenientes.
2. **Imóveis:** identificação, morada, tipologia e dados relevantes.
3. **Vistorias:** data, técnico, condições de acesso, âmbito e notas gerais.
4. **Zonas e elementos:** divisão, zona interior/exterior e elemento construtivo.
5. **Anomalias:** tipo, localização, descrição factual, extensão, gravidade atribuída pelo técnico e estado.
6. **Evidências:** fotografias e documentos ligados ao processo e à observação.
7. **Medições:** valor, unidade, método, instrumento e contexto, quando aplicável.
8. **Análise técnica:** hipóteses de causa, fundamentos e limitações.
9. **Conclusões e recomendações:** resultado da análise, medidas propostas, prioridades e autoria.
10. **Relatórios:** composição, revisão, versões, emissão e arquivo.

A lista é âmbito planeado, não uma declaração de funcionalidades já implementadas.

## 4. Distinções obrigatórias no modelo e na interface

- **Observação:** o que o técnico verificou directamente.
- **Evidência:** fotografia, medição, documento ou outro elemento que suporta a observação.
- **Hipótese:** explicação possível ainda não confirmada.
- **Análise:** raciocínio técnico e fundamentos considerados.
- **Conclusão:** resultado que o técnico assume, com as limitações identificadas.
- **Recomendação:** acção proposta, distinta da conclusão.

Uma hipótese nunca deve ser convertida automaticamente em facto. Uma fotografia, por si só, não deve originar um diagnóstico automático apresentado como conclusão.

## 5. Fora do âmbito inicial

- Avaliação formal ou certificada do valor de mercado de imóveis.
- Peritagem médico-legal ou forense.
- Regulação integral de sinistros e integração com seguradoras.
- Videoperitagem, despacho automático de peritos e optimização avançada de rotas.
- Certificação automática, garantia de validade jurídica ou substituição da responsabilidade profissional.
- Diagnóstico por IA apresentado como conclusão técnica.

Qualquer expansão exige validação de mercado e análise dos requisitos profissionais, legais e técnicos próprios.

## 6. Estrutura de referência do relatório

1. Identificação do processo, cliente, imóvel e técnico.
2. Objecto, âmbito e limitações da vistoria.
3. Data, condições e metodologia da observação.
4. Descrição do imóvel e das zonas observadas.
5. Anomalias, com localização, descrição e evidência associada.
6. Medições e documentos relevantes.
7. Análise técnica, hipóteses e fundamentos.
8. Conclusões e recomendações.
9. Anexos, índice de evidências e histórico de versões.

A estrutura final deve ser validada por profissionais do domínio antes de utilização operacional.

## 7. Segurança e rastreabilidade

- Isolamento por workspace e controlo de acesso por papel.
- Registo de autoria, data e alterações relevantes.
- Evidências ligadas ao processo e, sempre que possível, à observação concreta.
- Histórico de versões do relatório; não sobrescrever silenciosamente documentos emitidos.
- Separação entre rascunho, revisão e emissão.
- Minimização de dados pessoais e controlo de acesso a moradas, imagens e documentos.
- Testes RLS por workspace e perfil antes de qualquer piloto.

## 8. Relação com o FKT Core e FKT Works

O FKT Core fornece identidade, workspaces, permissões, documentos, pesquisa e rastreabilidade comuns quando tecnicamente adequados. O FKT Works pode partilhar componentes de captura no terreno, evidência fotográfica e relatórios, mas o FKT Perito necessita de entidades próprias para imóveis, vistorias, anomalias e conclusões.

Não reutilizar tabelas de obras como tabelas de imóveis nem reutilizar `dev_projectos`, `dev_issues` ou `dev_adrs` para processos periciais.

## 9. Critérios para um piloto

- Abrir um processo e identificar o imóvel.
- Estruturar uma vistoria por zonas e elementos.
- Ligar cada anomalia à localização e evidência.
- Distinguir observações, hipóteses, análise e conclusões.
- Rever e emitir relatório sem perder o histórico.
- Permitir revisão por segundo utilizador autorizado.
- Confirmar, por testes, que um workspace não acede a processos, imagens ou relatórios de outro.
- Obter validação de um técnico do público-alvo sobre o fluxo e o relatório.

## 10. Decisões ainda por validar

- Tipos de vistoria prioritários e modelos de relatório.
- Campos mínimos de identificação do imóvel.
- Taxonomia inicial de anomalias e elementos construtivos.
- Requisitos de assinatura, emissão e conservação dos relatórios.
- Necessidade de funcionamento offline e sincronização.
- Quem paga, quem utiliza e quem recebe o relatório.
- Preço e disposição real para pagar.

Estas decisões não devem ser fechadas apenas por conveniência de implementação.
