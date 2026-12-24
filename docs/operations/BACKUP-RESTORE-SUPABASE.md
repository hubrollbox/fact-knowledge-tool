# Cópias locais de segurança — Supabase FKT

**Estado deste procedimento:** documentado; ainda não executado nem testado.  
**Âmbito:** exportação lógica PostgreSQL e cópia separada dos ficheiros Supabase Storage.  
**Destino:** disco físico controlado pelo responsável FKT. Não guardar cópias no repositório Git.

## 1. Regras

- Executar a rotina diariamente e após alterações relevantes, sempre que possível.
- Usar um disco físico cifrado, com acesso restrito. Manter, se existir, uma segunda cópia física separada.
- Nunca colocar palavras-passe, connection strings, tokens ou chaves em scripts, commits, issues ou logs.
- Não apagar cópias antigas antes de confirmar a integridade da nova cópia.
- Uma exportação concluída não equivale a um restauro testado.
- A cópia PostgreSQL não contém os objectos binários do Storage.
- Este procedimento não cria agendamento automático: exige execução diária por uma pessoa até existir uma solução de automação aprovada.
- **A exportação da base de dados e a cópia do Storage são operações separadas; este procedimento não cria, por si só, um ponto de recuperação transaccionalmente consistente.**

## 1.1 Consistência entre PostgreSQL e Storage

Os metadados dos ficheiros residem na base de dados, enquanto o conteúdo binário é guardado no Storage. Se houver uploads, eliminações ou alterações durante a exportação/cópia, a base de dados e os objectos copiados podem representar estados diferentes.

Para cada execução:

1. Definir uma janela de cópia e registar a hora de início/fim em UTC.
2. Sempre que operacionalmente possível, suspender temporariamente operações que alterem ficheiros (upload, substituição, movimento e eliminação) durante a exportação PostgreSQL e a cópia Storage. Não suspender leitura/download.
3. Se não for possível suspender essas operações, identificar a cópia como **não consistente no tempo** e não a considerar um ponto de recuperação validado; será necessária reconciliação adicional de metadados e objectos.
4. Registar a janela e qualquer actividade de escrita que tenha ocorrido.
5. Só considerar a recuperação comprovada depois de um restauro de teste que valide conjuntamente registos e ficheiros.

A pausa de operações não está automatizada nem implementada por este runbook. Não alterar permissões, activar manutenção ou bloquear uploads em produção sem autorização e procedimento operacional próprios.

- Executar a rotina diariamente e após alterações relevantes, sempre que possível.
- Usar um disco físico cifrado, com acesso restrito. Manter, se existir, uma segunda cópia física separada.
- Nunca colocar palavras-passe, connection strings, tokens ou chaves em scripts, commits, issues ou logs.
- Não apagar cópias antigas antes de confirmar a integridade da nova cópia.
- Uma exportação concluída não equivale a um restauro testado.
- A cópia PostgreSQL não contém os objectos binários do Storage.
- Este procedimento não cria agendamento automático: exige execução diária por uma pessoa até existir uma solução de automação aprovada.

## 2. Preparação única

Instalar a Supabase CLI e Docker Desktop. A documentação Supabase indica que `supabase db dump` executa o `pg_dump` num contentor Docker.

No painel do projecto FKT, abrir **Connect** e obter a connection string PostgreSQL. Usar preferencialmente o Session pooler, conforme a documentação Supabase. Definir a variável `DATABASE_URL` apenas na sessão local do terminal, sem a escrever num ficheiro versionado:

```bash
export DATABASE_URL='CONNECTION_STRING_DO_PROJECTO'
```

Não partilhar o valor desta variável. Se a palavra-passe tiver sido exposta, rodá-la.

## 3. Exportação PostgreSQL

Executar no terminal, com a CLI autenticada/configurada e Docker disponível:

