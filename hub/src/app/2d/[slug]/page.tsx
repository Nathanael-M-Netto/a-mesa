import { GameLaunch } from "@/components/GameLaunch";

export default function Launch2DPage(props: Omit<Parameters<typeof GameLaunch>[0], "preferredView">) {
  return <GameLaunch {...props} preferredView="2d" />;
}
