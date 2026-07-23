import { GameLaunch } from "@/components/GameLaunch";

export default function Launch3DPage(props: Omit<Parameters<typeof GameLaunch>[0], "preferredView">) {
  return <GameLaunch {...props} preferredView="3d" />;
}
