import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Cassino — Poker & Blackjack",
    short_name: "Cassino",
    description: "O cassino fictício dos jogos da firma.",
    start_url: "/cassino",
    display: "standalone",
    background_color: "#071611",
    theme_color: "#071611",
  };
}