```bash
set -euo pipefail

DATE="$(date -u +%Y-%m-%d)"
BACKUP_ROOT="/caminho/para/disco-fisico/FKT-backups"
DEST="$BACKUP_ROOT/$DATE"

mkdir -p "$DEST/storage"
umask 077

supabase db dump --db-url "$DATABASE_URL" -f "$DEST/roles.sql" --role-only
supabase db dump --db-url "$DATABASE_URL" -f "$DEST/schema.sql"
supabase db dump --db-url "$DATABASE_URL" -f "$DEST/data.sql" --use-copy --data-only -x "storage.buckets_vectors" -x "storage.vector_indexes"

test -s "$DEST/roles.sql"
test -s "$DEST/schema.sql"
test -s "$DEST/data.sql"

(
  cd "$DEST"
  sha256sum roles.sql schema.sql data.sql > SHA256SUMS.txt
)
```

Substituir `/caminho/para/disco-fisico/FKT-backups` pelo caminho real do disco. Confirmar que o destino está efectivamente no disco externo e não no disco interno do computador.

**Limite importante:** a CLI aplica filtros aos esquemas geridos pela Supabase. Estes ficheiros são exportações lógicas e não devem ser tratados, sem validação adicional, como uma imagem integral de todos os componentes geridos da plataforma. Confirmar sempre a documentação actual da CLI antes de alterar o procedimento.

## 4. Cópia independente do Storage

A cópia dos ficheiros é uma operação separada. No Dashboard do projecto:

1. Abrir **Storage > Files**.
2. Percorrer todos os buckets, incluindo os privados.
3. Descarregar os objectos para a estrutura local `storage/NOME_DO_BUCKET/caminho/do/objecto`, preservando os nomes e pastas.
4. Registar buckets vazios e objectos que não tenham sido possíveis descarregar.
5. Não considerar a tarefa concluída enquanto todos os objectos inventariados não estiverem copiados.

Depois de descarregar os ficheiros, gerar checksums na pasta da cópia:

```bash
cd "$DEST"
find storage -type f -print0 | sort -z | xargs -0 sha256sum > STORAGE-SHA256SUMS.txt
```

A interface do Dashboard pode exigir descarregamentos individuais. Para cópias em massa, a Supabase documenta clientes compatíveis com S3, como rclone ou Cyberduck; activar/configurar esse acesso fica sujeito a decisão própria e não faz parte deste procedimento.

## 5. Registo diário

Em cada execução, guardar em `$DEST/README.txt`:

- Data e hora (UTC).
- Responsável pela cópia.
- Resultado de cada exportação PostgreSQL.
- Lista de buckets percorridos e número de objectos descarregados por bucket.
- Objectos em falta ou erros.
- Resultado da verificação dos checksums.
- Identificação física do disco onde ficou a cópia.

Não incluir credenciais ou dados pessoais no registo.

## 6. Verificação e recuperação

- Verificar os checksums com `sha256sum -c SHA256SUMS.txt` e `sha256sum -c STORAGE-SHA256SUMS.txt`, nos respectivos directórios.
- Manter as cópias protegidas e separadas do ambiente de produção.
- Um restauro deve ser feito primeiro num projecto/ambiente de teste, nunca directamente em produção.
- Registar a data, duração, erros e validações funcionais do restauro.
- Até existir um restauro bem-sucedido e documentado, o procedimento não satisfaz o critério de recuperação testada.

## 7. Estado conhecido e limitações

- Plano da organização Supabase confirmado como Free na verificação de 19/12/2026; não assumir backups automáticos diários nem PITR pago.
- Os backups geridos da base de dados não incluem objectos do Storage.
- A cópia local descrita neste documento ainda não foi executada, automatizada ou testada.
- Não foi criado destino externo, não foi alterado o plano e não foi activado PITR.

## Referências oficiais

- [Database Backups](https://supabase.com/docs/guides/platform/backups)
- [Backup and Restore using the CLI](https://supabase.com/docs/guides/platform/migrating-within-supabase/backup-restore)
- [CLI — supabase db dump](https://supabase.com/docs/reference/cli/supabase-db-dump)
- [Download Storage Objects](https://supabase.com/docs/guides/storage/management/download-objects)
- [CLI — supabase storage cp](https://supabase.com/docs/reference/cli/supabase-storage-cp)
