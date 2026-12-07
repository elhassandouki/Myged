/**
 * Fusion profonde des traductions : template (src/messages) + projet (src/features/i18n).
 * Les clés du projet complètent ou remplacent celles du template.
 */
type Messages = Record<string, unknown>;

const isObject = (value: unknown): value is Messages =>
  typeof value === "object" && value !== null && !Array.isArray(value);

export function mergeMessages(base: Messages, extra: Messages): Messages {
  const result: Messages = { ...base };
  for (const [key, value] of Object.entries(extra)) {
    result[key] =
      isObject(value) && isObject(result[key])
        ? mergeMessages(result[key], value)
        : value;
  }
  return result;
}
