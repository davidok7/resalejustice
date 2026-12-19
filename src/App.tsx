import { BrowserRouter, Routes, Route, useLocation } from 'react-router-dom';
import { useEffect } from 'react';
import Landing from './pages/Landing';
import CaseIntake from './pages/CaseIntake';
import EvidenceScore from './pages/EvidenceScore';
import PackPreview from './pages/PackPreview';
import FilingGuide from './pages/FilingGuide';
import Terms from './pages/Terms';
import Privacy from './pages/Privacy';
import NotFound from './pages/NotFound';

function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => {
    try {
      window.scrollTo(0, 0);
    } catch {
      // ignore
    }
  }, [pathname]);
  return null;
}

export default function App() {
  return (
    <BrowserRouter>
      <ScrollToTop />
      <Routes>
        <Route path="/" element={<Landing />} />
        <Route path="/case/new" element={<CaseIntake />} />
        <Route path="/case/:id/score" element={<EvidenceScore />} />
        <Route path="/case/:id/pack" element={<PackPreview />} />
        <Route path="/case/:id/filing" element={<FilingGuide />} />
        <Route path="/privacy" element={<Privacy />} />
        <Route path="/terms" element={<Terms />} />
        <Route path="*" element={<NotFound />} />
      </Routes>
    </BrowserRouter>
  );
}
