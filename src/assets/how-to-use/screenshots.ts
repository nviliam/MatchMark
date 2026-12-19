import type { Language } from "../../i18n/translations";
import section1en from "./01_eng.png";
import section1hu from "./01_hun.png";
import section2en from "./02_eng.png";
import section2hu from "./02_hun.png";
import section3en from "./03_eng.png";
import section3hu from "./03_hun.png";
import section4en from "./04_eng.png";
import section4hu from "./04_hun.png";
import section5en from "./05_eng.png";
import section5hu from "./05_hun.png";

export type HowToUseScreenshotId = "load-video" | "players" | "tag-events" | "review-events" | "save";

// Chapter order is shared; only asset selection depends on the interface language.
export const howToUseScreenshots: Record<Language, Partial<Record<HowToUseScreenshotId, string>>> = {
  en: {
    "load-video": section1en,
    "players": section2en,
    "tag-events": section3en,
    "review-events": section4en,
    "save": section5en,
  },
  hu: {
    "load-video": section1hu,
    "players": section2hu,
    "tag-events": section3hu,
    "review-events": section4hu,
    "save": section5hu,
  },
};
