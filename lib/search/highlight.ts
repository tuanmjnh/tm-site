import {
  normalizeVietnameseSearchText,
  tokenizeSearchQuery,
} from './vietnamese.ts';

export interface HighlightSegment {
  text: string;
  match: boolean;
}

/**
 * Splits `text` into matched/unmatched segments using accent- and case-insensitive
 * Vietnamese token matching while preserving the original characters & diacritics.
 */
export function splitHighlightSegments(
  text: string,
  rawQuery: string
): HighlightSegment[] {
  if (!text) return [];
  const tokens = tokenizeSearchQuery(rawQuery)
    .filter((t) => t.length >= 1)
    .sort((a, b) => b.length - a.length);
  if (tokens.length === 0) return [{ text, match: false }];

  // Build normalized string alongside a map from normalized index -> original UTF-16 code unit range
  const chars = Array.from(text);
  let normStr = '';
  const origStart: number[] = [];
  const origEnd: number[] = [];
  let utf16Pos = 0;

  for (const ch of chars) {
    const chLen = ch.length;
    const chNorm = normalizeVietnameseSearchText(ch);
    if (chNorm.length > 0) {
      for (let i = 0; i < chNorm.length; i += 1) {
        normStr += chNorm[i];
        origStart.push(utf16Pos);
        origEnd.push(utf16Pos + chLen);
      }
    }
    utf16Pos += chLen;
  }

  if (!normStr) return [{ text, match: false }];

  const ranges: Array<[number, number]> = [];
  for (const token of tokens) {
    let fromIdx = 0;
    while (fromIdx < normStr.length) {
      const idx = normStr.indexOf(token, fromIdx);
      if (idx === -1) break;
      const start = origStart[idx];
      const end = origEnd[idx + token.length - 1];
      if (start !== undefined && end !== undefined && end > start) {
        ranges.push([start, end]);
      }
      fromIdx = idx + token.length;
    }
  }

  if (ranges.length === 0) return [{ text, match: false }];

  // Sort & merge overlapping ranges
  ranges.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const merged: Array<[number, number]> = [ranges[0]];
  for (let i = 1; i < ranges.length; i += 1) {
    const prev = merged[merged.length - 1];
    const curr = ranges[i];
    if (curr[0] <= prev[1]) {
      prev[1] = Math.max(prev[1], curr[1]);
    } else {
      merged.push(curr);
    }
  }

  const segments: HighlightSegment[] = [];
  let cursor = 0;
  for (const [start, end] of merged) {
    if (start > cursor) {
      segments.push({ text: text.slice(cursor, start), match: false });
    }
    segments.push({ text: text.slice(start, end), match: true });
    cursor = end;
  }
  if (cursor < text.length) {
    segments.push({ text: text.slice(cursor), match: false });
  }

  return segments;
}
