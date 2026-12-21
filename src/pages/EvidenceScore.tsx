import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { AppShell, BottomBar } from '../components/AppShell';
import { Icon } from '../components/icons';
import { ScoreRing } from '../components/ScoreRing';
import { SelectField, TextField } from '../components/fields';
import { ACTIVE_MODULE_ID, getModule } from '../modules/registry';
import type { DateSource, EvidenceItem, EvidenceType, GapRule, ScoreResult, TimelineItem } from '../modules/types';
import { useCaseStore } from '../store/useCaseStore';
import { netLossOf, type CaseState } from '../store/types';
import { useDerived } from '../hooks/useDerived';
import { itemMatchesRule, ruleStatus, type RuleStatus } from '../engine/score';
import { moveItem } from '../engine/timeline';
import { formatGBP, formatShortDate, formatUKDate } from '../engine/format';
import { ACCEPT_ATTR, processFiles } from '../lib/files';
import { copyText } from '../lib/clipboard';
import { useToast } from '../store/useToast';
import { deleteStoredFile } from '../store/fileStore';

const MODULE = getModule(ACTIVE_MODULE_ID);

const STATUS_LABEL: Record<RuleStatus, string> = {
  'on-file': 'On file',
  'missing-essential': 'Missing — essential',
  'missing-recommended': 'Missing — recommended',
  'not-provided': 'Not provided',
};

const SOURCE_LABEL: Record<DateSource, string> = {
  exif: 'From photo data',
  filename: 'From file name',
  text: 'From text',
  manual: 'You set this date',
  unknown: '',
};

function RuleCard({
  rule,
  status,
  matched,
  onAddFiles,
  onWaive,
  onUnwaive,
}: {
  rule: GapRule;
  status: RuleStatus;
  matched: EvidenceItem[];
  onAddFiles: (rule: GapRule, files: File[]) => Promise<void>;
  onWaive: (id: string) => void;
  onUnwaive: (id: string) => void;
}) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [busy, setBusy] = useState(false);
  const short = rule.shortTitle ?? rule.title;

  async function onPick(list: FileList | null) {
    if (!list || list.length === 0) return;
    setBusy(true);
    try {
      await onAddFiles(rule, Array.from(list));
    } finally {
      setBusy(false);
      if (inputRef.current) inputRef.current.value = '';
    }
  }

  return (
    <article className={`rule-card rule-${status}`} data-qa={`rule-card-${rule.id}`} data-status={status}>
      <div className="rule-head">
        <span className="rule-ico" aria-hidden="true">
          <Icon
            name={status === 'on-file' ? 'check' : status === 'not-provided' ? 'info' : 'alert'}
            size={17}
            strokeWidth={status === 'on-file' ? 3 : 2.2}
          />
        </span>
        <div className="rule-head-text">
          <h3>{rule.title}</h3>
          <div className="rule-chips">
            <span className={`chip ${rule.severity === 'essential' ? 'chip-essential' : 'chip-recommended'}`}>
              {rule.severity === 'essential' ? 'Essential' : 'Recommended'}
            </span>
            <span className={`chip chip-status chip-status-${status}`}>{STATUS_LABEL[status]}</span>
          </div>
        </div>
      </div>

      {status === 'on-file' ? (
        <ul className="rule-files">
          {matched.map((it) => (
            <li key={it.id}>
              <span className="rule-file-thumb">
                {it.file?.thumbDataUrl ? <img src={it.file.thumbDataUrl} alt="" /> : <Icon name="file" size={18} />}
              </span>
              <span className="rule-file-copy">
                <span className="rule-file-name">{it.file?.name ?? it.label}</span>
                <span className="rule-file-meta">
                  {it.date ? formatUKDate(it.date) : 'Date needed'}
                  {it.dateSource && it.date ? ` · ${SOURCE_LABEL[it.dateSource]}` : ''}
                </span>
              </span>
            </li>
          ))}
        </ul>
      ) : null}

      {status !== 'on-file' ? <p className="rule-why">{rule.why}</p> : null}

      {status !== 'on-file' && status !== 'not-provided' ? (
        <>
          <p className="rule-how">
            <strong>Where to find it:</strong>
            <span className="rule-how-text">{rule.howToGet}</span>
          </p>
          <div className="rule-actions">
            <button
              type="button"
              className={`btn btn-sm rule-add ${status === 'missing-essential' ? 'rule-add-hot' : 'btn-soft'}`}
              onClick={() => inputRef.current?.click()}
              disabled={busy}
              data-qa={`add-file-${rule.id}`}
            >
              <Icon name="plus" size={16} /> {busy ? 'Reading…' : 'Add now'}
              <span className="sr-only"> for {short}</span>
            </button>
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => onWaive(rule.id)} data-qa={`waive-${rule.id}`}>
              I don&apos;t have this<span className="sr-only"> — {short}</span>
            </button>
            <input
              ref={inputRef}
              type="file"
              multiple
              accept={ACCEPT_ATTR}
              className="sr-only"
              onChange={(e) => void onPick(e.target.files)}
              data-qa={`file-input-${rule.id}`}
              tabIndex={-1}
            />
          </div>
        </>
      ) : null}

      {status === 'not-provided' ? (
        <div className="rule-waived">
          <p>Marked as not provided. It counts as 0 and will be listed as &ldquo;Not provided&rdquo; in your pack.</p>
          <button type="button" className="btn btn-ghost btn-sm" onClick={() => onUnwaive(rule.id)}>
            Undo<span className="sr-only"> — mark {short} as available again</span>
          </button>
        </div>
      ) : null}
    </article>
  );
}

