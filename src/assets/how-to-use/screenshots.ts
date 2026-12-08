import loadVideo from "./load-video.png";
import tagEvents from "./tag-events.png";
import assignDetails from "./assign-details.png";
import reviewEvents from "./review-events.png";
import players from "./players.png";
import session from "./session.png";

export type HowToUseScreenshotId = "load-video" | "tag-events" | "assign-details" | "review-events" | "players" | "session";

// Existing local assets only. load-video/session need manual recapture; see README.md.
// Do not add recovery/Exit imports until those PNGs exist.
export const howToUseScreenshots: Partial<Record<HowToUseScreenshotId, string>> = {
  "load-video": loadVideo,
  "tag-events": tagEvents,
  "assign-details": assignDetails,
  "review-events": reviewEvents,
  players,
  session,
};
