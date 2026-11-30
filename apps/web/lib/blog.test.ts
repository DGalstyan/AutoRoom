import { describe, expect, it } from 'vitest';
import { parseSections } from '@/lib/blog';
import { formatLongDate } from '@/lib/dateFormat';

describe('parseSections', () => {
  it('opens a section at every "## " line and splits paragraphs on blank lines', () => {
    expect(parseSections('## One\nfirst\n\nsecond\n## Two\r\n\r\nthird')).toEqual([
      { heading: 'One', paragraphs: ['first', 'second'] },
      { heading: 'Two', paragraphs: ['third'] },
    ]);
  });

  it('keeps text without headings, and text before the first heading, in an untitled section', () => {
    expect(parseSections('a\n\nb')).toEqual([{ heading: null, paragraphs: ['a', 'b'] }]);
    expect(parseSections('intro\n\n## Next\nmore')[0]).toEqual({
      heading: null,
      paragraphs: ['intro'],
    });
  });

  it('returns nothing for empty text', () => {
    expect(parseSections('  \n\n ')).toEqual([]);
  });
});

describe('formatLongDate', () => {
  const months = Array.from({ length: 12 }, (_, i) => `m${i + 1}`);

  it('fills the template from the given month names, in UTC', () => {
    expect(formatLongDate('2023-10-10T23:30:00Z', months, '{month} {day}, {year}')).toBe(
      'm10 10, 2023',
    );
  });

  it('is null for a missing or unreadable date', () => {
    expect(formatLongDate(null, months, '{day}')).toBeNull();
    expect(formatLongDate('soon', months, '{day}')).toBeNull();
  });
});
