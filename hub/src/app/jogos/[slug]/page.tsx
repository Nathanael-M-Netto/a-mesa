import { GameLaunch } from "@/components/GameLaunch";

export default function LaunchPage(props: Parameters<typeof GameLaunch>[0]) {
  return <GameLaunch {...props} />;
}
