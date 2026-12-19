import type { TemplateContext } from '../modules/types';
import { formatGBP, formatUKDate, formatShortDate } from '../engine/format';

/** On-screen mirror of the Letter Before Action PDF. */
export function LbaPaper({ ctx }: { ctx: TemplateContext }) {
  const letter = ctx.module.templates.buildLetter(ctx);
  return (
    <article className="paper paper-letter" data-qa="paper-letter">
      <div className="pp-watermark" aria-hidden="true">PREVIEW</div>
      <div className="pp-brand">
        <div className="pp-brand-left">
          <span className="pp-mark">RJ</span>
          <strong>ResaleJustice</strong>
          <span className="pp-brand-sub">Evidence pack formatter</span>
        </div>
        <span className="pp-brand-right">Not legal advice</span>
      </div>

      <div className="pp-letter-top">
        <div className="pp-sender">
          <strong>{ctx.sender.name}</strong>
          <span className="pp-keep">{ctx.sender.address}</span>
          <span>{ctx.sender.email}</span>
          <span className="pp-date">{formatUKDate(ctx.letterDate)}</span>
        </div>
        <div className="pp-recipient">
          <span className="pp-label">To</span>
          <strong>{ctx.recipient.name}</strong>
          <span className="pp-keep">{ctx.recipient.address}</span>
          {ctx.recipient.companyNumber ? <span className="pp-muted">Company No. {ctx.recipient.companyNumber}</span> : null}
        </div>
      </div>

      <h2 className="pp-title">{letter.title}</h2>
      <div className="pp-title-rule" />
      <p className="pp-heading">{letter.heading}</p>

      <div className="pp-stats">
        <div className="pp-stat">
          <span>Claim amount</span>
          <strong>{formatGBP(ctx.claimAmount)}</strong>
        </div>
        <div className="pp-stat">
          <span>Reply by</span>
          <strong>{formatUKDate(ctx.deadlineDate)}</strong>
        </div>
        <div className="pp-stat">
          <span>Order</span>
          <strong>{ctx.orderRef}</strong>
        </div>
      </div>

      {letter.paragraphs.map((para, i) => (
        <p key={i} className="pp-para">
          {para}
        </p>
      ))}
      {letter.interestSentence ? <p className="pp-para pp-italic">{letter.interestSentence}</p> : null}

      <h3 className="pp-h3">{letter.timelineHeading}</h3>
      <table className="pp-table">
        <thead>
          <tr>
            <th className="pp-col-ex">Exhibit</th>
            <th className="pp-col-date">Date</th>
            <th>Event</th>
          </tr>
        </thead>
        <tbody>
          {ctx.timeline.length === 0 ? (
            <tr>
              <td colSpan={3} className="pp-muted">No evidence items yet.</td>
            </tr>
          ) : (
            ctx.timeline.map((t) => (
              <tr key={t.evidenceId}>
                <td className="pp-teal pp-bold">{t.exhibit}</td>
                <td>{t.date ? formatUKDate(t.date) : <span className="pp-red">Date needed</span>}</td>
                <td>{ctx.module.templates.eventSummary(t)}</td>
              </tr>
            ))
          )}
        </tbody>
      </table>

      <h3 className="pp-h3">{letter.enclosuresHeading}</h3>
      {ctx.enclosures.length === 0 ? (
        <p className="pp-muted">No enclosures listed.</p>
      ) : (
        <ul className="pp-list">
          {ctx.enclosures.map((e) => (
            <li key={e}>{e}</li>
          ))}
        </ul>
      )}

      <div className="pp-sign">
        <p>{letter.signature}</p>
        <div className="pp-sign-gap" />
        <p><strong>{ctx.sender.name}</strong></p>
        <p className="pp-muted">Signature: ______________________________</p>
      </div>

      <div className="pp-foot">{letter.footer}</div>
    </article>
  );
}

