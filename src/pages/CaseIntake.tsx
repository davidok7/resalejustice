import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AppShell, BottomBar } from '../components/AppShell';
import { Icon } from '../components/icons';
import { CheckboxRow, Segmented, SelectField, TextField } from '../components/fields';
import { ACTIVE_MODULE_ID, getModule } from '../modules/registry';
import type { EvidenceType, OutcomeType, WantType } from '../modules/types';
import { createEmptyCase, netLossOf, type CaseIntake as Intake, type CaseState } from '../store/types';
import { newCaseId, useCaseStore } from '../store/useCaseStore';
import { formatGBP, isValidISODate, numberToInput, parseMoneyInput, todayISO } from '../engine/format';
import { ACCEPT_ATTR, FILE_ERROR, processFiles } from '../lib/files';
import { useToast } from '../store/useToast';
import { deleteStoredFile } from '../store/fileStore';

const MODULE = getModule(ACTIVE_MODULE_ID);
const DRAFT_KEY = 'rj.draft.v1';

interface Draft {
  state: CaseState;
  step: 1 | 2 | 3;
  accepted: boolean;
  money: { salePrice: string; postage: string; amountReceived: string };
  touchedBuyer?: boolean;
}

function readDraft(): Draft | null {
  try {
    const raw = window.localStorage.getItem(DRAFT_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Draft;
    if (!parsed?.state?.intake) return null;
    return parsed;
  } catch {
    return null;
  }
}

function saveDraft(draft: Draft): void {
  try {
    window.localStorage.setItem(DRAFT_KEY, JSON.stringify(draft));
  } catch {
    // storage unavailable — the page still works
  }
}

function clearDraft(): void {
  try {
    window.localStorage.removeItem(DRAFT_KEY);
  } catch {
    // ignore
  }
}

function moneyString(n: number): string {
  return n > 0 ? numberToInput(n) : '';
}

export default function CaseIntake() {
  const navigate = useNavigate();
  const toast = useToast((s) => s.show);
  const createCase = useCaseStore((s) => s.create);

  const initialDraft = useMemo(() => readDraft(), []);
  const [state, setState] = useState<CaseState>(
    () => initialDraft?.state ?? createEmptyCase(newCaseId(), new Date().toISOString()),
  );
  const [step, setStep] = useState<1 | 2 | 3>(() => initialDraft?.step ?? 1);
  const [accepted, setAccepted] = useState<boolean>(() => initialDraft?.accepted ?? false);
  const [money, setMoney] = useState(() => ({
    salePrice: initialDraft?.money?.salePrice ?? moneyString(initialDraft?.state.intake.salePrice ?? 0),
    postage: initialDraft?.money?.postage ?? moneyString(initialDraft?.state.intake.postage ?? 0),
    amountReceived: initialDraft?.money?.amountReceived ?? moneyString(initialDraft?.state.intake.amountReceived ?? 0),
  }));
  const [attempted, setAttempted] = useState(false);
  const [dragOver, setDragOver] = useState(false);
  const [fileError, setFileError] = useState<string | null>(null);
  const [busyFiles, setBusyFiles] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    saveDraft({ state, step, accepted, money });
  }, [state, step, accepted, money]);

  function setIntake(patch: Partial<Intake>) {
    setState((s) => ({ ...s, intake: { ...s.intake, ...patch } }));
  }

  function onMoneyChange(key: 'salePrice' | 'postage' | 'amountReceived', raw: string) {
    setMoney((m) => ({ ...m, [key]: raw }));
    const n = parseMoneyInput(raw);
    setIntake({ [key]: Number.isFinite(n) ? n : 0 });
  }

  const sale = parseMoneyInput(money.salePrice);
  const post = money.postage.trim() === '' ? 0 : parseMoneyInput(money.postage);
  const recv = money.amountReceived.trim() === '' ? 0 : parseMoneyInput(money.amountReceived);
  const netLoss = netLossOf({
    salePrice: Number.isFinite(sale) ? sale : 0,
    postage: Number.isFinite(post) ? post : 0,
    amountReceived: Number.isFinite(recv) ? recv : 0,
  });

  const errors1: Record<string, string> = {};
  if (!accepted) errors1.accepted = 'Please tick the box to continue.';
  if (!state.intake.orderRef.trim()) errors1.orderRef = 'Add the Vinted order number.';
  if (!state.intake.itemTitle.trim()) errors1.itemTitle = 'Add the item name.';
  if (!Number.isFinite(sale) || sale <= 0) errors1.salePrice = 'Add the sale price in pounds.';
  if (money.postage.trim() !== '' && (!Number.isFinite(post) || post < 0)) errors1.postage = 'Enter postage as a number, or leave it blank.';
  if (money.amountReceived.trim() !== '' && (!Number.isFinite(recv) || recv < 0))
    errors1.amountReceived = 'Enter the amount received as a number, or leave it blank.';
  if (Number.isFinite(sale) && sale > 0 && netLoss <= 0) errors1.netLoss = 'Net loss must be more than £0 to continue.';
  if (!isValidISODate(state.intake.lossDate)) errors1.lossDate = 'Pick the date you lost the money.';
  if (state.intake.buyerAddressKnown) {
    if (!state.intake.buyerName.trim()) errors1.buyerName = "Add the buyer's full name.";
    if (!state.intake.buyerAddress.trim()) errors1.buyerAddress = "Add the buyer's postal address in England or Wales.";
  }

  const errors2: Record<string, string> = {};
  if (!isValidISODate(state.intake.decisionDate)) errors2.decisionDate = "Pick the date of Vinted's decision.";
  if (!state.intake.decisionQuote.trim()) errors2.decisionQuote = 'Paste the decision message from Vinted.';
  if (state.intake.decisionQuote.trim() && state.intake.decisionQuote.trim().length < 12)
    errors2.decisionQuote = 'Paste the full message so it can be quoted accurately.';
  if (isValidISODate(state.intake.decisionDate) && isValidISODate(state.intake.lossDate) && state.intake.decisionDate < state.intake.lossDate)
    errors2.decisionDate = 'The decision date cannot be before the date you lost the money.';

  const show1 = attempted && step === 1;
  const show2 = attempted && step === 2;
  const anchorHit = /final/i.test(state.intake.decisionQuote);

  function next() {
    setAttempted(true);
    if (step === 1) {
      if (Object.keys(errors1).length > 0) return;
      setStep(2);
      setAttempted(false);
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    if (step === 2) {
      if (Object.keys(errors2).length > 0) return;
      setStep(3);
      setAttempted(false);
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    // finish
    const now = new Date().toISOString();
    const finalState: CaseState = {
      ...state,
      defendantPath: state.intake.buyerAddressKnown ? 'buyer' : 'platform',
      disclaimers: { acceptedAt: now },
      updatedAt: now,
    };
    createCase(finalState);
    clearDraft();
    navigate(`/case/${finalState.id}/score`);
  }

  function back() {
    setAttempted(false);
    if (step > 1) {
      setStep((s) => (s - 1) as 1 | 2 | 3);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } else {
      navigate('/');
    }
  }

  async function handleFiles(list: FileList | File[] | null) {
    if (!list) return;
    const files = Array.from(list);
    if (files.length === 0) return;
    setBusyFiles(true);
    try {
      const res = await processFiles(files);
      setFileError(res.error);
      if (res.items.length > 0) {
        setState((s) => ({ ...s, evidence: [...s.evidence, ...res.items] }));
      }
    } catch {
      setFileError(FILE_ERROR);
    } finally {
      setBusyFiles(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  }

  function updateEvidence(id: string, patch: { type?: EvidenceType; date?: string }) {
    setState((s) => ({
      ...s,
      evidence: s.evidence.map((it) => {
        if (it.id !== id) return it;
        if (patch.type !== undefined) return { ...it, type: patch.type };
        if (patch.date !== undefined) {
          return patch.date
            ? { ...it, date: patch.date, dateSource: 'manual' }
            : { ...it, date: undefined, dateSource: 'unknown' };
        }
        return it;
      }),
    }));
  }

  function removeEvidence(id: string) {
    const target = state.evidence.find((e) => e.id === id);
    if (target?.file?.id) void deleteStoredFile(target.file.id);
    setState((s) => ({ ...s, evidence: s.evidence.filter((e) => e.id !== id) }));
  }

  const stepTitles: Record<number, string> = {
    1: 'Order & loss',
    2: 'What happened',
    3: 'Drop your evidence',
  };

  return (
    <AppShell stage={1} backTo="/">
      <div className="page container narrow">
        <div className="page-head">
          <p className="kicker">Vinted UK · England &amp; Wales (MCOL) · Step {step} of 3</p>
          <h1>{stepTitles[step]}</h1>
          <p className="section-sub">
            {step === 1 && 'The basics: what you sold, what you lost and when. Your answers are saved on this device as you type.'}
            {step === 2 && "Vinted's decision message is the main date on your timeline. Paste it exactly as you received it."}
            {step === 3 && 'Add anything you have: chats, receipts, photos, tracking. Nothing is uploaded — files stay in your browser.'}
          </p>
        </div>

        <div className="step-track" aria-hidden="true">
          {[1, 2, 3].map((n) => (
            <span key={n} className={`step-seg ${n <= step ? 'on' : ''}`} />
          ))}
        </div>

        <div className="form-stage" key={step}>
        {step === 1 ? (
          <div className="form-stack">
            <div className={`card accept-card ${show1 && errors1.accepted ? 'card-invalid' : ''}`}>
              <CheckboxRow
                checked={accepted}
                onChange={setAccepted}
                error={show1 ? errors1.accepted : undefined}
                dataQa="intake-accept"
              >
                I understand ResaleJustice is a self-help evidence-organising tool, not legal advice, and does not
                guarantee any outcome.
              </CheckboxRow>
            </div>

            <section className="card form-card">
              <h2 className="card-title">The order</h2>
              <div className="form-grid">
                <TextField
                  label="Vinted order number"
                  value={state.intake.orderRef}
                  onChange={(v) => setIntake({ orderRef: v })}
                  placeholder="e.g. VNT-4821-7730"
                  error={show1 ? errors1.orderRef : undefined}
                  dataQa="order-ref"
                  autoComplete="off"
                />
                <TextField
                  label="Item name"
                  value={state.intake.itemTitle}
                  onChange={(v) => setIntake({ itemTitle: v })}
                  placeholder="e.g. 2-person inflatable tent"
                  error={show1 ? errors1.itemTitle : undefined}
                  dataQa="item-title"
                />
                <TextField
                  label="Sale price"
                  value={money.salePrice}
                  onChange={(v) => onMoneyChange('salePrice', v)}
                  prefix="£"
                  type="number"
                  inputMode="decimal"
                  min="0"
                  step="0.01"
                  placeholder="0.00"
                  error={show1 ? errors1.salePrice : undefined}
                  dataQa="sale-price"
                />
                <TextField
                  label="Postage paid by the buyer"
                  value={money.postage}
                  onChange={(v) => onMoneyChange('postage', v)}
                  prefix="£"
                  type="number"
                  inputMode="decimal"
                  min="0"
                  step="0.01"
                  placeholder="0.00"
                  optional
                  error={show1 ? errors1.postage : undefined}
                  dataQa="postage"
                />
                <TextField
                  label="Amount you received"
                  value={money.amountReceived}
                  onChange={(v) => onMoneyChange('amountReceived', v)}
                  prefix="£"
                  type="number"
                  inputMode="decimal"
                  min="0"
                  step="0.01"
                  placeholder="0.00"
                  hint="What Vinted paid out to you for this order. Usually £0 after a refund."
                  error={show1 ? errors1.amountReceived : undefined}
                  dataQa="amount-received"
                />
                <TextField
                  label="Date you lost the money"
                  value={state.intake.lossDate}
                  onChange={(v) => setIntake({ lossDate: v })}
                  type="date"
                  hint="Usually the date of Vinted's decision."
                  error={show1 ? errors1.lossDate : undefined}
                  dataQa="loss-date"
                />
              </div>
              <div className={`net-loss ${show1 && errors1.netLoss ? 'net-loss-invalid' : ''}`} data-qa="net-loss">
                <div>
                  <span className="net-loss-label">Net loss</span>
                  <span className="net-loss-formula">Sale price + postage − amount received</span>
                </div>
                <strong data-qa="net-loss-value">{formatGBP(netLoss)}</strong>
              </div>
              {show1 && errors1.netLoss ? (
                <p className="field-error" role="alert">
                  <Icon name="alert" size={14} /> {errors1.netLoss}
                </p>
              ) : null}
            </section>

            <section className="card form-card">
              <h2 className="card-title">The buyer&apos;s address</h2>
              <Segmented
                name="buyer-address"
                label="Do you have the buyer's full name and a UK postal address?"
                value={state.intake.buyerAddressKnown ? 'yes' : 'no'}
                onChange={(v) => setIntake({ buyerAddressKnown: v === 'yes' })}
                options={[
                  { value: 'yes', label: "Yes, I have the buyer's address" },
                  { value: 'no', label: "No, I don't" },
                ]}
              />
              <p className="field-hint">
                Without the buyer&apos;s address, the filing guide uses Path B: {MODULE.defendant.legalName}, at its
                registered address in England. You can change the path later.
              </p>
              {state.intake.buyerAddressKnown ? (
                <div className="form-grid buyer-fields">
                  <TextField
                    label="Buyer's full name"
                    value={state.intake.buyerName}
                    onChange={(v) => setIntake({ buyerName: v })}
                    error={show1 ? errors1.buyerName : undefined}
                    dataQa="buyer-name"
                  />
                  <TextField
                    label="Buyer's postal address"
                    value={state.intake.buyerAddress}
                    onChange={(v) => setIntake({ buyerAddress: v })}
                    multiline
                    rows={2}
                    hint="Must be in England or Wales for Money Claim Online."
                    error={show1 ? errors1.buyerAddress : undefined}
                    dataQa="buyer-address-text"
                  />
                </div>
              ) : null}
            </section>
          </div>
        ) : null}

        {step === 2 ? (
          <div className="form-stack">
            <section className="card form-card">
              <h2 className="card-title">Dates on the order</h2>
              <p className="field-hint form-hint-top">Fill in what you know. Blank dates are fine — you can add them later.</p>
              <div className="form-grid">
                <TextField
                  label="Sale date"
                  value={state.intake.saleDate}
                  onChange={(v) => setIntake({ saleDate: v })}
                  type="date"
                  optional
                  dataQa="sale-date"
                />
                <TextField
                  label="Dispatch date"
                  value={state.intake.dispatchDate}
                  onChange={(v) => setIntake({ dispatchDate: v })}
                  type="date"
                  optional
                  dataQa="dispatch-date"
                />
                <TextField
                  label="Delivery date"
                  value={state.intake.deliveryDate}
                  onChange={(v) => setIntake({ deliveryDate: v })}
                  type="date"
                  optional
                  dataQa="delivery-date"
                />
                <TextField
                  label="Dispute opened date"
                  value={state.intake.disputeDate}
                  onChange={(v) => setIntake({ disputeDate: v })}
                  type="date"
                  optional
                  dataQa="dispute-date"
                />
                <TextField
                  label="Vinted decision date"
                  value={state.intake.decisionDate}
                  onChange={(v) => setIntake({ decisionDate: v })}
                  type="date"
                  error={show2 ? errors2.decisionDate : undefined}
                  dataQa="decision-date"
                />
                <SelectField
                  label="What did Vinted decide?"
                  value={state.intake.outcome}
                  onChange={(v) => setIntake({ outcome: v as OutcomeType })}
                  options={MODULE.outcomes.map((o) => ({ value: o.id, label: o.label }))}
                  dataQa="outcome"
                />
              </div>
            </section>

            <section className="card form-card">
              <h2 className="card-title">Vinted&apos;s decision message</h2>
              <TextField
                label="Paste the message exactly as you received it"
                value={state.intake.decisionQuote}
                onChange={(v) => setIntake({ decisionQuote: v })}
                multiline
                rows={5}
                placeholder="e.g. We've reviewed this order and our decision is final…"
                error={show2 ? errors2.decisionQuote : undefined}
                dataQa="decision-quote"
              />
              {anchorHit ? (
                <p className="anchor-hint" data-qa="anchor-hint">
                  <Icon name="check" size={15} /> This message contains Vinted&apos;s final line. It will be quoted in
                  your Letter Before Action and your pack.
                </p>
              ) : null}
              <div className="want-block">
                <Segmented
                  name="want"
                  label="What are you asking for?"
                  value={state.intake.want}
                  onChange={(v) => setIntake({ want: v as WantType })}
                  options={[
                    { value: 'refund', label: 'Refund' },
                    { value: 'return', label: 'Return the item' },
                    { value: 'both', label: 'Both' },
                  ]}
                />
              </div>
            </section>
          </div>
        ) : null}

        {step === 3 ? (
          <div className="form-stack">
            <section className="card form-card">
              <div
                className={`dropzone ${dragOver ? 'drag-over' : ''}`}
                onDragOver={(e) => {
                  e.preventDefault();
                  setDragOver(true);
                }}
                onDragLeave={() => setDragOver(false)}
                onDrop={(e) => {
                  e.preventDefault();
                  setDragOver(false);
                  void handleFiles(e.dataTransfer.files);
                }}
                data-qa="dropzone"
              >
                <span className="dropzone-icon"><Icon name="upload" size={26} /></span>
                <h2>{busyFiles ? 'Reading your files…' : 'Drag files here'}</h2>
                <p className="dropzone-sub">
                  Chat screenshots, receipts, listing photos, tracking, the decision message. You can add more later.
                </p>
                <button type="button" className="btn btn-secondary" onClick={() => fileInputRef.current?.click()} disabled={busyFiles}>
                  Choose files
                </button>
                <p className="dropzone-formats">JPG, PNG, WEBP, PDF or TXT · up to 15 MB each · files stay on your device</p>
                <input
                  ref={fileInputRef}
                  type="file"
                  multiple
                  accept={ACCEPT_ATTR}
                  className="sr-only"
                  onChange={(e) => void handleFiles(e.target.files)}
                  data-qa="intake-file-input"
                  tabIndex={-1}
                />
              </div>
              {fileError ? (
                <p className="field-error file-error" role="alert" data-qa="file-error">
                  <Icon name="alert" size={14} /> {fileError}
                </p>
              ) : null}
            </section>

            {state.evidence.length > 0 ? (
              <section className="card form-card">
                <div className="card-title-row">
                  <h2 className="card-title">Files added ({state.evidence.length})</h2>
                  <span className="chip chip-onfile">On this device</span>
                </div>
                <ul className="intake-evidence-list">
                  {state.evidence.map((item) => (
                    <li key={item.id} className="intake-evidence" data-qa="intake-evidence-item">
                      <div className="evidence-thumb">
                        {item.file?.thumbDataUrl ? (
                          <img src={item.file.thumbDataUrl} alt="" />
                        ) : (
                          <span><Icon name="file" size={20} /></span>
                        )}
                      </div>
                      <div className="intake-evidence-main">
                        <div className="intake-evidence-name">{item.file?.name ?? item.label}</div>
                        <div className="intake-evidence-controls">
                          <SelectField
                            label="Type"
                            value={item.type}
                            onChange={(v) => updateEvidence(item.id, { type: v as EvidenceType })}
                            options={MODULE.evidenceTypes.map((t) => ({ value: t.id, label: t.label }))}
                          />
                          <TextField
                            label="Date"
                            value={item.date ?? ''}
                            onChange={(v) => updateEvidence(item.id, { date: v })}
                            type="date"
                          />
                        </div>
                      </div>
                      <button
                        type="button"
                        className="icon-btn"
                        aria-label={`Remove ${item.file?.name ?? item.label}`}
                        onClick={() => removeEvidence(item.id)}
                      >
                        <Icon name="trash" size={18} />
                      </button>
                    </li>
                  ))}
                </ul>
              </section>
            ) : (
              <div className="empty-note">
                <Icon name="info" size={18} />
                <p>
                  No files yet — that is fine. You can continue and add evidence on the next screen, or load the
                  sample case from the home page to see the full flow.
                </p>
              </div>
            )}
          </div>
        ) : null}
        </div>

      </div>

      <BottomBar>
        {step > 1 ? (
          <button type="button" className="btn btn-secondary" onClick={back} data-qa="intake-back">
            Back
          </button>
        ) : null}
        <button type="button" className="btn btn-primary bottombar-grow" onClick={next} data-qa="intake-next">
          {step === 1 && 'Continue to what happened'}
          {step === 2 && 'Continue to evidence'}
          {step === 3 && 'Continue to evidence score'}
          <Icon name="arrowRight" size={18} />
        </button>
      </BottomBar>
    </AppShell>
  );
}
