import { useTranslation } from "../i18n/useTranslation";
import type { Translate } from "../i18n/translations";
import { useEffect, useRef } from "react";
import ExpandableScreenshot from "./ExpandableScreenshot";
import {
  howToUseScreenshots,
  type HowToUseScreenshotId,
} from "../assets/how-to-use/screenshots";

type Props = { onClose: () => void };

const createSteps = (t: Translate): readonly {
  id: HowToUseScreenshotId;
  title: string;
  description: string;
  screenshotAlt: string;
}[] => [
  {
    id: "load-video",
    title: t("help.load.title"),
    description:
      t("help.load.description"),
    screenshotAlt: t("help.load.alt"),
  },
  {
    id: "tag-events",
    title: t("help.tag.title"),
    description:
      t("help.tag.description"),
    screenshotAlt:
      t("help.tag.alt"),
  },
  {
    id: "assign-details",
    title: t("help.details.title"),
    description:
      t("help.details.description"),
    screenshotAlt:
      t("help.details.alt"),
  },
  {
    id: "review-events",
    title: t("help.review.title"),
    description:
      t("help.review.description"),
    screenshotAlt:
      t("help.review.alt"),
  },
  {
    id: "players",
    title: t("help.players.title"),
    description:
      t("help.players.description"),
    screenshotAlt:
      t("help.players.alt"),
  },
];

const quickSeek = [
  { key: "2", seconds: "1.2" },
  { key: "3", seconds: "1.5" },
  { key: "4", seconds: "2.0" },
] as const;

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
        {steps.map((step) => (
          <section
            className="how-to-use-step"
            key={step.id}
            aria-labelledby={`how-to-use-${step.id}`}
          >
            <div>
              <h3 id={`how-to-use-${step.id}`}>{step.title}</h3>
              <p>{step.description}</p>
            </div>
            <ExpandableScreenshot id={step.id} src={howToUseScreenshots[step.id]}
              alt={step.screenshotAlt} title={step.title.replace(/^\d+\.\s*/, "")} />
          </section>
        ))}
        <section
          className="how-to-use-step how-to-use-session"
          aria-labelledby="how-to-use-session-title"
        >
          <div className="how-to-use-session-copy">
            <h3 id="how-to-use-session-title">{t("help.session.title")}</h3>
            <p>{t("help.session.export")}</p>
            <p>{t("help.session.import")}</p>
            <p>{t("help.session.exit")}</p>
            <p>{t("help.session.reattach")}</p>
            <p>
              <strong>{t("help.session.noVideo")}</strong>{" "}{t("help.session.metadata")}</p>
            <p aria-label={t("help.session.workflowLabel")}>{t("help.session.workflow")}</p>
            <p className="how-to-use-session-warning">{t("help.session.autosave")}{" "}{t("help.session.backup")}{" "}{t("help.session.videoRecovery")}</p>
          </div>
          <ExpandableScreenshot id="session" src={howToUseScreenshots.session}
            alt={t("help.session.alt")}
            title={t("help.session.imageTitle")} />
        </section>
        <section
          className="how-to-use-shortcuts"
          aria-labelledby="how-to-use-shortcuts-title"
        >
          <h3 id="how-to-use-shortcuts-title">{t("help.shortcuts.title")}</h3>
          <p>{t("help.shortcuts.intro")}</p>
          <p>{t("help.shortcuts.events")}</p>
          <div className="how-to-use-shortcut-grid">
            {quickSeek.map(({ key, seconds }) => (
              <div className="how-to-use-seek-pair" key={key}>
                <div className="how-to-use-shortcut-row">
                  <span className="how-to-use-keys">
                    <kbd>{key}</kbd>
                  </span>
                  <span>{t("help.forward", { seconds })}</span>
                </div>
                <div className="how-to-use-shortcut-row">
                  <span className="how-to-use-keys">
                    <kbd>Shift</kbd>
                    <span>+</span>
                    <kbd>{key}</kbd>
                  </span>
                  <span>{t("help.rewind", { seconds })}</span>
                </div>
              </div>
            ))}
          </div>
          <div className="how-to-use-save-shortcuts">
            <strong>{t("help.saveCurrent")}</strong>
            <div className="how-to-use-shortcut-row">
              <span className="how-to-use-keys">
                <kbd>Ctrl</kbd>
                <span>+</span>
                <kbd>Enter</kbd>
              </span>
              <span>Windows / Linux</span>
            </div>
            <div className="how-to-use-shortcut-row">
              <span className="how-to-use-keys">
                <kbd>Cmd</kbd>
                <span>+</span>
                <kbd>Enter</kbd>
              </span>
              <span>macOS</span>
            </div>
            <p>{t("help.saveAvailable")}</p>
          </div>
        </section>
      </div>
    </dialog>
  );
}
