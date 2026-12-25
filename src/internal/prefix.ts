const STRICT_MAX_LENGTH = 63;
const NON_ALPHANUMERIC = /[^A-Za-z0-9]/;

export function assertValidPrefix(
  prefix: string,
  separator: string,
  strict: boolean,
): void {
  if (typeof prefix !== "string" || prefix.length === 0) {
    throw new TypeError("prefid: prefix must be a non-empty string.");
  }
  if (prefix.includes(separator)) {
    throw new TypeError(
      `prefid: prefix "${prefix}" must not contain the separator "${separator}".`,
    );
  }
  // Otherwise the separator would be found too early when the ID is read back.
  if (`${prefix}${separator}`.indexOf(separator) !== prefix.length) {
    throw new TypeError(
      `prefid: prefix "${prefix}" must not end with the start of the separator "${separator}".`,
    );
  }
  if (strict) {
    const bad = NON_ALPHANUMERIC.exec(prefix);
    if (bad) {
      const char = String.fromCodePoint(
        prefix.codePointAt(bad.index) as number,
      );
      throw new TypeError(
        `prefid: prefix "${prefix}" contains an invalid character "${char}" at index ${bad.index}.`,
      );
    }
    if (prefix.length > STRICT_MAX_LENGTH) {
      throw new TypeError(
        `prefid: prefix is ${prefix.length} characters long; strict mode allows at most ${STRICT_MAX_LENGTH}.`,
      );
    }
  }
}
