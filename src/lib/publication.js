/**
 * Return whether an Astro content entry is eligible for public output.
 * Entries without a draft field remain public for compatibility with other
 * collections and older synthetic callers; project and note schemas default
 * the field to false.
 *
 * @template {{ data?: { draft?: boolean } }} Entry
 * @param {Entry} entry
 * @returns {boolean}
 */
export function isPublished(entry) {
  return entry?.data?.draft !== true;
}

/**
 * @template {{ data?: { draft?: boolean } }} Entry
 * @param {readonly Entry[]} entries
 * @returns {Entry[]}
 */
export function publishedEntries(entries) {
  return entries.filter(isPublished);
}
