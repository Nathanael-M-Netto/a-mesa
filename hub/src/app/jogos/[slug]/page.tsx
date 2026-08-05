import { GameLaunch } from "@/components/GameLaunch";

// A página de rota só pode declarar `params` e `searchParams`: o Next confere
// a assinatura do componente contra o PageProps gerado, e herdar o tipo inteiro
// do GameLaunch arrastava `preferredView` pra dentro dela — o que reprova o
// build. Aqui a preferência não é forçada; quem quer fixar usa /2d/[slug] ou
// /3d/[slug].
export default function LaunchPage(props: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  return <GameLaunch {...props} />;
}
