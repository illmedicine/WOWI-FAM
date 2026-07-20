import { Link } from 'react-router-dom';

export default function Footer() {
  return (
    <footer className="app-footer">
      <p className="footer-tagline">We are all branches of the same tree, rooted in the same Earth.</p>
      <nav className="footer-links">
        <Link to="/manifesto">Manifesto</Link>
        <span aria-hidden="true">·</span>
        <Link to="/ethics-board">Data Ethics &amp; Board</Link>
        <span aria-hidden="true">·</span>
        <Link to="/privacy">Privacy &amp; Trust</Link>
        <span aria-hidden="true">·</span>
        <Link to="/gallery">Famous Trees</Link>
        <span aria-hidden="true">·</span>
        <Link to="/leaderboard">Global Leaderboard</Link>
      </nav>
      <p className="footer-fine">
        WI-FAM — a Lineage Mesh Network by Illy Robotic Instruments. Your lineage is never sold.
      </p>
    </footer>
  );
}
