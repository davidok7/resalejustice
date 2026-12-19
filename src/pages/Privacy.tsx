import { Link } from 'react-router-dom';
import { AppShell } from '../components/AppShell';
import { ACTIVE_MODULE_ID, getModule } from '../modules/registry';
import { formatUKDate } from '../engine/format';

const MODULE = getModule(ACTIVE_MODULE_ID);

export default function Privacy() {
  return (
    <AppShell>
      <div className="page container narrow legal-page">
        <div className="page-head">
          <p className="kicker">Privacy</p>
          <h1>Privacy</h1>
          <p className="section-sub">Last updated {formatUKDate(MODULE.verifiedAt)}.</p>
        </div>

        <section className="card legal-card">
          <h2>The short version</h2>
          <p>
            Your files and case details stay in your browser on your device. Nothing is uploaded to a server. There is
            no account, no tracking and no analytics.
          </p>
        </section>

        <section className="card legal-card">
          <h2>What is stored, and where</h2>
          <ul>
            <li>Case details and draft answers are saved in this browser on this device.</li>
            <li>Evidence files and their previews stay in this browser too.</li>
            <li>Nothing is sent to ResaleJustice or to any third party. The PDFs are made in your browser.</li>
          </ul>
        </section>

        <section className="card legal-card">
          <h2>Your files</h2>
          <p>
            Dates are read on your device from photo data, file names and text. The page only loads its own files.
            That includes the sample images if you load the sample case.
          </p>
        </section>

        <section className="card legal-card">
          <h2>Deleting your data</h2>
          <p>
            Use your browser settings to clear site data for this site, or delete items on the Evidence score screen.
            Once cleared, drafts cannot be recovered — they only ever existed on this device.
          </p>
        </section>

        <section className="card legal-card">
          <h2>Terms</h2>
          <p>
            See <Link to="/terms">Terms of use</Link>.
          </p>
        </section>
      </div>
    </AppShell>
  );
}
