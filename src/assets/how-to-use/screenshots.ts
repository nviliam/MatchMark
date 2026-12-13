import players from "./players.png";
import tagEvents from "./tag-events.png";
import reviewEvents from "./review-events.png";

export type HowToUseScreenshotId = "players" | "tag-events" | "review-events";

// Only current, helpful assets are shown. Recapture requirements are in README.md.
export const howToUseScreenshots: Partial<Record<HowToUseScreenshotId, string>> = {
  players,
  "tag-events": tagEvents,
  "review-events": reviewEvents,
};
