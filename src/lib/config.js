export const DEFAULT_PREFIX = "!";
const allowedPrefixes = /^[!#$%&*+./?^_|~-]{1,3}$/;

export function isValidPrefix(prefix) {
    return typeof prefix === "string" && allowedPrefixes.test(prefix);
}
