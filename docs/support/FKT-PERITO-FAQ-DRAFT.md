# FKT Vistoria — FAQ de preparação

**Estado:** rascunho interno. Não publicar instruções operacionais enquanto o módulo não estiver disponibilizado e os percursos não forem validados com utilizadores autenticados.

## Estado real do produto

O repositório já contém implementação para processos, imóveis, intervenientes, vistorias, zonas, observações, evidências privadas, medições, entradas de análise e ciclo de vida de relatórios com snapshots e versões. As PRs #388, #389, #390 e #401 foram integradas e os respectivos checks pós-merge foram registados como aprovados.

Isto confirma código integrado e testes automatizados, não a disponibilidade do produto. As migrações de fundação, segurança, RPCs, armazenamento privado, ciclo de vida de relatórios e rectificações/adendas foram entretanto aplicadas à única BD Supabase autorizada e verificadas. Ainda não há validação funcional autenticada ponta a ponta nem confirmação de disponibilização geral.

## Perguntas e respostas propostas

### O que é o FKT Vistoria?
É o módulo em preparação para organizar processos de vistoria e inspecção técnica imobiliária, relacionando o imóvel, as zonas observadas, as evidências, as medições, a análise e os relatórios.

### A quem se destina?
O primeiro público a validar são profissionais independentes e pequenas empresas que realizam vistorias e inspecções técnicas imobiliárias.

### Que informação pretende organizar?
O âmbito inclui processos, imóveis, intervenientes, vistorias por zonas, observações factuais, fotografias, documentos, medições, análise, conclusões, recomendações e versões de relatórios. A presença destas áreas no código não significa que estejam disponíveis para utilização.

### O sistema determina automaticamente a causa de uma anomalia?
Não. Deve manter separadas a observação factual, a evidência, a hipótese de causa, a análise e a conclusão assumida pelo técnico. Uma hipótese não pode ser apresentada como facto confirmado.

### Como são tratadas rectificações e adendas?
A decisão de produto é suportar ambas sem alterar o registo original. A rectificação referencia o registo corrigido, exige motivo e mantém o original consultável. A adenda acrescenta informação ao registo anterior sem o invalidar. O percurso está implementado na BD: rectificações e adendas podem ser associadas a observações, medições e entradas de análise, com motivo, conteúdo, autoria e data server-side. O registo original mantém-se inalterado. Falta validar o fluxo na aplicação publicada com utilizadores autenticados.

### Permite emitir relatórios PDF ou assinar electronicamente?
O código integrado contempla a preparação, revisão e emissão de snapshots/versionamentos de relatórios, bem como a impressão do snapshot através do browser e a opção «Imprimir / Guardar PDF». Esta saída é uma cópia de consulta gerada pelo browser: não é um PDF técnico certificado nem inclui os ficheiros originais de evidência (apenas os respectivos metadados). Não existe confirmação de assinatura electrónica. Não anunciar certificação, assinatura ou incorporação dos ficheiros originais.

### Faz avaliações do valor de mercado dos imóveis?
Não faz parte do âmbito inicial. A vistoria técnica ao estado de um imóvel é distinta da avaliação formal do seu valor de mercado.

### Faz peritagens médico-legais ou regula sinistros?
Não. Estes domínios ficam fora do âmbito inicial.

### Substitui o técnico ou certifica relatórios?
Não. A plataforma organiza informação e evidência. A competência, a análise, as conclusões, a assinatura e a responsabilidade profissional pertencem ao técnico responsável.

### Já está disponível?
Não. O FKT Vistoria continua em preparação. Os fluxos existentes no repositório ainda não foram validados integralmente na aplicação publicada nem disponibilizados para utilização geral.

## Condições para publicação

Antes de publicar respostas operacionais, confirmar:
- migrações aplicadas e verificadas na única BD autorizada (fundação, segurança, RPCs, Storage, relatórios e rectificações/adendas);
- activação reservada ao Administrador Global e bloqueada para workspaces não elegíveis;
- ensaios autenticados com perfis e workspaces distintos;
- criação de processo, imóvel, vistoria, zonas, observações, evidências e medições;
- análise, revisão, emissão e imutabilidade de versões de relatório;
- rectificações e adendas com histórico preservado;
- validação da interface em computador e telemóvel;
- estado real do deployment.

A FAQ pública deve limitar-se, entretanto, ao posicionamento, ao âmbito previsto, às exclusões e ao estado de preparação.
