import { describe, expect, it } from "vitest";
import { webDarkOverrides, webLightOverrides } from "./index.js";
import { PAI_MARK_INK, PAI_MARK_LIME } from "./pai-mark.generated.js";

describe("brand colours", () => {
  it("the user bubble carries the mark's own colours", () => {
    for (const palette of [webDarkOverrides, webLightOverrides]) {
      expect(palette.chatUser).toBe(PAI_MARK_LIME);
      expect(palette.chatUserForeground).toBe(PAI_MARK_INK);
    }
  });
});
