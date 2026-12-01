# FKT Demo — campos dos formulários Lex, Vet e Dev (auditoria estática)

**Data:** 01-12-2026  
**Base:** componentes/páginas lidos directamente em `main`.  
**Limite:** apenas campos visíveis e regras explícitas no frontend; constraints, RLS e cobertura total por módulo permanecem por validar.

## Lex

### Novo processo — `components/ProcessoNovoDialog.tsx`

- Título: obrigatório por validação `trim()` antes de submeter.
- Tipo: predefinição `cível`; opções `cível`, `penal`, `administrativo`, `laboral`, `outro`.
- Tribunal: opcional; vazio convertido em null.
- Criação através de `useCreateProcesso`, tabela `juridico_processos`.

### Partes — `components/FIRACSections.tsx`

- Nome: obrigatório.
- Tipo: predefinição `cliente`; opções cliente, contraparte, testemunha, perito, outro.
- NIF, contacto, mandatário e notas: opcionais.
- Os exemplos Demo devem usar nomes e NIFs inequivocamente fictícios, não números de identificação reais ou válidos de terceiros.

### Documentos do processo

- Ficheiro: obrigatório no formulário.
- Nome a apresentar: opcional; se vazio, o formulário pode usar o nome do ficheiro seleccionado.
- Categoria: predefinição `prova`; opções petição, contestação, réplica, despacho, sentença, acórdão, correspondência, prova, outro.
- Data do documento e notas: opcionais.
- O fluxo envolve ficheiro e Storage; não basta inserir metadados para representar um anexo funcional.

### Factos

- Descrição factual: obrigatória.
- Estado de validação: predefinição `por_confirmar`; opções `por_confirmar`, `confirmado`, `contestado`, `nao_provado`.
- Data do facto, origem e notas: opcionais.
- Pode associar intervenientes e documentos como evidência.
- Os cenários devem preservar distinção entre alegação, facto confirmado, facto contestado e facto não provado.

### Questões jurídicas

- Título e pergunta jurídica: obrigatórios.
- Ordem: numérica, predefinição 0.
- Questões podem ligar-se a factos e fontes existentes; não criar relações sem coerência com o processo.

### Fontes

- Tipo: predefinição `legislacao`; opções legislação, jurisprudência, doutrina, outro.
- Título: obrigatório.
- Entidade, referência, jurisdição (predefinição Portugal), URL, documento associado e notas: opcionais.

### Aplicações jurídicas

- Questão jurídica: seleccionada a partir das questões do processo.
- Raciocínio: obrigatório.
- Argumentos favoráveis, argumentos contrários, pressupostos e lacunas: opcionais.
- Factos e fontes são ligados separadamente à aplicação e devem estar previamente associados à questão.
- A conclusão pode ser geral ou associada a uma questão/aplicação; texto da conclusão é obrigatório.
- O ciclo de estado, snapshots e eventos de conclusão utiliza as RPCs próprias do módulo. Não simular eventos/snapshots por inserts directos.

## Vet

### Novo animal — `pages/NovoAnimal.tsx`

- Nome: obrigatório.
- Raça, sexo (`macho`/`femea`), data de nascimento, número de chip, número LOP, nome do proprietário, contacto e observações: opcionais no frontend.
- Campos vazios são enviados como null.
- Criação via `useCreateAnimal`, tabela `canil_animais`.

### Registo clínico — `components/RegistoClinicoForm.tsx`

- Tipo: predefinição `vacina`; opções vacina, desparasitação, consulta, cirurgia, outro.
- Descrição: opcional.
- Data do registo: obrigatória, predefinida para a data actual.
- Próxima data, produto, veterinário e custo: opcionais.
- Inserção via `useCreateRegistoClinico`, tabela `canil_registos_clinicos`.
- Para demonstração, usar dados claramente ilustrativos e não representar actos clínicos fictícios como registos médicos reais.

### Nova reserva — `pages/NovaReserva.tsx`

- Animal: obrigatório.
- Data de entrada e data de saída: obrigatórias.
- Box, preço por dia e instruções: opcionais.
- Preço convertido para número quando preenchido; os restantes vazios são enviados como null.
- Criação via `useCreateReserva`, tabela `canil_reservas`.
- A relação animal/reserva tem de apontar para animal do mesmo workspace e as datas têm de ser cronologicamente coerentes.

## Dev

### Novo projecto — `pages/NovoProjecto.tsx`

- Nome: obrigatório.
- Descrição, URL de repositório, URL de documentação, URL de deploy, versão actual e stack: opcionais.
- URLs preenchidos têm de começar por `http://` ou `https://`.
- Stack é convertida numa lista separada por vírgulas, removendo elementos vazios.
- Criação via `useCreateProjecto`, tabela `dev_projectos`.

### Novo ADR — `components/ADRForm.tsx`

- Título: obrigatório por validação `trim()`.
- Contexto, problema, alternativas, análise e decisão: campos de texto opcionais no formulário.
- Estado inicial atribuído pelo código: `proposto`.
- Criação via `useCreateAdr`, tabela `dev_adrs`, ligada ao projecto por `projecto_id`.
- O formulário de novo ADR é aberto a partir de um projecto; não criar ADRs órfãos.

## Lacunas por fechar

1. Lex: formulários completos de actos processuais e prazos, secções de conclusão/versionamento, anexos/Storage, validações e campos não visíveis nos componentes resumidos.
2. Vet: campos de reprodução/ninhadas, genealogia, alertas/vacinas, detalhes da ficha animal e eventuais regras de chip/LOP ainda não auditados.
3. Dev: criação/edição de issues/tarefas, estados, prioridades, relações com projecto e comentários/anexos ainda não auditados.
4. Os imports e formulários não provam NOT NULL, CHECK, UNIQUE, FK, triggers nem RLS.
5. Não foram executadas escritas, seeds ou testes runtime. Não aplicar dados à produção.
