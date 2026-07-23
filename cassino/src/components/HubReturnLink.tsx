// Enquanto os apps ainda são independentes, o hub roda na 3100 em dev e o
// Cassino na 3000. NEXT_PUBLIC_HUB_URL continua sendo a fonte explícita.
const DEFAULT_HUB_URL = process.env.NODE_ENV === "development"
  ? "http://localhost:3100/3d"
  : "https://a-mesa.vercel.app/3d";

export function HubReturnLink({ compact = false }: { compact?: boolean }) {
  const hubUrl = process.env.NEXT_PUBLIC_HUB_URL || DEFAULT_HUB_URL;
  return (
    <a className={compact ? "hub-return-link is-compact" : "hub-return-link"} href={hubUrl}>
      <span>← A MESA</span>
      {!compact && <strong>LOBBY GERAL</strong>}
    </a>
  );
}
