import { SIDE_NAMES, type Alliance } from "../../state/live/season27Telemetry";

// Rendered by scripts/art/units.py. A picture is found by its file name, <id>-<team>.webp,
// so replacing or adding one needs no change here.
const PICTURES = import.meta.glob<string>("../../assets/season27/units/*.webp", {
  eager: true,
  import: "default",
});

/** Portrait of a robot. Classes without a picture get their silhouette. */
export function Portrait({ id, team, icon }: { id: string; team: Alliance; icon?: string }) {
  const src = PICTURES["../../assets/season27/units/" + id + "-" + team + ".webp"];
  return (
    <span className="portrait" aria-hidden="true">
      {src ? <img src={src} alt="" draggable={false} /> : icon && <UnitIcon kind={icon} />}
    </span>
  );
}

/** Alert text with its numbers set large in the instrument face. */
export function FigureText({ text }: { text: string }) {
  return text.split(/(\d+)/).map((part, i) => (i % 2 ? <b key={i}>{part}</b> : part));
}

/** Event text with the two team names in their colours. A count stays on the line of its unit. */
export function TeamText({ text }: { text: string }) {
  return text
    .replace(/(\d) (?=[号臂环])/g, "$1\u00a0")
    .split(/(红方|蓝方)/)
    .map((part, i) => {
      const side = (["red", "blue"] as const).find((s) => SIDE_NAMES[s] === part);
      return side ? (
        <b key={i} className={"team-word " + side}>
          {part}
        </b>
      ) : (
        part
      );
    });
}

export function UnitIcon({ kind }: { kind: string }) {
  return (
    <svg className="unit-icon" viewBox="0 0 42 32" fill="currentColor" aria-hidden="true">
      {kind === "drone" ? (
        <path d="M3 5h14v3h-6v4l10 3 10-3V8h-6V5h14v3h-5v7l-8 4-1 5h-8l-1-5-8-4V8H3zm14 21h8v2h-8z" />
      ) : kind === "sentry" ? (
        <path
          fillRule="evenodd"
          d="M9 3h24l4 5v6l-4 3H9l-4-3V8zm3 5v5h7V8zm11 0v5h7V8zm-5 11h6v3h5l5 4v3H8v-3l5-4h5zm-9 3-5 4H1V14h2l6 6zm24 0 5 4h3V14h-2l-6 6z"
        />
      ) : kind === "heavy" || kind === "hero" || kind === "engineer" ? (
        <path
          fillRule="evenodd"
          d="M17 1h8v7h6l3 6-4 4H12l-4-4 3-6h6zm-5 11 2 3h14l2-3zM5 16l5 4h22l5-4v9l-6 5H11l-6-5zm9 7 2 4h10l2-4zM0 12h4v15H0zm38 0h4v15h-4z"
        />
      ) : (
        <path
          fillRule="evenodd"
          d="M16 4h4V1h3v3h4l4 6-2 6H13l-2-6zm1 4v4h8V8zM7 16l6 3h16l6-3-2 9-5 4H14l-5-4zm8 6 2 4h8l2-4zM2 14l4 2 2 10-2 4H2zm38 0-4 2-2 10 2 4h4z"
        />
      )}
    </svg>
  );
}
