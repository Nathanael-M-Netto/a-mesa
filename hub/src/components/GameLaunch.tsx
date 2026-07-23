import { notFound, redirect } from "next/navigation";
import { GAMES_BY_ID } from "@/lib/games";

type Query = Record<string, string | string[] | undefined>;

export async function GameLaunch({
  params,
  searchParams,
  preferredView,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<Query>;
  preferredView?: "2d" | "3d";
}): Promise<never> {
  const { slug } = await params;
  const game = GAMES_BY_ID.get(slug);
  if (!game?.playUrl) notFound();

  const target = new URL(game.playUrl, "https://a-mesa.local");
  for (const [key, raw] of Object.entries(await searchParams)) {
    if (raw === undefined) continue;
    target.searchParams.delete(key);
    for (const value of Array.isArray(raw) ? raw : [raw]) target.searchParams.append(key, value);
  }
  if (preferredView) target.searchParams.set("view", preferredView);

  const destination = target.origin === "https://a-mesa.local"
    ? `${target.pathname}${target.search}${target.hash}`
    : target.toString();
  return redirect(destination);
}
