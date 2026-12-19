import type { EvidenceItem, TimelineItem } from '../modules/types';
import { isValidISODate } from './format';

export interface TimelineOptions {
  /** When set, items are shown in exactly this order (manual drag order). */
  customOrder?: string[] | null;
  /** Optional summary function (e.g. module template eventSummary). */
  summary?: (item: EvidenceItem) => string;
}

/**
 * Builds the chronological timeline.
 * - Undated items sit in a "Date needed" bucket at the top.
 * - Dated items are sorted ascending (ISO strings sort correctly).
 * - Ties fall back to custom/manual order, then original order.
 * - Exhibits E1..En are assigned after sorting.
 */
export function buildTimeline(items: EvidenceItem[], opts: TimelineOptions = {}): TimelineItem[] {
  const indexed = items.map((item, idx) => ({
    item: { ...item, date: isValidISODate(item.date) ? item.date : undefined },
    idx,
  }));

  const orderIndex = new Map<string, number>();
  (opts.customOrder ?? []).forEach((id, i) => orderIndex.set(id, i));
  const tieBreak = (a: (typeof indexed)[number], b: (typeof indexed)[number]) => {
    const ai = orderIndex.get(a.item.id) ?? Number.MAX_SAFE_INTEGER;
    const bi = orderIndex.get(b.item.id) ?? Number.MAX_SAFE_INTEGER;
    if (ai !== bi) return ai - bi;
    return a.idx - b.idx;
  };

  const undated = indexed.filter((x) => !x.item.date).sort(tieBreak);
  const dated = indexed
    .filter((x) => !!x.item.date)
    .sort((a, b) => (a.item.date as string).localeCompare(b.item.date as string) || tieBreak(a, b));

  let ordered: typeof indexed;
  const custom = opts.customOrder ?? [];
  if (custom.length > 0) {
    const known = custom
      .map((id) => indexed.find((x) => x.item.id === id))
      .filter((x): x is (typeof indexed)[number] => Boolean(x));
    const knownIds = new Set(known.map((x) => x.item.id));
    const rest = [...undated, ...dated].filter((x) => !knownIds.has(x.item.id));
    ordered = [...known, ...rest];
  } else {
    ordered = [...undated, ...dated];
  }

  return ordered.map((x, i) => ({
    order: i + 1,
    exhibit: `E${i + 1}`,
    date: x.item.date ?? null,
    dateSource: x.item.dateSource ?? (x.item.date ? 'manual' : 'unknown'),
    evidenceId: x.item.id,
    summary: opts.summary ? opts.summary(x.item) : x.item.label,
    type: x.item.type,
    label: x.item.label,
    note: x.item.note,
    file: x.item.file,
  }));
}

export function undatedCount(timeline: TimelineItem[]): number {
  return timeline.filter((t) => !t.date).length;
}

/** Reorders the visible list and returns the new id order. */
export function moveItem(ids: string[], fromIndex: number, toIndex: number): string[] {
  if (fromIndex === toIndex || fromIndex < 0 || toIndex < 0 || fromIndex >= ids.length || toIndex >= ids.length) {
    return ids;
  }
  const next = [...ids];
  const [moved] = next.splice(fromIndex, 1);
  next.splice(toIndex, 0, moved);
  return next;
}
