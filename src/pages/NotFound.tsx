import { Link, useLocation, useNavigate } from 'react-router-dom';
import { AppShell } from '../components/AppShell';
import { Icon } from '../components/icons';

export default function NotFound() {
  const location = useLocation();
  const navigate = useNavigate();
  const isCase = location.pathname.startsWith('/case/');
  return (
    <AppShell>
      <div className="page container narrow">
        <div className="card missing-card" data-qa="not-found">
          <span className="missing-icon"><Icon name="file" size={26} /></span>
          {isCase ? (
            <>
              <h1>This draft isn&apos;t on this device.</h1>
              <p>Drafts are saved in this browser only. Start a new check, or load the sample case from the home page.</p>
              <button type="button" className="btn btn-primary" onClick={() => navigate('/case/new')}>
                Start a new check
              </button>
            </>
          ) : (
            <>
              <h1>Page not found</h1>
              <p>The page you were looking for does not exist. Go back to the home page to begin again.</p>
              <Link to="/" className="btn btn-primary">
                Go to home
              </Link>
            </>
          )}
        </div>
      </div>
    </AppShell>
  );
}
