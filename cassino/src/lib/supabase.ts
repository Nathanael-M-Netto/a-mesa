import { createClient } from "@supabase/supabase-js";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

/** Sem as chaves o salão continua funcionando — só sem sala compartilhada. */
export const isSupabaseConfigured = Boolean(url && anonKey);

export const supabase = createClient(
  url ?? "https://placeholder.supabase.co",
  anonKey ?? "placeholder-anon-key",
  {
    realtime: {
      // Mesmo tuning da família (FDP/SP/La Corte/A Mesa): NAT/operadora derruba
      // socket ocioso antes dos 25s padrão; backoff rápido no retorno.
      heartbeatIntervalMs: 15000,
      reconnectAfterMs: (tries: number) => Math.min(1000 * 2 ** (tries - 1), 10000),
    },
  }
);
