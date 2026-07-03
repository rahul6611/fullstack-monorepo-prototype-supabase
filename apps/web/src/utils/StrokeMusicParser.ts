type PhraseRow = {
  type: string;
  content: (string | PhraseRow)[];
};

export type ParsedPhraseCell = {
  phraseIndex: number;
  beatIndex: number;
  data: (string | PhraseRow)[];
};

const parseNumericSpan = (segment: string): { span: number; content: string } | null => {
  const trimmed = segment.trim();
  const m = trimmed.match(/^\/\s*(\d+)\s*(.*)$/);
  if (!m) return null;
  const span = parseInt(m[1], 10);
  if (!Number.isFinite(span) || span <= 1) return null;

  // Remove optional closing "/" at the end.
  const restRaw = m[2] ?? '';
  const rest = restRaw.replace(/\s*\/\s*$/, '').trim();
  return { span, content: rest };
};

export function parseStrokeMusicInput(input: string): ParsedPhraseCell[] {
  // Keep empty segments to preserve beatIndex mapping across commas.
  const segments = input.split(',').map((s) => s.trim());

  let beat = 1;
  return segments.map((seg, idx) => {
    const phraseIndex = idx + 1;
    const spanParsed = parseNumericSpan(seg);
    const beatIndex = beat;

    if (spanParsed) {
      const contentToken = spanParsed.content ? spanParsed.content : '';
      beat += spanParsed.span;
      return {
        phraseIndex,
        beatIndex,
        data: [{ type: `/${spanParsed.span}`, content: [contentToken] }],
      };
    }

    const token = seg ? seg : '';
    beat += 1;
    return {
      phraseIndex,
      beatIndex,
      data: [token],
    };
  });
}

