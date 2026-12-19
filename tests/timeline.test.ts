import { describe, expect, it } from 'vitest';
import { buildTimeline, moveItem, undatedCount } from '../src/engine/timeline';
import type { EvidenceItem } from '../src/modules/types';

const items: EvidenceItem[] = [
  { id: 'dec', type: 'decision-message', label: 'decision.png', date: '2026-10-16', dateSource: 'filename' },
  { id: 'none', type: 'chat', label: 'chat-no-date.png' },
  { id: 'list', type: 'listing-photo', label: 'listing.png', date: '2026-10-03', dateSource: 'exif' },
  { id: 'drop', type: 'dropoff-receipt', label: 'receipt.png', date: '2026-10-05', dateSource: 'filename' },
  { id: 'pack', type: 'packing', label: 'packed.png', date: '2026-10-05', dateSource: 'filename' },
  { id: 'bad', type: 'other', label: 'bad-date.png', date: '2026-02-31', dateSource: 'manual' },
];

describe('RJ-5 timeline engine', () => {
  it('puts undated items first in the Date needed bucket, then dates ascending', () => {
    const tl = buildTimeline(items);
    expect(tl.map((t) => t.evidenceId)).toEqual(['none', 'bad', 'list', 'drop', 'pack', 'dec']);
    expect(tl[0].date).toBeNull();
    expect(tl[0].dateSource).toBe('unknown');
    expect(tl[1].date).toBeNull();
    expect(tl.filter((t) => t.date === null)).toHaveLength(2);
    expect(undatedCount(tl)).toBe(2);
  });

  it('assigns exhibit numbers E1..En after sorting', () => {
    const tl = buildTimeline(items);
    expect(tl.map((t) => t.exhibit)).toEqual(['E1', 'E2', 'E3', 'E4', 'E5', 'E6']);
    expect(tl.map((t) => t.order)).toEqual([1, 2, 3, 4, 5, 6]);
  });

  it('keeps original order for equal dates and preserves date sources', () => {
    const tl = buildTimeline(items);
    expect(tl[3].evidenceId).toBe('drop');
    expect(tl[4].evidenceId).toBe('pack');
    expect(tl[2].dateSource).toBe('exif');
    expect(tl[5].dateSource).toBe('filename');
  });

  it('follows a manual custom order exactly and appends unknown ids', () => {
    const custom = ['dec', 'list', 'none'];
    const tl = buildTimeline(items, { customOrder: custom });
    expect(tl.slice(0, 3).map((t) => t.evidenceId)).toEqual(['dec', 'list', 'none']);
    expect(tl.map((t) => t.evidenceId)).toHaveLength(items.length);
    expect(new Set(tl.map((t) => t.evidenceId)).size).toBe(items.length);
  });

  it('applies the summary function after sorting', () => {
    const tl = buildTimeline(items, { summary: (it) => `summary:${it.id}` });
    expect(tl[0].summary).toBe('summary:none');
    expect(tl[5].summary).toBe('summary:dec');
  });

  it('does not mutate the input array', () => {
    const before = items.map((i) => i.id);
    buildTimeline(items, { customOrder: ['dec', 'list'] });
    expect(items.map((i) => i.id)).toEqual(before);
  });

  it('moveItem moves an id to a new index', () => {
    expect(moveItem(['a', 'b', 'c', 'd'], 0, 2)).toEqual(['b', 'c', 'a', 'd']);
    expect(moveItem(['a', 'b', 'c', 'd'], 3, 1)).toEqual(['a', 'd', 'b', 'c']);
    expect(moveItem(['a', 'b'], 0, 5)).toEqual(['a', 'b']);
  });
});
