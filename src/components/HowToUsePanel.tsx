import { useTranslation } from "../i18n/useTranslation";
import type { Translate } from "../i18n/translations";
import { useEffect, useRef } from "react";
import ExpandableScreenshot from "./ExpandableScreenshot";
import {
  howToUseScreenshots,
  type HowToUseScreenshotId,
} from "../assets/how-to-use/screenshots";

type Props = { onClose: () => void };

// Only these trusted translation strings use **emphasis**; render React nodes, never HTML.
function emphasize(copy: string) {
  return copy.split(/(\*\*[^*]+\*\*)/g).map((part, index) =>
    part.startsWith("**") ? <strong key={index}>{part.slice(2, -2)}</strong> : part);
}

const createSteps = (t: Translate): readonly {
  id: string;
  title: string;
  paragraphs: readonly string[];
  screenshot?: { id: HowToUseScreenshotId; alt: string };
}[] => [
  { id: "load-video", title: t("help.load.title"), paragraphs: [
    t("help.load.description", { newAnalysis: t("landing.select"), loadAnalysis: t("session.import") }),
    t("help.load.privacy"),
  ] },
  { id: "players", title: t("help.players.title"), paragraphs: [
    t("help.players.description", { players: t("nav.players") }),
  ], screenshot: { id: "players", alt: t("help.players.alt") } },
  { id: "tag-events", title: t("help.tag.title"), paragraphs: [
    t("help.tag.description", { pass: t("events.pass"), shot: t("events.shot"), dribble: t("events.dribble"), tackle: t("events.tackle") }),
    t("help.tag.details"),
  ], screenshot: { id: "tag-events", alt: t("help.tag.alt") } },
  { id: "review-events", title: t("help.review.title"), paragraphs: [
    t("help.review.description"), t("help.review.mode", { events: t("nav.events"), review: t("review.label") }),
  ], screenshot: { id: "review-events", alt: t("help.review.alt") } },
  { id: "quick-seek", title: t("help.seek.title"), paragraphs: [t("help.seek.description"), t("help.seek.hint")] },
  { id: "save", title: t("help.save.title"), paragraphs: [
    t("help.save.autosave"), t("help.save.export", { save: t("nav.session") }), t("help.save.continue"),
  ] },
];

export default function HowToUsePanel({ onClose }: Props) {
  const { t } = useTranslation();
  const steps = createSteps(t);
  const dialogRef = useRef<HTMLDialogElement | null>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    // Native modal behavior supplies focus containment and an inert background.
    dialog?.showModal();
    return () => {
      if (dialog?.open) dialog.close();
    };
  }, []);

  function closePanel() {
    // Close the native modal before returning focus to its launcher.
    dialogRef.current?.close();
    onClose();
  }

  return (
    <dialog
      className="how-to-use-panel"
      id="how-to-use-panel"
      ref={dialogRef}
      aria-modal="true"
      aria-labelledby="how-to-use-title"
      aria-describedby="how-to-use-intro"
      onCancel={(event) => {
        event.preventDefault();
        event.stopPropagation();
        closePanel();
      }}
      onClick={(event) => event.stopPropagation()}
    >
      <header className="how-to-use-header">
        <div>
          <h2 id="how-to-use-title">{t("help.title")}</h2>
          <p id="how-to-use-intro">{t("help.intro")}</p>
        </div>
        <button
          className="how-to-use-close"
          type="button"
          autoFocus
          onClick={closePanel}
        >{t("common.close")}</button>
      </header>
      <div
        className="how-to-use-content"
        role="region"
        aria-label={t("help.region")}
        tabIndex={0}
      >
        {steps.map((step, index) => (
          <section className={step.screenshot ? "how-to-use-step" : "how-to-use-step how-to-use-step-text"}
            key={step.id} aria-labelledby={`how-to-use-${step.id}`}>
            <div>
              <h3 id={`how-to-use-${step.id}`}>{index + 1}. {step.title}</h3>
              {step.paragraphs.map((paragraph, paragraphIndex) => <p key={paragraphIndex}>{emphasize(paragraph)}</p>)}
            </div>
            {step.screenshot && <ExpandableScreenshot id={step.screenshot.id}
              src={howToUseScreenshots[step.screenshot.id]} alt={step.screenshot.alt} title={step.title} />}
          </section>
        ))}
      </div>
    </dialog>
  );
}
