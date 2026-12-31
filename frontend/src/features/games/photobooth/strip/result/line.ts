const LINE_MAX = 40;
export const SUGGESTIONS = [
  'Same time next week',
  'We tried to be serious',
  'Miles apart, same strip',
  'Nobody blinked. Almost',
  'See you soon',
];

/** As much as the server takes, without cutting an emoji in half. */
export function clipLine(text: string): string {
  let line = '',
    length = 0;
  for (const { segment } of new Intl.Segmenter().segment(text)) {
    length += [...segment].length;
    if (length > LINE_MAX) break;
    line += segment;
  }
  return line;
}
