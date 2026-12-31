import type { CSSProperties } from "react";
import { ratio } from "./operatorModel";
import type { DisplayOptions } from "./preferences";
import { display, unitAlerts, type Unit } from "./stationModel";

/** Heat and ammunition beside the sight, so the eyes can stay on the target. */
export function AimReadout({ unit, options }: { unit: Unit; options: DisplayOptions }) {
  const low = unitAlerts(unit, options);
  if (unit.heat === undefined && unit.ammo === undefined) return null;
  const side = { "--away": Math.max(options.size / 2, 8) + "%" } as CSSProperties;
  const place = { ...side, top: 50 + options.offsetY / 10 + "%" };
  const center = 50 + options.offsetX / 10 + "%";
  return (
    <>
      <span
        className={"aim-readout aim-heat" + (low.heat ? " low" : "")}
        style={{ ...place, right: `calc(100% - ${center} + var(--away))` }}
        aria-hidden="true"
      >
        <span>
          <b>{display(unit.heat)}</b>
          <small>热量</small>
        </span>
        <i>
          <em style={{ height: ratio(unit.heat ?? 0, unit.limit ?? 0) + "%" }} />
        </i>
      </span>
      <span
        className={"aim-readout aim-ammo" + (low.ammo ? " low" : "")}
        style={{ ...place, left: `calc(${center} + var(--away))` }}
        aria-hidden="true"
      >
        <span>
          <b>{display(unit.ammo)}</b>
          <small>弹量</small>
        </span>
      </span>
    </>
  );
}

export function Sight({ options }: { options: DisplayOptions }) {
  return (
    <svg
      className={"reticle " + options.sight}
      style={{
        color: options.sightColor,
        width: options.size + "%",
        left: 50 + options.offsetX / 10 + "%",
        top: 50 + options.offsetY / 10 + "%",
      }}
      viewBox="0 0 200 158"
      aria-hidden="true"
      fill="none"
    >
      <g stroke="currentColor" strokeWidth="1.7">
        {options.sight === "range" && (
          <>
            <path d="M20 79h57m46 0h57M100 49v16m0 30v9m-6-25h12m-6-6v12" />
            <path
              d="M37 75v8m11-7v6m10-7v8m10-7v6m64-6v6m10-7v8m10-7v6m11-7v8M95 111h10m-8 9h6m-8 9h10m-8 9h6"
              strokeWidth="1"
            />
            <path d="M86 68v-3h4m20 0h4v3m-28 22v3h4m20 0h4v-3" strokeWidth="2" />
          </>
        )}
        {options.sight === "cross" && (
          <path d="M68 79h23m18 0h23M100 47v23m0 18v23" strokeWidth="2.5" />
        )}
        {options.sight === "ring" && (
          <>
            <circle cx="100" cy="79" r="20" />
            <path d="M64 79h22m28 0h22m-36-36v22m0 28v22" />
          </>
        )}
      </g>
      <circle cx="100" cy="79" r={options.sight === "dot" ? 3 : 1.8} fill="currentColor" />
    </svg>
  );
}
