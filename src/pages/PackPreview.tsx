import { useEffect, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { AppShell, BottomBar } from '../components/AppShell';
import { Icon } from '../components/icons';
import { Segmented, TextField, Toggle } from '../components/fields';
import { LbaPaper, TimelinePackPaper } from '../components/PackPaper';
import { ACTIVE_MODULE_ID, getModule } from '../modules/registry';
import type { DefendantPath } from '../modules/types';
import { useCaseStore } from '../store/useCaseStore';
import { netLossOf, type CaseIntake } from '../store/types';
import { useDerived } from '../hooks/useDerived';
import { addDaysISO, formatGBP, formatUKDate, todayISO } from '../engine/format';
import { PRICE_LABEL, PRICE_NOTES } from '../config/pricing';
import { buildEvidencePack } from '../pdf/buildPack';
import { bytesToBlob, downloadBlob } from '../lib/download';
import { useToast } from '../store/useToast';

const MODULE = getModule(ACTIVE_MODULE_ID);
const PLATFORM_PATH = MODULE.parties.paths.find((p) => p.id === 'platform') ?? MODULE.parties.paths[0];

const PACK_FILES = [
  { icon: 'file', name: 'letter', ext: 'pdf', label: 'Letter Before Action', meta: 'A4 PDF', tone: 'teal' },
  { icon: 'layers', name: 'timeline', ext: 'pdf', label: 'Evidence Timeline Pack', meta: 'A4 PDF', tone: 'navy' },
  { icon: 'archive', name: 'pack', ext: 'zip', label: 'Complete pack', meta: 'ZIP', tone: 'amber' },
  { icon: 'calendar', name: 'deadlines', ext: 'ics', label: 'Calendar reminders', meta: 'Calendar', tone: 'green' },
];

type Tab = 'letter' | 'timeline';
type DownloadKind = 'zip' | 'letter' | 'timeline';

export default function PackPreview() {
  const { id } = useParams();
  const navigate = useNavigate();
  const toast = useToast((s) => s.show);
  const current = useCaseStore((s) => s.current);
  const load = useCaseStore((s) => s.load);
  const update = useCaseStore((s) => s.update);
  const [missing, setMissing] = useState(false);
  const [tab, setTab] = useState<Tab>('letter');
  const [busy, setBusy] = useState<DownloadKind | null>(null);
  const [status, setStatus] = useState<string | null>(null);
  /* v1.3.0: short 'done' state on the button that just finished a download. */
  const [doneKind, setDoneKind] = useState<DownloadKind | null>(null);
  const doneTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (doneTimer.current) clearTimeout(doneTimer.current);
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
  const derived = useDerived(activeCase, MODULE);

  if (missing && !activeCase) {
    return (
      <AppShell stage={3} backTo="/">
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
  if (!activeCase || !derived) {
    return (
      <AppShell stage={3} backTo="/">
        <div className="page container narrow" />
      </AppShell>
    );
  }

  const { ctx } = derived;
  const netLoss = netLossOf(activeCase.intake);
  const today = todayISO();
  const includeInterest = activeCase.pack.includeInterest;
  const interest = MODULE.filing.interest;

  function updateSender(patch: Partial<{ name: string; address: string; email: string }>) {
    update((s) => ({ sender: { ...s.sender, ...patch } }));
  }

  function updateIntake(patch: Partial<CaseIntake>) {
    update((s) => ({ intake: { ...s.intake, ...patch } }));
  }

  function updatePack(patch: Partial<{ deadlineDate: string; includeInterest: boolean }>) {
    update((s) => ({ pack: { ...s.pack, ...patch } }));
  }

  async function handleDownload(kind: DownloadKind) {
    if (!activeCase || busy) return;
    setBusy(kind);
    setStatus(null);
    try {
      const files = await buildEvidencePack(activeCase, MODULE);
      let ok = false;
      if (kind === 'zip') ok = downloadBlob(bytesToBlob(files.zip, 'application/zip'), files.zipName);
      else if (kind === 'letter') ok = downloadBlob(bytesToBlob(files.letter, 'application/pdf'), files.letterName);
      else ok = downloadBlob(bytesToBlob(files.timelinePack, 'application/pdf'), files.timelineName);
      if (!ok) throw new Error('download blocked');
      update((s) => ({ pack: { ...s.pack, generatedAt: new Date().toISOString() } }));
      const msg = kind === 'zip' ? 'Evidence pack downloaded — check your Downloads folder.' : 'PDF downloaded.';
      setStatus(msg);
      setDoneKind(kind);
      if (doneTimer.current) clearTimeout(doneTimer.current);
      doneTimer.current = setTimeout(() => setDoneKind(null), 2400);
      toast(kind === 'zip' ? 'Evidence pack downloaded' : 'PDF downloaded');
    } catch {
      const msg = "We couldn't build the pack. Please try again.";
      setStatus(msg);
      toast(msg, 'error');
    } finally {
      setBusy(null);
    }
  }

  const defaultDeadline = addDaysISO(today, MODULE.filing.preAction.letterBeforeClaimDays);

  return (
    <AppShell stage={3} backTo={`/case/${activeCase.id}/score`}>
      <div className="page container">
        <div className="page-head">
          <p className="kicker">Step 3 · Evidence pack preview</p>
          <h1>Check the documents, then download</h1>
          <p className="section-sub">
            Both PDFs use fixed templates and your own facts — no AI-written legal wording. Edit your details on the
            right and the preview changes straight away.
          </p>
        </div>

        <ul className="file-dash" aria-label="Files in your pack">
          {PACK_FILES.map((f) => (
            <li key={f.name} className={`dash-card dash-${f.tone}`}>
              <span className="dash-icon"><Icon name={f.icon} size={19} /></span>
              <span className="dash-copy">
                <span className="dash-name">
                  {f.name}
                  <span className="fn-ext">{f.ext}</span>
                </span>
                <span className="dash-label">{f.label}</span>
              </span>
              <span className="dash-meta">{f.meta}</span>
            </li>
          ))}
        </ul>

        <div className="pack-grid">
          <section className="paper-pane" aria-label="Document preview">
            <div className="paper-tabs" role="tablist" aria-label="Document preview tabs">
              <button
                type="button"
                role="tab"
                aria-selected={tab === 'letter'}
                className={`tab-btn ${tab === 'letter' ? 'active' : ''}`}
                onClick={() => setTab('letter')}
                data-qa="tab-letter"
              >
                <span className="tab-num">1</span> Letter Before Action
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={tab === 'timeline'}
                className={`tab-btn ${tab === 'timeline' ? 'active' : ''}`}
                onClick={() => setTab('timeline')}
                data-qa="tab-timeline"
              >
                <span className="tab-num">2</span> Evidence Timeline Pack
              </button>
            </div>
            <div className="paper-stage">
              <div className="paper-browser" aria-hidden="true">
                <span className="pb-dots"><i /><i /><i /></span>
                <span className="pb-file">{tab === 'letter' ? 'letter' : 'timeline'}<span className="fn-ext">pdf</span></span>
                <span className="pb-tag">Preview</span>
              </div>
              <div className="paper-wrap" key={tab}>
                {tab === 'letter' ? <LbaPaper ctx={ctx} /> : <TimelinePackPaper ctx={ctx} generatedAt={today} />}
              </div>
            </div>
          </section>

          <aside className="pack-controls">
            <section className="card control-card">
              <h2 className="card-title">Your details</h2>
              <div className="form-stack-tight">
                <TextField label="Your name" value={activeCase.sender.name} onChange={(v) => updateSender({ name: v })} dataQa="sender-name" />
                <TextField
                  label="Your address"
                  value={activeCase.sender.address}
                  onChange={(v) => updateSender({ address: v })}
                  multiline
                  rows={2}
                  dataQa="sender-address"
                />
                <TextField
                  label="Your email"
                  type="email"
                  value={activeCase.sender.email}
                  onChange={(v) => updateSender({ email: v })}
                  dataQa="sender-email"
                />
              </div>
              <p className="field-hint">Empty fields appear as [TO BE COMPLETED] in the documents.</p>
            </section>

            <section className="card control-card">
              <h2 className="card-title">Who the letter goes to</h2>
              <Segmented
                name="recipient-path"
                value={activeCase.defendantPath}
                onChange={(v) => update({ defendantPath: v as DefendantPath })}
                options={[
                  { value: 'platform', label: PLATFORM_PATH.recipient.name },
                  { value: 'buyer', label: 'Buyer' },
                ]}
              />
              {activeCase.defendantPath === 'platform' ? (
                <p className="recipient-note" data-qa="recipient-note">
                  {PLATFORM_PATH.recipient.name}
                  <br />
                  {PLATFORM_PATH.recipient.address}
                  <br />
                  Company No. {PLATFORM_PATH.recipient.companyNumber}
                </p>
              ) : (
                <div className="form-stack-tight form-stack-top">
                  <TextField
                    label="Buyer's full name"
                    value={activeCase.intake.buyerName}
                    onChange={(v) => updateIntake({ buyerName: v })}
                    dataQa="buyer-name"
                  />
                  <TextField
                    label="Buyer's address (England or Wales)"
                    value={activeCase.intake.buyerAddress}
                    onChange={(v) => updateIntake({ buyerAddress: v })}
                    multiline
                    rows={2}
                    dataQa="buyer-address"
                  />
                </div>
              )}
              <p className="field-hint">Which defendant fits your situation depends on your contract and the facts. This tool does not decide it for you.</p>
            </section>

            <section className="card control-card">
              <h2 className="card-title">Claim &amp; deadline</h2>
              <div className="claim-readonly">
                <span>Amount claimed</span>
                <strong data-qa="claim-amount">{formatGBP(netLoss)}</strong>
              </div>
              <TextField
                label="Response deadline"
                type="date"
                value={ctx.deadlineDate}
                onChange={(v) => updatePack({ deadlineDate: v || defaultDeadline })}
                hint={`Usually ${MODULE.filing.preAction.letterBeforeClaimDays} days from the date you send the letter.`}
                dataQa="deadline-date"
              />
              <Toggle
                checked={includeInterest}
                onChange={(v) => updatePack({ includeInterest: v })}
                label={`Add interest at ${interest.ratePercent}% a year (optional)`}
                dataQa="interest-toggle"
              />
              {includeInterest ? (
                <p className="interest-note" data-qa="interest-note">
                  Adds one sentence at {interest.ratePercent}% a year from {interest.from} ({interest.reference}).{' '}
                  {interest.note} Estimate to today: {formatGBP(ctx.interestAmount ?? 0)} — an estimate only.
                </p>
              ) : null}
            </section>

            <section className="card control-card">
              <h2 className="card-title">Attachments ({ctx.enclosures.length})</h2>
              {ctx.enclosures.length > 0 ? (
                <ul className="enclosure-list" data-qa="enclosure-list">
                  {ctx.enclosures.map((e) => (
                    <li key={e}>{e}</li>
                  ))}
                </ul>
              ) : (
                <p className="field-hint">Nothing attached yet. Add evidence on the Evidence score screen.</p>
              )}
            </section>

            <section className="card control-card download-card">
              <h2 className="card-title">Download</h2>
              <p className="field-hint">{PRICE_NOTES.launchFree}</p>
              <p className="download-price">
                {PRICE_NOTES.plannedLabel}: {PRICE_LABEL}
              </p>
              <p className="field-hint">{PRICE_NOTES.earlyApplies}</p>
              <div className="download-links">
                <button
                  type="button"
                  className={`link-btn ${doneKind === 'letter' ? 'is-done' : ''}`}
                  onClick={() => void handleDownload('letter')}
                  disabled={busy !== null}
                  data-qa="download-letter"
                >
                  {busy === 'letter' ? 'Building the letter…' : 'Download the letter only (PDF)'}
                </button>
                <button
                  type="button"
                  className={`link-btn ${doneKind === 'timeline' ? 'is-done' : ''}`}
                  onClick={() => void handleDownload('timeline')}
                  disabled={busy !== null}
                  data-qa="download-timeline"
                >
                  {busy === 'timeline' ? 'Building the timeline pack…' : 'Download the timeline pack only (PDF)'}
                </button>
              </div>
              <button
                type="button"
                className="btn btn-secondary btn-wide"
                onClick={() => navigate(`/case/${activeCase.id}/filing`)}
                data-qa="goto-filing"
              >
                Next: filing guide <Icon name="arrowRight" size={18} />
              </button>
              {status ? (
                <p className="download-status" role="status" data-qa="download-status">
                  {status}
                </p>
              ) : null}
            </section>
          </aside>
        </div>
      </div>

      <BottomBar>
        <div className="bottombar-info">Free during launch · no payment taken</div>
        <button
          type="button"
          className={`btn btn-primary bottombar-grow ${doneKind === 'zip' ? 'is-done' : ''}`}
          onClick={() => void handleDownload('zip')}
          disabled={busy !== null}
          data-qa="cta-primary"
        >
          <Icon name="download" size={18} /> {busy === 'zip' ? 'Building your pack…' : 'Download evidence pack (.zip)'}
        </button>
      </BottomBar>
    </AppShell>
  );
}
