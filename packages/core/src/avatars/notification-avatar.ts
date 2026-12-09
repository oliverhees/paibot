import { BotAvatarValueSchema, isBotAvatarFileUrl, parseBotAvatarValue } from "@paibot/contracts";
import { lightTokens } from "@paibot/ui-tokens";
import {
  PAI_MARK_BODY_PATH,
  PAI_MARK_EYES,
  PAI_MARK_INK,
  PAI_MARK_SMILE_PATH,
  PAI_MARK_SMILE_WIDTH,
  PAI_MARK_VIEWBOX,
} from "@paibot/ui-tokens/mark";
import type { AvatarEyes } from "./avatar-shape.js";
import {
  avatarEyeRects,
  avatarIdentitySeed,
  ORGANIC_AVATAR_EYES,
  ORGANIC_AVATAR_VIEWBOX,
  organicAvatarEyeTilt,
  organicAvatarPath,
} from "./avatar-shape.js";
import { botEyeInk, resolvePersonaColorDef } from "./bot-avatar-colors.js";
import {
  SHIPPED_BOT_AVATAR_EYES,
  SHIPPED_BOT_AVATAR_VIEWBOX,
  shippedBotAvatarShapePath,
} from "./bot-avatar-shapes.js";

/** A static notification portrait, with the same identity, saved photo and silhouette as chat. */
export function notificationAvatarSource(bot: {
  id: string;
  color: string;
  avatarSet?: string | null;
}): string {
  if (isBotAvatarFileUrl(bot.color)) return bot.color;
  const parsed = BotAvatarValueSchema.safeParse(bot.color).success
    ? parseBotAvatarValue(bot.color)
    : null;
  if (parsed?.kind === "image") return parsed.imageUrl;
  const color = resolvePersonaColorDef(
    bot.id,
    parsed && "color" in parsed ? parsed.color : bot.color,
  ).hex;
  // A push has no page behind cut-out eyes, so the eyes are inked as on a light page.
  let viewBox: string;
  let body: string;
  if (parsed?.kind === "shape") {
    viewBox = SHIPPED_BOT_AVATAR_VIEWBOX;
    body = `<path d="${shippedBotAvatarShapePath(parsed.shapeIndex)}" fill="${color}"/>${barEyes(SHIPPED_BOT_AVATAR_EYES, botEyeInk(color, lightTokens))}`;
  } else if (bot.avatarSet === "paibot") {
    // The mark keeps its own ink for eyes and mouth, so it reads on any body colour.
    viewBox = PAI_MARK_VIEWBOX;
    body =
      `<path d="${PAI_MARK_BODY_PATH}" fill="${color}"/>${barEyes(PAI_MARK_EYES, PAI_MARK_INK)}` +
      `<path d="${PAI_MARK_SMILE_PATH}" stroke="${PAI_MARK_INK}" stroke-width="${PAI_MARK_SMILE_WIDTH}" stroke-linecap="round" fill="none"/>`;
  } else {
    const seed = avatarIdentitySeed(bot.id);
    viewBox = ORGANIC_AVATAR_VIEWBOX;
    body = `<path d="${organicAvatarPath(seed)}" fill="${color}"/><g transform="rotate(${organicAvatarEyeTilt(seed)})">${barEyes(ORGANIC_AVATAR_EYES, botEyeInk(color, lightTokens))}</g>`;
  }
  return `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="96" height="96" viewBox="${viewBox}">${body}</svg>`)}`;
}

function barEyes(eyes: AvatarEyes, fill: string): string {
  const rects = avatarEyeRects(eyes)
    .map(
      ({ x, y, width, height, rx }) =>
        `<rect x="${x}" y="${y}" width="${width}" height="${height}" rx="${rx}"/>`,
    )
    .join("");
  return `<g fill="${fill}">${rects}</g>`;
}