function TimelineRow({
  item,
  index,
  total,
  editing,
  onToggleEdit,
  onUpdate,
  onRemove,
  onMove,
  dragging,
  onDragStart,
  onDragEnd,
  onDropOn,
}: {
  item: TimelineItem;
  index: number;
  total: number;
  editing: boolean;
  onToggleEdit: () => void;
  onUpdate: (patch: Partial<EvidenceItem>) => void;
  onRemove: () => void;
  onMove: (dir: -1 | 1) => void;
  dragging: boolean;
  onDragStart: () => void;
  onDragEnd: () => void;
  onDropOn: () => void;
}) {
  return (
    <li
      className={`tl-row ${dragging ? 'tl-dragging' : ''} ${!item.date ? 'tl-undated' : ''}`}
      draggable
      onDragStart={(e) => {
        e.dataTransfer.effectAllowed = 'move';
        e.dataTransfer.setData('text/plain', item.evidenceId);
        onDragStart();
      }}
      onDragEnd={onDragEnd}
      onDragOver={(e) => e.preventDefault()}
      onDrop={(e) => {
        e.preventDefault();
        onDropOn();
      }}
      data-qa="timeline-row"
      data-evidence-id={item.evidenceId}
      data-exhibit={item.exhibit}
      data-date={item.date ?? ''}
    >
      <span className="tl-handle" aria-hidden="true">
        <Icon name="grip" size={18} />
      </span>
      <span className="exhibit" data-qa="exhibit">
        {item.exhibit}
      </span>
      <div className="tl-main">
        <div className="tl-title">
          {item.file?.thumbDataUrl ? (
            <img className="tl-thumb" src={item.file.thumbDataUrl} alt="" />
          ) : (
            <span className="tl-fileicon">
              <Icon name="file" size={16} />
            </span>
          )}
          <div className="tl-title-copy">
            <div className="tl-type">{MODULE.templates.typeLabel(item.type)}</div>
            <div className="tl-file">{item.file?.name ?? item.label}</div>
          </div>
        </div>
        {item.note ? <p className="tl-note">{item.note}</p> : null}
        {item.date ? <span className="tl-src">{SOURCE_LABEL[item.dateSource]}</span> : null}
        {editing ? (
          <div className="tl-edit">
            <TextField
              label="Date"
              type="date"
              value={item.date ?? ''}
              onChange={(v) => onUpdate({ date: v || undefined, dateSource: v ? 'manual' : 'unknown' })}
            />
            <SelectField
              label="Type"
              value={item.type}
              onChange={(v) => onUpdate({ type: v as EvidenceType })}
              options={MODULE.evidenceTypes.map((t) => ({ value: t.id, label: t.label }))}
            />
            <TextField
              label="Note"
              value={item.note ?? ''}
              onChange={(v) => onUpdate({ note: v })}
              placeholder="One line about this item"
            />
            <div className="tl-edit-foot">
              <button type="button" className="btn btn-secondary btn-sm" onClick={onToggleEdit}>
                Done<span className="sr-only"> editing {item.exhibit}</span>
              </button>
              <button type="button" className="btn btn-danger-ghost btn-sm" onClick={onRemove}>
                <Icon name="trash" size={15} /> Delete item<span className="sr-only"> {item.exhibit}</span>
              </button>
            </div>
          </div>
        ) : null}
      </div>
      <div className="tl-date">
        {item.date ? <span className="tl-date-text">{formatShortDate(item.date)}</span> : <span className="badge-red">Date needed</span>}
      </div>
      <div className="tl-actions">
        <button
          type="button"
          className="icon-btn"
          aria-label={`Move ${item.exhibit} up`}
          disabled={index === 0}
          onClick={() => onMove(-1)}
        >
          <Icon name="up" size={18} />
        </button>
        <button
          type="button"
          className="icon-btn"
          aria-label={`Move ${item.exhibit} down`}
          disabled={index === total - 1}
          onClick={() => onMove(1)}
        >
          <Icon name="down" size={18} />
        </button>
        <button type="button" className="icon-btn" aria-label={`Edit ${item.exhibit}`} aria-expanded={editing} onClick={onToggleEdit}>
          <Icon name="edit" size={17} />
        </button>
        <button type="button" className="icon-btn icon-btn-danger" aria-label={`Delete ${item.exhibit}`} onClick={onRemove}>
          <Icon name="trash" size={17} />
        </button>
      </div>
    </li>
  );
}