/** On-screen mirror of the Evidence Timeline Pack PDF. */
export function TimelinePackPaper({ ctx, generatedAt }: { ctx: TemplateContext; generatedAt: string }) {
  const labels = ctx.module.templates.evidencePackLabels(ctx);
  const meta: [string, string][] = [
    [labels.rows.orderRef, ctx.orderRef],
    [labels.rows.item, ctx.itemTitle],
    [labels.rows.salePrice, formatGBP(ctx.salePrice)],
    [labels.rows.postage, formatGBP(ctx.postage)],
    [labels.rows.amountReceived, formatGBP(ctx.amountReceived)],
    [labels.rows.netLoss, formatGBP(ctx.netLoss)],
    [labels.rows.outcome, ctx.outcomeLabel],
    [labels.rows.decisionDate, ctx.decisionDate ? formatUKDate(ctx.decisionDate) : 'Date needed'],
    [labels.rows.defendantPath, ctx.defendantPath === 'platform' ? ctx.recipient.name : 'Buyer (address provided by you)'],
    [labels.rows.claimAmount, formatGBP(ctx.claimAmount)],
    [labels.rows.preparedFor, ctx.sender.name],
    [labels.rows.preparedOn, formatUKDate(generatedAt)],
  ];
  const rules = ctx.module.ruleSet.rules.filter((r) => ctx.score.applicable.includes(r.id));
  const notProvided = rules
    .filter((r) => !ctx.score.satisfied.includes(r.id))
    .map((r) => ({
      title: r.title,
      status: ctx.score.waived.includes(r.id) ? 'Not provided' : r.severity === 'essential' ? 'Missing — essential' : 'Missing — recommended',
      tone: ctx.score.waived.includes(r.id) ? 'grey' : r.severity === 'essential' ? 'red' : 'amber',
    }));

  return (
    <article className="paper paper-pack" data-qa="paper-pack">
      <div className="pp-watermark" aria-hidden="true">PREVIEW</div>
      <div className="pp-cover">
        <div className="pp-cover-brand">
          <span className="pp-mark">RJ</span>
          <div>
            <strong>ResaleJustice</strong>
            <span>Evidence pack formatter · Not legal advice</span>
          </div>
        </div>
        <h2>{labels.title}</h2>
        <p>{labels.subtitle}</p>
      </div>

      <section className="pp-section">
        <h3 className="pp-sec"><span>01</span>{labels.metaHeading}</h3>
        <div className="pp-meta-grid">
          {meta.map(([k, v]) => (
            <div key={k} className="pp-meta-cell">
              <span>{k}</span>
              <strong>{v || '—'}</strong>
            </div>
          ))}
        </div>
      </section>

      <section className="pp-section">
        <h3 className="pp-sec"><span>02</span>{labels.scoreHeading}</h3>
        <div className={`pp-score tier-${ctx.score.tier}`}>
          <div className="pp-score-num">
            {ctx.score.score}
            <small>/ 100</small>
          </div>
          <div className="pp-score-body">
            <strong>{ctx.score.label}</strong>
            <div className="pp-bar">
              <span style={{ width: `${Math.max(2, ctx.score.score)}%` }} />
            </div>
            <span className="pp-score-count">{ctx.score.onFile} of {ctx.score.total} key items on file</span>
            <span className="pp-score-cap">{ctx.score.caption}</span>
          </div>
        </div>
      </section>

      {ctx.decisionQuote ? (
        <section className="pp-section">
          <h3 className="pp-sec"><span>03</span>{labels.highlightHeading}</h3>
          <div className="pp-quote">
            <p>&ldquo;{ctx.decisionQuote}&rdquo;</p>
            <span className="pp-quote-meta">
              Vinted decision message{ctx.decisionDate ? ` · ${formatUKDate(ctx.decisionDate)}` : ''} · Order {ctx.orderRef} · Claim {formatGBP(ctx.claimAmount)}
            </span>
          </div>
        </section>
      ) : null}

      <section className="pp-section">
        <h3 className="pp-sec"><span>04</span>{labels.timelineHeading}</h3>
        <table className="pp-table">
          <thead>
            <tr>
              <th className="pp-col-ex">Exhibit</th>
              <th className="pp-col-date">Date</th>
              <th>Event</th>
            </tr>
          </thead>
          <tbody>
            {ctx.timeline.length === 0 ? (
              <tr>
                <td colSpan={3} className="pp-muted">No evidence items yet.</td>
              </tr>
            ) : (
              ctx.timeline.map((t) => (
                <tr key={t.evidenceId}>
                  <td className="pp-teal pp-bold">{t.exhibit}</td>
                  <td>{t.date ? formatShortDate(t.date) : <span className="pp-red">Date needed</span>}</td>
                  <td>{ctx.module.templates.eventSummary(t)}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </section>

      <section className="pp-section">
        <h3 className="pp-sec"><span>05</span>{labels.indexHeading}</h3>
        {ctx.timeline.length === 0 ? (
          <p className="pp-muted">No exhibits yet.</p>
        ) : (
          <ul className="pp-index">
            {ctx.timeline.map((t) => (
              <li key={t.evidenceId}>
                <span className="pp-chip">{t.exhibit}</span>
                <div className="pp-index-copy">
                  <strong>{ctx.module.templates.eventSummary(t)}</strong>
                  <span>
                    {[t.date ? formatUKDate(t.date) : 'Date needed', t.file?.name].filter(Boolean).join(' · ')}
                  </span>
                </div>
                {t.file?.thumbDataUrl ? <img className="pp-index-thumb" src={t.file.thumbDataUrl} alt="" /> : null}
              </li>
            ))}
          </ul>
        )}
      </section>

      {notProvided.length > 0 ? (
        <section className="pp-section">
          <h3 className="pp-sec"><span>06</span>{labels.appendixHeading}</h3>
          <ul className="pp-notprovided">
            {notProvided.map((row) => (
              <li key={row.title}>
                <i className={`pp-dot pp-dot-${row.tone}`} />
                <span>{row.title}</span>
                <em className={`pp-status pp-status-${row.tone}`}>{row.status}</em>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <div className="pp-foot">{labels.footer}</div>
    </article>
  );
}
