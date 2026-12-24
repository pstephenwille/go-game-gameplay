import { createRematchNotifier } from "../notify-about-rematch.ts";
import { openPlayerNotifier } from "./notifier.ts";

export const handler = createRematchNotifier(openPlayerNotifier());
