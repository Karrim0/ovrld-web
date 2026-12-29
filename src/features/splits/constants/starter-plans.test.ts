import { describe, expect, it } from "vitest";
import { STARTER_PLANS } from "./starter-plans";

describe("STARTER_PLANS", () => {
  it("marks Beba Split as women-focused only and not featured upfront", () => {
    const beba = STARTER_PLANS.find((plan) => plan.key === "beba_split_4");
    expect(beba).toBeDefined();
    expect(beba?.womenFocused).toBe(true);
    expect(beba?.featured).toBeFalsy();
    expect(STARTER_PLANS[0]?.key).not.toBe("beba_split_4");
  });

  it("keeps Arnold + Upper / Lower featured", () => {
    const arnold = STARTER_PLANS.find((plan) => plan.key === "arnold_ul_5");
    expect(arnold).toBeDefined();
    expect(arnold?.featured).toBe(true);
    expect(STARTER_PLANS[0]?.key).toBe("arnold_ul_5");
  });
});