export default function EvidenceScore() {
  const { id } = useParams();
  const navigate = useNavigate();
  const toast = useToast((s) => s.show);
  const current = useCaseStore((s) => s.current);
  const load = useCaseStore((s) => s.load);
  const update = useCaseStore((s) => s.update);
  const [missing, setMissing] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [dragId, setDragId] = useState<string | null>(null);
  const dragIdRef = useRef<string | null>(null);
  const [copied, setCopied] = useState(false);
  const addInputRef = useRef<HTMLInputElement | null>(null);
  const copyTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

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

  useEffect(() => {
    return () => {
      if (copyTimer.current) clearTimeout(copyTimer.current);
    };
  }, []);

  const activeCase: CaseState | null = current && current.id === id ? current : null;
  const derived = useDerived(activeCase, MODULE);

  const ruleTitles = useMemo(() => {
    const map = new Map<string, GapRule>();
    MODULE.ruleSet.rules.forEach((r) => map.set(r.id, r));
    return map;
  }, []);

  if (missing && !activeCase) {
    return (
      <AppShell stage={2} backTo="/">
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
      <AppShell stage={2} backTo="/">
        <div className="page container narrow" />
      </AppShell>
    );
  }

  const { timeline, score, ctx, support } = derived;
  const netLoss = netLossOf(activeCase.intake);
  const outcomeLabel = MODULE.outcomes.find((o) => o.id === activeCase.intake.outcome)?.label ?? activeCase.intake.outcome;
  const applicableRules = MODULE.ruleSet.rules.filter((r) => score.applicable.includes(r.id));
  const waivedEssentials = applicableRules.filter((r) => r.severity === 'essential' && score.waived.includes(r.id));

  async function addFilesToRule(rule: GapRule, files: File[]) {
    const forcedType = rule.matches.type?.[0] ?? 'other';
    const res = await processFiles(files, forcedType);
    if (res.error) toast(res.error, 'error');
    if (res.items.length > 0) {
      update((s) => ({
        evidence: [...s.evidence, ...res.items],
        waived: s.waived.filter((w) => w !== rule.id),
        customOrder: s.customOrder ? [...s.customOrder, ...res.items.map((i) => i.id)] : null,
      }));
      toast(res.items.length === 1 ? 'File added — score updated' : `${res.items.length} files added — score updated`);
    }
  }

  async function addGeneralFiles(files: File[]) {
    const res = await processFiles(files);
    if (res.error) toast(res.error, 'error');
    if (res.items.length > 0) {
      update((s) => ({
        evidence: [...s.evidence, ...res.items],
        customOrder: s.customOrder ? [...s.customOrder, ...res.items.map((i) => i.id)] : null,
      }));
      toast(res.items.length === 1 ? 'Item added to your timeline' : `${res.items.length} items added to your timeline`);
    }
  }

  function addManualItem() {
    const item: EvidenceItem = {
      id: `ev-${Math.random().toString(36).slice(2, 10)}`,
      type: 'other',
      label: 'Manual note',
      dateSource: 'unknown',
      note: '',
    };
    update((s) => ({
      evidence: [...s.evidence, item],
      customOrder: s.customOrder ? [...s.customOrder, item.id] : null,
    }));
    setEditingId(item.id);
    toast('Note added — edit its date and type');
  }

  function waive(ruleId: string) {
    update((s) => ({ waived: Array.from(new Set([...s.waived, ruleId])) }));
  }

  function unwaive(ruleId: string) {
    update((s) => ({ waived: s.waived.filter((w) => w !== ruleId) }));
  }

  function updateEvidence(evidenceId: string, patch: Partial<EvidenceItem>) {
    update((s) => ({
      evidence: s.evidence.map((it) => (it.id === evidenceId ? { ...it, ...patch } : it)),
    }));
  }

  function removeEvidence(evidenceId: string) {
    const target = activeCase?.evidence.find((e) => e.id === evidenceId);
    if (target?.file?.id) void deleteStoredFile(target.file.id);
    update((s) => ({
      evidence: s.evidence.filter((e) => e.id !== evidenceId),
      customOrder: s.customOrder ? s.customOrder.filter((x) => x !== evidenceId) : null,
    }));
    toast('Item removed');
  }

  function reorderEvidence(fromId: string, toId: string) {
    if (!activeCase || fromId === toId) return;
    const ids = timeline.map((t) => t.evidenceId);
    const from = ids.indexOf(fromId);
    const to = ids.indexOf(toId);
    if (from < 0 || to < 0) return;
    const next = moveItem(ids, from, to);
    update({ customOrder: next });
  }

  function moveBy(evidenceId: string, dir: -1 | 1) {
    const ids = timeline.map((t) => t.evidenceId);
    const idx = ids.indexOf(evidenceId);
    const next = moveItem(ids, idx, idx + dir);
    if (next !== ids) update({ customOrder: next });
  }

  async function onCopy() {
    const ok = await copyText(support.text);
    if (ok) {
      setCopied(true);
      toast('Copied!');
      if (copyTimer.current) clearTimeout(copyTimer.current);
      copyTimer.current = setTimeout(() => setCopied(false), 1800);
    } else {
      toast("Your browser blocked the clipboard. Select the text and copy it manually.", 'error');
    }
  }

  return (
    <AppShell stage={2} backTo="/">
      <div className="page container">
        <div className="page-head">
          <p className="kicker">Step 2 · Evidence score &amp; timeline</p>
          <h1>What you have, and what&apos;s missing</h1>
          <p className="section-sub">
            The score shows how complete your evidence is — nothing else. Add files, fix a date or mark an item as not
            provided, and it updates straight away.
          </p>
        </div>

        <div className="case-strip card" data-qa="case-strip">
          <div>
            <span className="strip-label">Order</span>
            <strong>{activeCase.intake.orderRef}</strong>
          </div>
          <div>
            <span className="strip-label">Item</span>
            <strong>{activeCase.intake.itemTitle}</strong>
          </div>
          <div>
            <span className="strip-label">Net loss</span>
            <strong>{formatGBP(netLoss)}</strong>
          </div>
          <div>
            <span className="strip-label">Decision date</span>
            <strong>{activeCase.intake.decisionDate ? formatUKDate(activeCase.intake.decisionDate) : '—'}</strong>
          </div>
          <div>
            <span className="strip-label">Outcome</span>
            <strong>{outcomeLabel}</strong>
          </div>
        </div>

        <section className={`score-hero card tier-${score.tier}`} data-qa="score-hero">
          <div className="score-hero-main">
            <ScoreRing score={score.score} tier={score.tier} />
            <div className="score-hero-copy">
              <div className="score-kicker">Evidence check · how complete your pack is</div>
              <div className="score-label-row">
                <div className="score-tier-label" data-qa="score-label">
                  {score.label}
                </div>
                <span key={score.tier} className={`score-medal ${score.tier === 'ready' || score.tier === 'complete' ? 'is-ready' : ''}`} aria-hidden="true">
                  <Icon name={score.tier === 'ready' || score.tier === 'complete' ? 'check' : 'spark'} size={16} strokeWidth={2.6} />
                </span>
              </div>
              <div className="score-count-line">
                <strong data-qa="score-onfile">{score.onFile}</strong> of <strong>{score.total}</strong> key items on file
              </div>
              <p className="score-caption" data-qa="score-caption">
                {score.caption}
              </p>
            </div>
          </div>
          <div className="score-meter" aria-hidden="true">
            <span style={{ width: `${Math.max(2, score.score)}%` }} />
          </div>
          <ul className="score-stats">
            <li className="stat stat-red">
              <span className="stat-label"><i className="lg lg-red" /> Essential missing</span>
              <b data-qa="count-missing-essential">{score.missingEssential.length}</b>
            </li>
            <li className="stat stat-amber">
              <span className="stat-label"><i className="lg lg-amber" /> Recommended missing</span>
              <b data-qa="count-missing-recommended">{score.missingRecommended.length}</b>
            </li>
            <li className="stat stat-green">
              <span className="stat-label"><i className="lg lg-green" /> On file</span>
              <b data-qa="count-on-file">{score.satisfied.length}</b>
            </li>
            <li className="stat stat-grey">
              <span className="stat-label"><i className="lg lg-grey" /> Not provided</span>
              <b data-qa="count-waived">{score.waived.length}</b>
            </li>
          </ul>
        </section>

        {score.missingEssential.length > 0 ? (
          <div className="alert alert-red" role="status" data-qa="missing-banner">
            <Icon name="alert" size={18} />
            <div>
              <strong>Missing essentials:</strong>{' '}
              {score.missingEssential.map((rid) => ruleTitles.get(rid)?.title ?? rid).join(' · ')}
            </div>
          </div>
        ) : null}

        <div className="score-grid">
          <section className="checklist" aria-labelledby="checklist-title">
            <div className="block-head">
              <h2 id="checklist-title" className="block-title">
                Evidence checklist
              </h2>
              <p className="field-hint">
                Essential items count three times, recommended items once. &ldquo;I don&apos;t have this&rdquo; counts as 0.
              </p>
            </div>
            <div className="rule-list">
              {applicableRules.map((rule) => (
                <RuleCard
                  key={rule.id}
                  rule={rule}
                  status={ruleStatus(rule, score)}
                  matched={activeCase.evidence.filter((it) => itemMatchesRule(it, rule))}
                  onAddFiles={addFilesToRule}
                  onWaive={waive}
                  onUnwaive={unwaive}
                />
              ))}
            </div>
          </section>

          <aside className="side-col">
            <div className="card support-card">
              <div className="card-kicker">Vinted Support</div>
              <h2 className="card-title">Your first message</h2>
              <p className="field-hint">
                Paste this into Vinted Support first — then attach your evidence pack. Short, factual, no legal
                citations.
              </p>
              <pre className="support-text" data-qa="support-text">
                {support.text}
              </pre>
              <div className="support-foot">
                <span className="support-words">{support.wordCount} words</span>
                <button type="button" className={`btn btn-secondary btn-sm ${copied ? 'is-copied' : ''}`} onClick={() => void onCopy()} data-qa="copy-message">
                  {copied ? (
                    <>
                      <Icon name="check" size={16} /> Copied!
                    </>
                  ) : (
                    <>
                      <Icon name="copy" size={16} /> Copy message
                    </>
                  )}
                </button>
              </div>
            </div>

            <div className="card explain-card">
              <h2 className="card-title">What the score means</h2>
              <ul className="explain-list">
                <li>It shows how many of the key evidence items are on file.</li>
                <li>It is not a prediction of outcome and not legal advice.</li>
                <li>Dates are read on your device from photo data, file names and text.</li>
                <li>Nothing here is uploaded or sent anywhere.</li>
              </ul>
            </div>
          </aside>
        </div>

        <section className="card timeline-card" aria-labelledby="timeline-title">
          <div className="card-title-row timeline-head">
            <div>
              <h2 id="timeline-title" className="card-title">
                Timeline
              </h2>
              <p className="field-hint">
                Sorted by date, oldest first. Drag a row or use the arrows to change the order. The E numbers follow the
                order shown.
              </p>
            </div>
            {activeCase.customOrder ? (
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => update({ customOrder: null })} data-qa="resort">
                Re-sort by date
              </button>
            ) : null}
          </div>

          {timeline.length === 0 ? (
            <div className="empty-state" data-qa="timeline-empty">
              <span className="empty-icon">
                <Icon name="clock" size={24} />
              </span>
              <h3>No evidence yet</h3>
              <p>Add files or a note below. Anything without a date goes in the Date needed group at the top.</p>
            </div>
          ) : (
            <ol className="tl-list" data-qa="timeline-list">
              {timeline.map((t, idx) => (
                <TimelineRow
                  key={t.evidenceId}
                  item={t}
                  index={idx}
                  total={timeline.length}
                  editing={editingId === t.evidenceId}
                  onToggleEdit={() => setEditingId((cur) => (cur === t.evidenceId ? null : t.evidenceId))}
                  onUpdate={(patch) => updateEvidence(t.evidenceId, patch)}
                  onRemove={() => removeEvidence(t.evidenceId)}
                  onMove={(dir) => moveBy(t.evidenceId, dir)}
                  dragging={dragId === t.evidenceId}
                  onDragStart={() => {
                    dragIdRef.current = t.evidenceId;
                    setDragId(t.evidenceId);
                  }}
                  onDragEnd={() => {
                    dragIdRef.current = null;
                    setDragId(null);
                  }}
                  onDropOn={() => {
                    const from = dragIdRef.current;
                    if (from) reorderEvidence(from, t.evidenceId);
                    dragIdRef.current = null;
                    setDragId(null);
                  }}
                />
              ))}
            </ol>
          )}

          <div className="tl-add">
            <button
              type="button"
              className="btn btn-soft"
              onClick={() => addInputRef.current?.click()}
              data-qa="timeline-add-files"
            >
              <Icon name="plus" size={17} /> Add evidence files
            </button>
            <button type="button" className="btn btn-ghost" onClick={addManualItem} data-qa="timeline-add-note">
              <Icon name="file" size={17} /> Add a note without a file
            </button>
            <input
              ref={addInputRef}
              type="file"
              multiple
              accept={ACCEPT_ATTR}
              className="sr-only"
              onChange={(e) => {
                const files = e.target.files ? Array.from(e.target.files) : [];
                if (files.length) void addGeneralFiles(files);
                e.target.value = '';
              }}
              data-qa="timeline-file-input"
              tabIndex={-1}
            />
          </div>
        </section>

        {waivedEssentials.length > 0 ? (
          <div className="alert alert-amber" role="status" data-qa="waived-banner">
            <Icon name="info" size={18} />
            <div>You can continue, but an evidence pack without these items is weaker.</div>
          </div>
        ) : null}
      </div>

      <BottomBar>
        <div className="bottombar-info" data-qa="bottombar-score">
          <span className="bottombar-score-num">{score.score}/100</span>
          <span>{score.label}</span>
        </div>
        <button
          type="button"
          className="btn btn-primary bottombar-grow"
          onClick={() => navigate(`/case/${activeCase.id}/pack`)}
          data-qa="cta-primary"
        >
          Next: build my evidence pack <Icon name="arrowRight" size={18} />
        </button>
      </BottomBar>
    </AppShell>
  );
}
