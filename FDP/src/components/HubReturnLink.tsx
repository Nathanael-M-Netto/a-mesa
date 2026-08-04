// Quem chega no FDP vindo do salão precisa conseguir voltar. Mesmo contrato do
// Cassino (`NEXT_PUBLIC_HUB_URL`), pra migalha ser a mesma nos dois jogos
// internos da Mesa. Em dev o hub roda na 3100; o FDP, na 3001.
const DEFAULT_HUB_URL = process.env.NODE_ENV === 'development'
  ? 'http://localhost:3100/3d'
  : 'https://a-mesa.vercel.app/3d';

export function HubReturnLink({ compact = false }: { compact?: boolean }) {
  const hubUrl = process.env.NEXT_PUBLIC_HUB_URL || DEFAULT_HUB_URL;
  return (
    <a
      href={hubUrl}
      className={`inline-flex items-center gap-1.5 text-cream/55 hover:text-gold
                  transition-colors ${compact ? 'text-[10px]' : 'text-xs'}`}
    >
      <span className="tracking-widest">← A MESA</span>
      {!compact && <strong className="text-cream/35 font-normal">lobby geral</strong>}
    </a>
  );
}
