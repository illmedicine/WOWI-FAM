import { Navigate, Route, Routes } from 'react-router-dom';
import { useAuth } from './contexts/AuthContext';
import Header from './components/Header';
import Landing from './pages/Landing';
import FamilyOnboarding from './pages/FamilyOnboarding';
import FamilyBoard from './pages/FamilyBoard';
import FamilyTree from './pages/FamilyTree';
import ClaimEntity from './pages/ClaimEntity';
import AcceptEditorInvite from './pages/AcceptEditorInvite';
import Chat from './pages/Chat';
import Leaderboard from './pages/Leaderboard';
import FamilyAdmin from './pages/MatriarchAdmin';
import Manifesto from './pages/Manifesto';
import DataEthicsBoard from './pages/DataEthicsBoard';
import PrivacyPolicy from './pages/PrivacyPolicy';
import SampleGallery from './pages/SampleGallery';
import Footer from './components/Footer';

function Gate({ children, requireFamily, requireHead }) {
  const { user, profile, loading } = useAuth();

  if (loading) {
    return (
      <div className="page-loading">
        <div className="dna-spinner">
          {Array.from({ length: 12 }, (_, i) => (
            <span key={i} />
          ))}
        </div>
        <span>Loading…</span>
      </div>
    );
  }
  // Preserve the query string (e.g. an invite link's ?fid=XXXX) through the
  // sign-in bounce so Landing can forward it on to /join and pre-fill the FID.
  if (!user) return <Navigate to={`/${window.location.search}`} replace />;
  if (requireFamily && !profile?.familyId) return <Navigate to="/join" replace />;
  if (requireHead && profile?.role !== 'head' && profile?.role !== 'matriarch') return <Navigate to="/board" replace />;
  return children;
}

export default function App() {
  const { user, profile, loading } = useAuth();

  return (
    <div className="app-shell">
      <Header />
      <main className="app-main">
        <Routes>
          <Route
            path="/"
            element={
              !loading && user && profile?.familyId ? (
                <Navigate to="/board" replace />
              ) : (
                <Landing />
              )
            }
          />
          <Route
            path="/join"
            element={
              <Gate>
                {profile?.familyId ? <Navigate to="/board" replace /> : <FamilyOnboarding />}
              </Gate>
            }
          />
          <Route
            path="/board"
            element={
              <Gate requireFamily>
                <FamilyBoard />
              </Gate>
            }
          />
          <Route
            path="/tree"
            element={
              <Gate requireFamily>
                <FamilyTree />
              </Gate>
            }
          />
          <Route path="/claim" element={<ClaimEntity />} />
          <Route path="/build" element={<AcceptEditorInvite />} />
          <Route
            path="/chat"
            element={
              <Gate requireFamily>
                <Chat />
              </Gate>
            }
          />
          <Route
            path="/admin"
            element={
              <Gate requireFamily requireHead>
                <FamilyAdmin />
              </Gate>
            }
          />
          <Route path="/leaderboard" element={<Leaderboard />} />
          <Route path="/gallery" element={<SampleGallery />} />
          <Route path="/manifesto" element={<Manifesto />} />
          <Route path="/ethics-board" element={<DataEthicsBoard />} />
          <Route path="/privacy" element={<PrivacyPolicy />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </main>
      <Footer />
    </div>
  );
}
