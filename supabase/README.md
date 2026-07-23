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

O multiplayer atual usa Supabase Realtime Broadcast + Presence. Não lê nem
escreve tabelas, portanto o projeto remoto vazio não precisa de SQL para abrir
salas, enviar chat ou sincronizar Poker e Blackjack.

Uma migration só deve ser adicionada quando houver uma funcionalidade que
realmente persista dados, como histórico de partidas ou perfis. Até lá,
executar SQL criaria superfície de manutenção e políticas RLS sem consumidor.
