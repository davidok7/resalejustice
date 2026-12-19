import type { DateSource, EvidenceType } from '../types';
import { createEmptyCase, type CaseState } from '../../store/types';
import { newCaseId } from '../../store/useCaseStore';
import { putStoredFile } from '../../store/fileStore';
import { createThumbs } from '../../engine/thumbs';

export interface SampleFileDef {
  key: string;
  file: string;
  type: EvidenceType;
  label: string;
  date?: string;
  dateSource: DateSource;
  note: string;
}

/**
 * A public, paraphrased seller story used for the one-click sample case.
 * All names, order numbers and messages are fictional.
 */
export const SAMPLE_FILES: SampleFileDef[] = [
  {
    key: 'listing',
    file: '2026-10-03-listing-tent.png',
    type: 'listing-photo',
    label: 'Listing photo — 2-person inflatable tent',
    date: '2026-10-03',
    dateSource: 'filename',
    note: 'Main photo from the listing, showing the tent and its condition.',
  },
  {
    key: 'dropoff',
    file: '2026-10-05-dropoff-receipt-evri.png',
    type: 'dropoff-receipt',
    label: 'Evri ParcelShop drop-off receipt',
    date: '2026-10-05',
    dateSource: 'filename',
    note: 'Receipt shows 4.2 kg, dropped off on 5 October 2026.',
  },
  {
    key: 'packing',
    file: '2026-10-05-packed-parcel.png',
    type: 'packing',
    label: 'Packed parcel before drop-off',
    date: '2026-10-05',
    dateSource: 'filename',
    note: 'Sealed parcel with the printed label attached.',
  },
  {
    key: 'tracking',
    file: '2026-10-08-tracking-delivered.png',
    type: 'tracking',
    label: 'Evri tracking — delivered',
    date: '2026-10-08',
    dateSource: 'filename',
    note: 'Delivered 8 October 2026 at 14:22.',
  },
  {
    key: 'chat',
    file: '2026-10-12-buyer-chat.png',
    type: 'chat',
    label: 'Buyer chat',
    date: '2026-10-12',
    dateSource: 'filename',
    note: 'Buyer messages about the valve on arrival.',
  },
  {
    key: 'decision',
    file: '2026-10-16-vinted-decision.png',
    type: 'decision-message',
    label: 'Vinted decision message',
    date: '2026-10-16',
    dateSource: 'filename',
    note: 'Vinted Support closes the case as final.',
  },
];

export const SAMPLE_DECISION_QUOTE =
  "We've reviewed this order and our decision is final. The buyer has been refunded, and there is nothing further we can do.";

export async function createSampleCase(): Promise<CaseState> {
  const id = newCaseId();
  const now = new Date().toISOString();
  const state = createEmptyCase(id, now);

  state.intake = {
    ...state.intake,
    orderRef: 'VNT-4821-7730',
    itemTitle: '2-person inflatable tent',
    salePrice: 320,
    postage: 0,
    amountReceived: 0,
    lossDate: '2026-10-16',
    buyerAddressKnown: false,
    saleDate: '2026-10-03',
    dispatchDate: '2026-10-05',
    deliveryDate: '2026-10-08',
    disputeDate: '2026-10-14',
    decisionDate: '2026-10-16',
    outcome: 'refunded-buyer-kept',
    decisionQuote: SAMPLE_DECISION_QUOTE,
    want: 'refund',
  };
  state.sender = {
    name: 'Alex Morgan',
    address: '14 Harbour Road, Bristol BS1 4QA',
    email: 'alex.morgan@example.com',
  };
  state.defendantPath = 'platform';
  state.isSample = true;
  state.disclaimers = { acceptedAt: now };

  const evidence = [];
  for (const def of SAMPLE_FILES) {
    let fileMeta: CaseState['evidence'][number]['file'] | undefined;
    try {
      const res = await fetch(`/samples/${def.file}`);
      if (res.ok) {
        const blob = await res.blob();
        const mime = blob.type || 'image/png';
        const thumbs = await createThumbs(blob, mime);
        const fileId = `sample-${id}-${def.key}`;
        await putStoredFile({
          id: fileId,
          name: def.file,
          mime,
          size: blob.size,
          blob,
          thumbDataUrl: thumbs.thumbDataUrl,
          pdfImageDataUrl: thumbs.pdfImageDataUrl,
        });
        fileMeta = {
          id: fileId,
          name: def.file,
          size: blob.size,
          mime,
          thumbDataUrl: thumbs.thumbDataUrl,
        };
      }
    } catch {
      fileMeta = undefined;
    }
    evidence.push({
      id: `ev-${def.key}`,
      type: def.type,
      label: def.label,
      date: def.date,
      dateSource: def.dateSource,
      note: def.note,
      file: fileMeta,
    });
  }
  state.evidence = evidence;

  return state;
}
