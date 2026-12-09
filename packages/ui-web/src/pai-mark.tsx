import { avatarEyeRects } from "@paibot/core";
import {
  PAI_MARK_BODY_PATH,
  PAI_MARK_EYES,
  PAI_MARK_INK,
  PAI_MARK_LIME,
  PAI_MARK_SMILE_PATH,
  PAI_MARK_SMILE_WIDTH,
  PAI_MARK_VIEWBOX,
} from "@paibot/ui-tokens/mark";
import { memo, useId } from "react";
import { cn } from "./lib/utils.js";

/**
 * The product's mark: the app's own face on the sign-in page, in the sidebar, on the loading
 * screen and wherever a surface stands for the app itself. Decorative by default; pass a `label`
 * where nothing beside it names the app.
 */
export const PaiMark = memo(function PaiMark({
  size = 40,
  color = PAI_MARK_LIME,
  label,
  className,
}: {
  size?: number;
  /** The body's fill. The face keeps its ink, so it reads on every body colour. */
  color?: string;
  label?: string;
  className?: string;
}) {
  const id = useId();
  return (
    <svg
      viewBox={PAI_MARK_VIEWBOX}
      width={size}
      height={size}
      role={label ? "img" : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : "true"}
      className={cn("paibot-mark shrink-0 select-none", className)}
      style={{ flex: "none" }}
    >
      <defs>
        <radialGradient id={`pai-sheen-${id}`} cx="78%" cy="14%" r="75%">
          <stop offset="0" stopColor="white" stopOpacity=".55" />
          <stop offset=".45" stopColor="white" stopOpacity=".12" />
          <stop offset="1" stopColor="white" stopOpacity="0" />
        </radialGradient>
      </defs>
      <path d={PAI_MARK_BODY_PATH} fill={color} />
      <path d={PAI_MARK_BODY_PATH} fill={`url(#pai-sheen-${id})`} />
      <g fill={PAI_MARK_INK}>
        {avatarEyeRects(PAI_MARK_EYES).map((eye) => (
          <rect key={eye.x} {...eye} />
        ))}
      </g>
      <path
        d={PAI_MARK_SMILE_PATH}
        stroke={PAI_MARK_INK}
        strokeWidth={PAI_MARK_SMILE_WIDTH}
        strokeLinecap="round"
        fill="none"
      />
    </svg>
  );
});
