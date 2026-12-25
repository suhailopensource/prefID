import { describe, expect, it } from "vitest";
import { createId, id, parseId } from "../src/index.js";

describe("id()", () => {
  it("produces an id with the prefix and default separator", () => {
    expect(id("user").startsWith("user_")).toBe(true);
  });

  it("uses 24 random characters by default", () => {
    expect(id("user").length).toBe("user_".length + 24);
  });

  it("only uses the default base62 alphabet in the random part", () => {
    const random = id("user").slice("user_".length);
    expect(random).toMatch(/^[0-9A-Za-z]+$/);
  });

  it("generates unique ids across many calls", () => {
    const seen = new Set<string>();
    for (let i = 0; i < 10_000; i++) seen.add(id("user"));
    expect(seen.size).toBe(10_000);
  });

  it("throws on an empty prefix", () => {
    expect(() => id("")).toThrow(TypeError);
  });

  it("throws when the prefix contains the separator", () => {
    expect(() => id("us_er")).toThrow(TypeError);
  });
});

describe("createId()", () => {
  it("respects a custom size", () => {
    const short = createId({ size: 8 });
    expect(short("order").length).toBe("order_".length + 8);
  });

  it("respects a custom separator", () => {
    const withDot = createId({ separator: "." });
    expect(withDot("order").startsWith("order.")).toBe(true);
  });

  it("carries a custom separator through to the value type", () => {
    const gen = createId({ separator: "-" });
    const value = gen("user");
    const typed: `user-${string}` = value;
    expect(typed.startsWith("user-")).toBe(true);
  });

  it("does not type a custom-separator id as underscore-separated", () => {
    const value = createId({ separator: "-" })("user");
    // @ts-expect-error
    const wrong: `user_${string}` = value;
    expect(wrong.startsWith("user-")).toBe(true);
  });

  it("respects a custom alphabet", () => {
    const binary = createId({ alphabet: "01", size: 12 });
    const random = binary("bit").slice("bit_".length);
    expect(random).toMatch(/^[01]{12}$/);
  });

  it("rejects an invalid size", () => {
    expect(() => createId({ size: 0 })).toThrow(RangeError);
    expect(() => createId({ size: 1.5 })).toThrow(RangeError);
  });

  it("rejects a size above the maximum (DoS guard)", () => {
    expect(() => createId({ size: 4097 })).toThrow(RangeError);
    expect(() => createId({ size: 5_000_000 })).toThrow(RangeError);
    expect(() => createId({ size: 2 ** 53 })).toThrow(RangeError);
  });

  it("accepts the maximum size boundary", () => {
    const gen = createId({ size: 4096 });
    expect(gen("x").length).toBe("x_".length + 4096);
  });

  it("rejects an alphabet shorter than 2 characters", () => {
    expect(() => createId({ alphabet: "x" })).toThrow(RangeError);
  });

  it("rejects an empty separator", () => {
    expect(() => createId({ separator: "" })).toThrow(TypeError);
  });
});

describe("strictPrefix", () => {
  const strict = createId({ strictPrefix: true });

  it("accepts alphanumeric prefixes", () => {
    expect(strict("user2").startsWith("user2_")).toBe(true);
  });

  it("rejects a space and names the character and index", () => {
    expect(() => strict("us er")).toThrow(
      'prefid: prefix "us er" contains an invalid character " " at index 2.',
    );
  });

  it("rejects punctuation", () => {
    expect(() => strict("us-er")).toThrow(TypeError);
  });

  it("rejects non-ASCII characters", () => {
    expect(() => strict("usér")).toThrow(/invalid character "é" at index 2/);
  });

  it("names a whole emoji, not half of it", () => {
    expect(() => strict("ab😀")).toThrow(/invalid character "😀" at index 2/);
  });

  it("allows 63 characters and rejects 64", () => {
    expect(() => strict("a".repeat(63))).not.toThrow();
    expect(() => strict("a".repeat(64))).toThrow(
      "prefid: prefix is 64 characters long; strict mode allows at most 63.",
    );
  });

  it("leaves default mode unchanged", () => {
    expect(id("us er!ü").startsWith("us er!ü_")).toBe(true);
    expect(createId()("a".repeat(64)).startsWith("a".repeat(64))).toBe(true);
  });
});

describe("prefixes that overlap a multi-character separator", () => {
  it.each([
    ["ns:", "::"],
    ["org_", "__"],
    ["evt-", "--"],
    ["xa", "aa"],
  ])("rejects %j with the separator %j", (prefix, separator) => {
    expect(() => createId({ separator })(prefix)).toThrow(
      /must not end with the start of the separator/,
    );
  });

  it("rejects them in strict mode too", () => {
    const gen = createId({ separator: "xx", strictPrefix: true });
    expect(() => gen("ax")).toThrow(TypeError);
  });

  it("accepts a prefix that only shares a later character", () => {
    const value = createId({ separator: "-_" })("x-");
    expect(parseId(value, "-_")?.prefix).toBe("x-");
  });

  it("accepts every prefix without the separator when it is one character", () => {
    expect(id("ns:").startsWith("ns:_")).toBe(true);
    expect(createId({ separator: ":" })("ns-").startsWith("ns-:")).toBe(true);
  });
});
