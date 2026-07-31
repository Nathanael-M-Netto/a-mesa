# Supabase — A Mesa e Cassino

O Hub e o Cassino compartilham o projeto remoto. As credenciais publicáveis
ficam apenas em `hub/.env.local` e `cassino/.env.local`; ambos são ignorados
pelo Git.

## Vincular o CLI

```bash
cd /Users/nathanael.mariano-ext/Sites/fdp
npm run supabase:login
npm run supabase:link
npm run supabase:check
```

Os mesmos scripts também podem ser executados dentro de `hub/`; o workspace
encaminha a chamada para a configuração única da raiz.

`supabase:link` solicita a senha real do Postgres quando necessário. A URL com
`[YOUR-PASSWORD]` é apenas um modelo e não deve ser salva no repositório.

## Estado do schema

O multiplayer atual usa Supabase Realtime Broadcast + Presence e funciona sem
SQL. A migration `migrations/20260731000000_mesa_core.sql` adiciona
persistência OPCIONAL — salas que sobrevivem à queda do host, retomada por
código e histórico de partidas (base do ranking da firma). O app só passa a
ler/gravar quando essas features forem ligadas; criar as tabelas antes deixa o
banco pronto para isso.

Tabelas: `mesa_rooms`, `mesa_room_players`, `mesa_matches`. RLS liberada para
`anon` (os jogos não têm login — o navegador usa a chave publicável), exclusão
só pelo `service_role`. Este banco é das ZONAS conectadas (A Mesa, FDP,
Cassino); jogos externos têm banco próprio.

## Aplicar o schema

Com o CLI vinculado (`npm run supabase:link`):

```bash
supabase db push          # aplica as migrations no projeto remoto
```

Ou cole o conteúdo de `migrations/20260731000000_mesa_core.sql` no **SQL
Editor** do painel Supabase e rode. A limpeza de salas ociosas é a função
`mesa_prune_stale_rooms(12)` — agende via cron (`pg_cron` ou Scheduled
Functions) se quiser varrer salas mortas automaticamente.
