import type { ComponentProps, CSSProperties } from "react";
import { ratio } from "./operatorModel";

/** Range input filled up to its value, or from zero when it runs both ways. CSS alone
 * cannot read the value. */
export function Slider({
  value,
  min,
  max,
  ...rest
}: Omit<ComponentProps<"input">, "type" | "style"> & { value: number; min: number; max: number }) {
  const place = (v: number) => ratio(v - min, max - min) / 100;
  return (
    <input
      type="range"
      className="slider"
      value={value}
      min={min}
      max={max}
      style={{ "--from": place(Math.max(min, 0)), "--at": place(value) } as CSSProperties}
      {...rest}
    />
  );
}
