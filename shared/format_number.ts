// Use one grouping convention throughout the English UI, including offline views.
export const formatNumber = new Intl.NumberFormat('en-US').format

// Source chronologies also contain unknown values such as "??".
export function formatSourceNumber(value: string) {
  return /^\d+$/.test(value) ? formatNumber(Number(value)) : value
}
