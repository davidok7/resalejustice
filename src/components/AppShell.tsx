import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { BrandMark, Icon } from './icons';
import { useToast } from '../store/useToast';
import { useCaseStore } from '../store/useCaseStore';

/* ------------------------------------------------------------------ Toast */

export function Toast() {
  const { message, tone } = useToast();
  if (!message) return null;
  return (
    <div className={`toast ${tone === 'error' ? 'toast-error' : ''}`} role="status" aria-live="polite" data-qa="toast">
      <Icon name={tone === 'error' ? 'alert' : 'check'} size={18} />
      <span>{message}</span>
    </div>
  );
}

/* ---------------------------------------------------------- Disclaimer modal */

function DisclaimerModal({ onClose }: { onClose: () => void }) {
  const closeRef = useRef<HTMLButtonElement | null>(null);
  useEffect(() => {
    closeRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  return (
    <div
      className="modal-backdrop"
      role="presentation"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="modal" role="dialog" aria-modal="true" aria-labelledby="disclaimer-title" data-qa="disclaimer-modal">
        <div className="modal-head">
          <div className="modal-title-row">
            <span className="modal-icon"><Icon name="shield" size={20} /></span>
            <h2 id="disclaimer-title">Not legal advice</h2>
          </div>
          <button ref={closeRef} type="button" className="icon-btn" aria-label="Close disclaimer" onClick={onClose}>
            <Icon name="close" size={20} />
          </button>
        </div>
        <ul className="modal-list">
          <li>ResaleJustice is a self-help tool that formats your own evidence into a timeline and a PDF pack.</li>
          <li>It is not legal advice and does not replace a solicitor. It does not predict the outcome of any claim.</li>
          <li>It does not send, file or pay anything for you. You review, sign and send every document yourself.</li>
        </ul>
        <p className="modal-note">
          General information only. Consider Citizens Advice or a solicitor for advice on your situation.
        </p>
        <button type="button" className="btn btn-secondary btn-wide" onClick={onClose}>
          Close
        </button>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ Stepper */

const STEP_LABELS = ['Order', 'Evidence', 'Pack', 'Filing'];

function Stepper({ stage }: { stage: 1 | 2 | 3 | 4 }) {
  return (
    <nav className="stepper container" aria-label="Progress">
      <ol>
        {STEP_LABELS.map((label, i) => {
          const n = (i + 1) as 1 | 2 | 3 | 4;
          const state = n === stage ? 'active' : n < stage ? 'done' : 'todo';
          return (
            <li key={label} className={`step step-${state}`} aria-current={n === stage ? 'step' : undefined}>
              <span className="step-num">{n < stage ? <Icon name="check" size={12} strokeWidth={3} /> : n}</span>
              <span className="step-label">{label}</span>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}

/* ----------------------------------------------------------------- AppShell */

export interface AppShellProps {
  variant?: 'light' | 'dark';
  stage?: 1 | 2 | 3 | 4;
  backTo?: string;
  children: ReactNode;
}

export function AppShell({ variant = 'light', stage, backTo, children }: AppShellProps) {
  const [showDisclaimer, setShowDisclaimer] = useState(false);
  const navigate = useNavigate();
  const storageOk = useCaseStore((s) => s.storageOk);
  const [offline, setOffline] = useState(typeof navigator !== 'undefined' ? navigator.onLine === false : false);

  useEffect(() => {
    const onOff = () => setOffline(true);
    const onOn = () => setOffline(false);
    window.addEventListener('offline', onOff);
    window.addEventListener('online', onOn);
    return () => {
      window.removeEventListener('offline', onOff);
      window.removeEventListener('online', onOn);
    };
  }, []);

  return (
    <div className={`shell shell-${variant} ${stage ? 'has-stage' : ''}`}>
      <header className="topbar">
        <div className="topbar-inner container">
          <div className="tb-left">
            {stage ? (
              <button
                type="button"
                className="icon-btn tb-back"
                aria-label="Go back"
                onClick={() => (backTo ? navigate(backTo) : navigate(-1))}
              >
                <Icon name="back" size={22} />
              </button>
            ) : variant === 'dark' ? (
              <a className="tb-link" href="#how-it-works">
                How it works
              </a>
            ) : (
              <span />
            )}
          </div>
          <Link to="/" className="brand" aria-label="ResaleJustice home">
            <BrandMark size={32} />
            <span className="brand-name">ResaleJustice</span>
          </Link>
          <div className="tb-right">
            <button
              type="button"
              className="legal-badge"
              data-qa="legal-badge"
              aria-haspopup="dialog"
              onClick={() => setShowDisclaimer(true)}
            >
              <Icon name="shield" size={15} />
              <span>Not legal advice</span>
            </button>
          </div>
        </div>
        {stage ? <Stepper stage={stage} /> : null}
      </header>

      {!storageOk ? (
        <div className="banner banner-warn container" role="status">
          This browser blocked saving on this device. You can still work, but your draft will not be kept after you close the tab.
        </div>
      ) : null}
      {offline ? (
        <div className="banner banner-info container" role="status" data-qa="offline-banner">
          You're offline. Your files are safe on this device — reconnect to carry on.
        </div>
      ) : null}

      <main className="main">{children}</main>

      {showDisclaimer ? <DisclaimerModal onClose={() => setShowDisclaimer(false)} /> : null}
      <Toast />
    </div>
  );
}

/* --------------------------------------------------------------- BottomBar */

export function BottomBar({ children, className = '' }: { children: ReactNode; className?: string }) {
  return (
    <div className={`bottombar ${className}`}>
      <div className="bottombar-inner">{children}</div>
    </div>
  );
}
