import { Link, useLocation } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';

export default function Header() {
  const { user, profile, signIn, signOut } = useAuth();
  const location = useLocation();

  const navLink = (to, label) => (
    <Link className={`nav-link ${location.pathname === to ? 'active' : ''}`} to={to}>
      {label}
    </Link>
  );

  return (
    <header className="app-header">
      <Link to="/" className="brand">
        WOWI<span>-FAM</span>
      </Link>
      <nav className="app-nav">
        {user && profile?.familyId && navLink('/board', 'Family Board')}
        {user && profile?.familyId && navLink('/chat', 'Chat')}
        {user && profile?.role === 'matriarch' && navLink('/admin', 'Admin')}
        {navLink('/leaderboard', 'Global Leaderboard')}
      </nav>
      <div className="auth-controls">
        {user ? (
          <>
            {profile?.photoURL && <img className="avatar-sm" src={profile.photoURL} alt="" />}
            <span className="user-name">{profile?.displayName ?? user.displayName}</span>
            <button className="btn btn-ghost" onClick={signOut}>
              Sign out
            </button>
          </>
        ) : (
          <button className="btn btn-primary" onClick={signIn}>
            Sign in with Google
          </button>
        )}
      </div>
    </header>
  );
}
