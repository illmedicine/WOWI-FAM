import { Navigate, Route, Routes } from 'react-router-dom';
import { useAuth } from './contexts/AuthContext';
import Header from './components/Header';
import Landing from './pages/Landing';
import FamilyOnboarding from './pages/FamilyOnboarding';
import FamilyBoard from './pages/FamilyBoard';
import Chat from './pages/Chat';
import Leaderboard from './pages/Leaderboard';
import MatriarchAdmin from './pages/MatriarchAdmin';

function Gate({ children, requireFamily, requireMatriarch }) {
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
  if (!user) return <Navigate to="/" replace />;
  if (requireFamily && !profile?.familyId) return <Navigate to="/join" replace />;
  if (requireMatriarch && profile?.role !== 'matriarch') return <Navigate to="/board" replace />;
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
              <Gate requireFamily requireMatriarch>
                <MatriarchAdmin />
              </Gate>
            }
          />
          <Route path="/leaderboard" element={<Leaderboard />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </main>
    </div>
  );
}
