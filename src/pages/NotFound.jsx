import { Link } from 'react-router-dom';
import useSEO from '../hooks/useSEO';
import { ArrowRightIcon, OrbitIcon } from '../components/Icons/Icons';
import '../styles/Credits.css';

function NotFound() {
  useSEO({
    title: '404 — Signal Lost',
    description: 'The requested orbital coordinates could not be located on SpaceView.',
    robots: 'noindex,follow',
  });

  return (
    <div className="page">
      <div className="container">
        <section className="hud-panel not-found-panel">
          <span className="hud-label">Telemetry Error // 404</span>
          <h1 className="not-found-code telemetry-num">404</h1>
          <h2 className="not-found-title">Signal Lost</h2>
          <p className="not-found-desc">
            The orbital coordinates you requested do not match any active
            observatory module or archive entry.
          </p>
          <div className="not-found-actions">
            <Link to="/" className="btn btn-primary">
              <span>Return Home</span>
              <ArrowRightIcon size={15} />
            </Link>
            <Link to="/solar-system" className="btn btn-secondary">
              <OrbitIcon size={16} />
              <span>3D Solar System</span>
            </Link>
          </div>
        </section>
      </div>
    </div>
  );
}

export default NotFound;
