import { describe, expect, it } from "vitest";
import { findWakePhrase } from "./wake";

describe("findWakePhrase", () => {
  it("matches Hey Ori regardless of casing", () => {
    expect(findWakePhrase("HEY ORI, I need help")).toBe("hey ori");
  });

  it("matches Hi Ori through punctuation", () => {
    expect(findWakePhrase("hi, Ori... can we talk?")).toBe("hi ori");
  });

  it("supports a custom profile wake phrase", () => {
    expect(findWakePhrase("hello ori please start", "hello ori")).toBe("hello ori");
  });

  it("does not trigger on partial words", () => {
    expect(findWakePhrase("this history chapter is hard")).toBe("");
    expect(findWakePhrase("ohi ori was not intentional")).toBe("");
  });
});
