import { Link } from 'react-router-dom';
import { AppShell } from '../components/AppShell';
import { ACTIVE_MODULE_ID, getModule } from '../modules/registry';
import { formatUKDate } from '../engine/format';

const MODULE = getModule(ACTIVE_MODULE_ID);
import { PRICE_LABEL, PRICE_NOTES } from '../config/pricing';

export default function Terms() {
  return (
    <AppShell>
      <div className="page container narrow legal-page">
        <div className="page-head">
          <p className="kicker">Terms of use</p>
          <h1>Terms of use</h1>
          <p className="section-sub">Last updated {formatUKDate(MODULE.verifiedAt)}.</p>
        </div>

        <section className="card legal-card">
          <h2>What ResaleJustice is</h2>
          <p>
            ResaleJustice is a self-help evidence-organising tool for Vinted UK sellers. It puts your files in date
            order and flags evidence that is not on file. It then fills your own facts into fixed document templates.
          </p>
          <p>
            It is not legal advice, and using it does not create a solicitor-client relationship. It does not predict
            the outcome of any claim and does not guarantee any outcome.
          </p>
        </section>

        <section className="card legal-card">
          <h2>What it does not do</h2>
          <ul>
            <li>It does not send, file, post or serve anything for you.</li>
            <li>It does not write legal arguments with AI — the templates are fixed and your facts are slotted in.</li>
            <li>It does not choose a defendant for you. The filing guide shows two paths as general information.</li>
            <li>It does not decide whether your claim is suitable for court.</li>
          </ul>
        </section>

        <section className="card legal-card">
          <h2>Your documents</h2>
          <p>
            Every document is a draft that you review, edit, sign and send yourself. Court fees, addresses and
            procedures are taken from official sources on the date shown on the page or document. Confirm them on
            GOV.UK or with the court before you rely on them.
          </p>
        </section>

        <section className="card legal-card">
          <h2>Price</h2>
          <p>
            {PRICE_NOTES.launchFree} When payments open, the Evidence Pack is planned at {PRICE_LABEL}.{' '}
            {PRICE_NOTES.earlyApplies}
          </p>
        </section>

        <section className="card legal-card">
          <h2>Liability</h2>
          <p>
            The tool is provided as is. You are responsible for checking every document before you send or file it.
            ResaleJustice is not responsible for decisions made by Vinted, a court or anyone else.
          </p>
        </section>

        <section className="card legal-card">
          <h2>Your data</h2>
          <p>
            Files stay in your browser on this device. There is no account and no server. See{' '}
            <Link to="/privacy">Privacy</Link>.
          </p>
        </section>
      </div>
    </AppShell>
  );
}
