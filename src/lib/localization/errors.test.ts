import { describe, expect, it } from "vitest";
import { getLocalizedErrorMessage } from "./errors";

describe("getLocalizedErrorMessage", () => {
  it("translates Supabase auth errors in Arabic and English", () => {
    const err = new Error("Invalid login credentials");
    expect(getLocalizedErrorMessage(err, "ar", "فشل", "Failed")).toBe("الإيميل أو الباسورد مش صح.");
    expect(getLocalizedErrorMessage(err, "en", "فشل", "Failed")).toBe("Incorrect email or password.");
  });

  it("translates internal Arabic service errors cleanly into English", () => {
    expect(
      getLocalizedErrorMessage(
        new Error("مفيش وجبات مسجلة في يوم إمبارح عشان تتكرر."),
        "en",
        "فشل",
        "Fallback",
      ),
    ).toBe("No meals logged yesterday to repeat.");

    expect(
      getLocalizedErrorMessage(
        new Error("مينفعش تسجّل أكل في تاريخ مستقبلي."),
        "en",
        "فشل",
        "Fallback",
      ),
    ).toBe("You cannot log food for a future date.");
  });

  it("uses the language-appropriate fallback for unknown errors", () => {
    expect(getLocalizedErrorMessage(new Error("weird unknown"), "ar", "حصل خطأ", "Something failed")).toBe("حصل خطأ");
    expect(getLocalizedErrorMessage(null, "en", "حصل خطأ", "Something failed")).toBe("Something failed");
  });
});
