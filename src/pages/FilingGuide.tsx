import { useEffect, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { AppShell, BottomBar } from '../components/AppShell';
import { Icon } from '../components/icons';
import { CheckboxRow, TextField, Toggle } from '../components/fields';
import { ACTIVE_MODULE_ID, getModule } from '../modules/registry';
import { useCaseStore } from '../store/useCaseStore';
import { netLossOf } from '../store/types';
import { formatGBP, formatUKDate, numberToInput, parseMoneyInput, todayISO } from '../engine/format';
import { hearingFee, issueFee } from '../engine/fee';
import { buildDeadlineSet, buildIcs } from '../ics/buildIcs';
import { downloadBlob } from '../lib/download';
import { useToast } from '../store/useToast';

const MODULE = getModule(ACTIVE_MODULE_ID);
const FILING = MODULE.filing;

const STEPS: { id: string; title: string; body: string }[] = [
  {
    id: 'send-letter',
    title: 'Send your Letter Before Action',
    body: 'Post it with tracked or recorded delivery, or email it and keep proof of what you sent.',
  },
  {
    id: 'wait',
    title: `Wait ${FILING.preAction.letterBeforeClaimDays} days for a reply`,
    body: 'The template asks for a reply by the deadline shown in your letter.',
  },
  {
    id: 'mcol',
    title: 'File with MCOL if there is no reply',
    body: 'Use Money Claim Online and pay the issue fee by card. Confirm the fee on gov.uk first.',
  },
  {
    id: 'response',
    title: "Wait for the defendant's response",
    body: 'The court tells you what happens next and gives you a deadline to respond.',
  },
  {
    id: 'default',
    title: 'Apply for a default judgment if there is no response',
    body: 'GOV.UK explains the default judgment process and the current fees.',
  },
  {
    id: 'enforce',
    title: 'If a judgment is not paid',
    body: 'GOV.UK sets out the options for getting a judgment paid.',
  },
];

const BEFORE_YOU_ESCALATE: { id: string; label: string }[] = [
  { id: 'esc-email', label: 'I have contacted Vinted in writing and kept a copy of what I sent.' },
  { id: 'esc-decision', label: 'I have the decision message and the date it was sent.' },
  { id: 'esc-postage', label: 'I have proof of postage and delivery, including the parcel weight if I have it.' },
  { id: 'esc-understand', label: 'I understand this tool is not legal advice and does not predict the outcome.' },
];

/** Quick-pick claim amounts for the court fee calculator (issue fee bands change at £300, £500, £1,000 and £1,500). */
const FEE_PRESETS = [150, 320, 750, 1500];

export default function FilingGuide() {
  const { id } = useParams();
  const navigate = useNavigate();
  const toast = useToast((s) => s.show);
  const current = useCaseStore((s) => s.current);
  const load = useCaseStore((s) => s.load);
  const update = useCaseStore((s) => s.update);
  const [missing, setMissing] = useState(false);
  const [showHearing, setShowHearing] = useState(false);
  const [feeAmount, setFeeAmount] = useState<string>('');
  /* v1.3.0: short 'done' state on the calendar download button. */
  const [icsDone, setIcsDone] = useState(false);
  const icsTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (icsTimer.current) clearTimeout(icsTimer.current);
    };
  }, []);

  useEffect(() => {
    if (!id) return;
    if (current?.id !== id) {
      const c = load(id);
      setMissing(!c);
    } else {
      setMissing(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  const activeCase = current && current.id === id ? current : null;

  useEffect(() => {
    if (activeCase) {
      const base = activeCase.filing.claimAmount ?? netLossOf(activeCase.intake);
      setFeeAmount(base > 0 ? numberToInput(base) : '');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeCase?.id]);

  if (missing && !activeCase) {
    return (
      <AppShell stage={4} backTo="/">
        <div className="page container narrow">
          <div className="card missing-card" data-qa="missing-case">
            <span className="missing-icon"><Icon name="file" size={26} /></span>
            <h1>This draft isn&apos;t on this device.</h1>
            <p>Drafts are saved in this browser only. Start a new check, or load the sample case from the home page.</p>
            <button type="button" className="btn btn-primary" onClick={() => navigate('/case/new')}>
              Start a new check
            </button>
          </div>
        </div>
      </AppShell>
    );
  }
  if (!activeCase) {
    return (
      <AppShell stage={4} backTo="/">
        <div className="page container narrow" />
      </AppShell>
    );
  }

  const today = todayISO();
  const deadlineSet = buildDeadlineSet(today, FILING.preAction.letterBeforeClaimDays);
  const parsedAmount = parseMoneyInput(feeAmount);
  const issue = Number.isFinite(parsedAmount) ? issueFee(parsedAmount, FILING.issueFeeBands) : null;
  const hearing = Number.isFinite(parsedAmount) ? hearingFee(parsedAmount, FILING.hearingFeeBands) : null;
  const netLoss = netLossOf(activeCase.intake);
  const steps = activeCase.filing.steps ?? {};

  function toggleStep(stepId: string, checked: boolean) {
    update((s) => ({ filing: { ...s.filing, steps: { ...s.filing.steps, [stepId]: checked } } }));
  }

  function downloadIcs() {
    try {
      const ics = buildIcs({
        calendarName: `ResaleJustice deadlines — ${activeCase?.intake.orderRef || activeCase?.id}`,
        uidBase: `rj-${activeCase?.id}`,
        events: [
          {
            date: deadlineSet.sendLetter,
            summary: 'Send your Letter Before Action',
            description: `Order ${activeCase?.intake.orderRef || ''}. Send your letter and keep proof of postage.`,
          },
          {
            date: deadlineSet.deadline,
            summary: 'Letter Before Action deadline — check for a reply',
            description: `Reply deadline for order ${activeCase?.intake.orderRef || ''}.`,
          },
          {
            date: deadlineSet.fileClaim,
            summary: 'File with MCOL',
            description: 'If there is no reply or payment, file at gov.uk/make-court-claim-for-money.',
          },
        ],
        now: new Date(),
      });
      const blob = new Blob([ics], { type: 'text/calendar;charset=utf-8' });
      const ok = downloadBlob(blob, `resalejustice-deadlines-${activeCase?.id}.ics`);
      if (!ok) throw new Error('blocked');
      toast('Calendar file downloaded');
      setIcsDone(true);
      if (icsTimer.current) clearTimeout(icsTimer.current);
      icsTimer.current = setTimeout(() => setIcsDone(false), 2400);
    } catch {
      toast("We couldn't create the calendar file. Please try again.", 'error');
    }
  }

  return (
    <AppShell stage={4} backTo={`/case/${activeCase.id}/pack`}>
      <div className="page container narrow">
        {/* Fixed boundary banner: the tool never picks a defendant or decides to send a claim. */}
        <div className="legal-banner" role="note" data-qa="legal-boundary-banner">
          <span className="legal-banner-icon" aria-hidden="true"><Icon name="shield" size={20} /></span>
          <p>
            <strong>You decide whether to send a claim and who to name.</strong> This tool only orders your files — it
            is not legal advice and does not tell you who to claim against.
          </p>
        </div>
        <div className="page-head">
          <p className="kicker">Step 4 · Filing guide · England &amp; Wales</p>
          <h1>Money Claim Online (MCOL)</h1>
          <p className="section-sub">
            General information from official sources, with the date each detail was checked.
          </p>
        </div>

        {/* ------------------------------------------------ Defendant paths */}
        <section className="card form-card" aria-labelledby="paths-title">
          <div className="card-title-row">
            <h2 id="paths-title" className="card-title">Who is the defendant?</h2>
            <span className="chip chip-recommended">Your choice</span>
          </div>
          <p className="field-hint form-hint-top">
            Two paths are shown side by side. The path you pick fills the recipient on your Letter Before Action and
            this guide. You can change it at any time.
          </p>
          <div className="path-grid" role="radiogroup" aria-label="Defendant path">
            {MODULE.parties.paths.map((p) => {
              const letter = p.id === 'buyer' ? 'A' : 'B';
              const checked = activeCase.defendantPath === p.id;
              return (
                <label
                  key={p.id}
                  className={`path-card path-${p.id} ${checked ? 'active' : ''}`}
                  data-qa={`path-${p.id}`}
                  data-checked={checked}
                >
                  <input
                    type="radio"
                    name="defendant-path"
                    className="sr-only"
                    checked={checked}
                    onChange={() => update({ defendantPath: p.id })}
                  />
                  <span className="path-band" aria-hidden="true" />
                  <span className="path-head">
                    <span className="path-letter">{letter}</span>
                    <span className="path-head-text">
                      <span className="path-role">{p.id === 'buyer' ? 'Path A · the buyer' : 'Path B · the platform'}</span>
                      <strong>{p.title}</strong>
                    </span>
                    <span className="path-radio" aria-hidden="true" />
                  </span>
                  <span className="path-when">{p.whenToUse}</span>
                  <span className="path-recipient">
                    {p.id === 'platform' ? (
                      <>
                        {p.recipient.name}
                        <br />
                        {p.recipient.address}
                        <br />
                        Company No. {p.recipient.companyNumber}
                        <br />
                        <span className="path-neutral-note">Public Companies House record — listed as filed.</span>
                      </>
                    ) : (
                      <>
                        {activeCase.intake.buyerName || '[Buyer name — add in the pack screen]'}
                        <br />
                        {activeCase.intake.buyerAddress || '[Buyer address in England or Wales]'}
                      </>
                    )}
                  </span>
                  {p.id === 'platform' ? (
                    <span className="path-caution" data-qa="path-platform-caution">
                      <strong>Consider the steps that come first.</strong> Message Vinted first and ask your bank about a
                      card chargeback before any claim. These company details are a neutral public record, not a
                      recommendation to claim against Vinted.
                    </span>
                  ) : null}
                  <span className="path-note">{p.mcolEligibilityNote}</span>
                  <span className="path-limit">{p.limitations}</span>
                  <span className="path-sources">
                    {p.officialSources.map((url) => (
                      <a key={url} href={url} target="_blank" rel="noopener noreferrer" onClick={(e) => e.stopPropagation()}>
                        {url.includes('company-information')
                          ? `Companies House · company ${MODULE.defendant.companyNumber ?? ''}`.trim()
                          : `Path ${letter} · GOV.UK MCOL guidance`}{' '}
                        <Icon name="external" size={13} />
                      </a>
                    ))}
                  </span>
                  {checked ? (
                    <span className="path-picked" aria-hidden="true">
                      <Icon name="check" size={13} strokeWidth={3} /> Selected for your letter
                    </span>
                  ) : null}
                </label>
              );
            })}
          </div>
          <div className="notice-box" data-qa="decision-disclaimer">
            <strong>What this tool does not decide</strong>
            <p>{MODULE.parties.decisionDisclaimer}</p>
          </div>
          <p className="verified-line">
            <Icon name="check" size={14} /> Company and address details checked {formatUKDate(MODULE.parties.verifiedAt)}.
            Re-check on Companies House before sending.
          </p>
        </section>

        {/* ------------------------------------------------------- MCOL route */}
        <section className="card form-card" aria-labelledby="mcol-title">
          <h2 id="mcol-title" className="card-title">The court route</h2>
          <p className="route-name">{FILING.routeName}</p>
          <a className="ext-link" href={FILING.officialUrl} target="_blank" rel="noopener noreferrer">
            {FILING.officialLabel} <Icon name="external" size={15} />
          </a>
          <h3 className="sub-heading">Who can use Money Claim Online</h3>
          <ul className="tick-list tick-list-compact">
            {FILING.eligibility.map((item) => (
              <li key={item}><Icon name="check" size={15} /> {item}</li>
            ))}
          </ul>
          <h3 className="sub-heading">Paper route — Form {FILING.paperRoute.form}</h3>
          <p className="body-copy">{FILING.paperRoute.address}</p>
        </section>

        {/* --------------------------------------------------- Fee calculator */}
        <section className="card form-card" aria-labelledby="fee-title" data-qa="fee-card">
          <h2 id="fee-title" className="card-title">Court fee calculator</h2>
          <p className="field-hint form-hint-top">
            Court fees are official fees paid to the court, not to ResaleJustice.
          </p>
          <TextField
            label="Claim amount"
            value={feeAmount}
            onChange={setFeeAmount}
            prefix="£"
            type="number"
            inputMode="decimal"
            min="0"
            step="0.01"
            hint={netLoss > 0 ? `Your net loss is ${formatGBP(netLoss)}.` : undefined}
            dataQa="fee-amount"
          />
          <div className="fee-presets" role="group" aria-label="Quick claim amounts">
            {FEE_PRESETS.map((v) => {
              const on = Number.isFinite(parsedAmount) && parsedAmount === v;
              return (
                <button
                  key={v}
                  type="button"
                  className={`fee-chip ${on ? 'is-on' : ''}`}
                  aria-pressed={on}
                  onClick={() => setFeeAmount(String(v))}
                  data-qa={`fee-preset-${v}`}
                >
                  {formatGBP(v)}
                </button>
              );
            })}
          </div>
          <div className="fee-result" aria-live="polite">
            <div className="fee-row">
              <span>Issue fee</span>
              <strong data-qa="issue-fee">{issue ? formatGBP(issue.fee) : '—'}</strong>
            </div>
            <div className="fee-band">{issue ? `Claim amount band: ${issue.bandLabel}` : 'Enter a claim amount to see the fee.'}</div>
            <Toggle
              checked={showHearing}
              onChange={setShowHearing}
              label="If it goes to a hearing"
              dataQa="hearing-toggle"
            />
            {showHearing ? (
              <div className="fee-hearing" data-qa="hearing-fee-row">
                <div className="fee-row">
                  <span>Hearing fee</span>
                  <strong data-qa="hearing-fee">{hearing ? formatGBP(hearing.fee) : '—'}</strong>
                </div>
                <div className="fee-band">{hearing ? `Claim amount band: ${hearing.bandLabel}` : ''}</div>
              </div>
            ) : null}
          </div>
          <p className="fee-note" data-qa="verified-at">{FILING.verifiedLabel}</p>
          <a className="ext-link" href={FILING.sourceUrl} target="_blank" rel="noopener noreferrer">
            gov.uk · EX50 civil court fees <Icon name="external" size={15} />
          </a>
          <ul className="note-list">
            {FILING.notes.map((n) => (
              <li key={n}>{n}</li>
            ))}
          </ul>
        </section>

        {/* ---------------------------------------------------------- Steps */}
        <section className="card form-card" aria-labelledby="steps-title">
          <h2 id="steps-title" className="card-title">Your steps</h2>
          <p className="field-hint form-hint-top">Tick each step as you go. Your ticks are saved on this device.</p>
          <div className="step-checks">
            {STEPS.map((s, i) => (
              <div className="step-check" key={s.id}>
                <span className="step-check-num">{i + 1}</span>
                <CheckboxRow checked={Boolean(steps[s.id])} onChange={(v) => toggleStep(s.id, v)} dataQa={`step-${s.id}`}>
                  <strong>{s.title}</strong>
                  <span className="step-check-body">{s.body}</span>
                </CheckboxRow>
              </div>
            ))}
          </div>
        </section>

        {/* ------------------------------------------------------ Deadlines */}
        <section className="card form-card" aria-labelledby="deadlines-title">
          <h2 id="deadlines-title" className="card-title">Your deadlines</h2>
          <p className="field-hint form-hint-top">
            Three deadlines go into your calendar, each with two reminders. The dates assume you send the letter today.
          </p>
          <ul className="deadline-list">
            <li>
              <span className="deadline-num">1</span>
              <div>
                <strong>Send your Letter Before Action</strong>
                <span>{formatUKDate(deadlineSet.sendLetter)}</span>
              </div>
            </li>
            <li>
              <span className="deadline-num">2</span>
              <div>
                <strong>Letter Before Action deadline — check for a reply</strong>
                <span>{formatUKDate(deadlineSet.deadline)}</span>
              </div>
            </li>
            <li>
              <span className="deadline-num">3</span>
              <div>
                <strong>File with MCOL</strong>
                <span>{formatUKDate(deadlineSet.fileClaim)}</span>
              </div>
            </li>
          </ul>
        </section>

        {/* ------------------------------------------------ Appendix blocks */}
        <section className="card form-card" aria-labelledby="no-response-title">
          <h2 id="no-response-title" className="card-title">What happens if Vinted doesn&apos;t respond</h2>
          <p className="body-copy">
            Sellers who posted about small claims against Vinted report that Vinted often does not respond, and that a
            default judgment follows after the response period. That is seller-reported practice — not a promise, and
            not legal advice. Check the current process on GOV.UK.
          </p>
          <a className="ext-link" href={FILING.officialUrl} target="_blank" rel="noopener noreferrer">
            GOV.UK — what happens after you make a claim <Icon name="external" size={15} />
          </a>
        </section>

        <section className="card form-card" aria-labelledby="escalate-title">
          <h2 id="escalate-title" className="card-title">Before you take it further</h2>
          <div className="step-checks">
            {BEFORE_YOU_ESCALATE.map((c) => (
              <CheckboxRow key={c.id} checked={Boolean(steps[c.id])} onChange={(v) => toggleStep(c.id, v)} dataQa={`check-${c.id}`}>
                {c.label}
              </CheckboxRow>
            ))}
          </div>
        </section>
      </div>

      <BottomBar>
        <div className="bottombar-info">3 deadlines · 2 reminders each</div>
        <button type="button" className={`btn btn-primary bottombar-grow ${icsDone ? 'is-done' : ''}`} onClick={downloadIcs} data-qa="cta-primary">
          <Icon name="calendar" size={18} /> Add the 3 deadlines to your calendar
        </button>
      </BottomBar>
    </AppShell>
  );
}
