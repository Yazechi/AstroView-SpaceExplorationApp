import { Link } from 'react-router-dom';
import { ExternalLinkIcon, OrbitIcon } from '../Icons/Icons';
import './Footer.css';

function Footer() {
  const year = new Date().getFullYear();

  return (
    <footer className="footer">
      <div className="footer-inner">
        <div className="footer-grid">
          <div className="footer-brand-col">
            <Link to="/" className="footer-brand">
              <span className="footer-brand-mark">
                <OrbitIcon size={20} />
              </span>
              <span className="footer-brand-name">AstroView</span>
            </Link>
            <p className="footer-mission">
              An interactive orbital observatory for exploring live telemetry,
              upcoming launches, Earth observation, and humanity&apos;s record
              across the Solar System.
            </p>
            <p className="footer-disclaimer">
              Independent educational observatory. Data from NASA Open APIs — not
              affiliated with or endorsed by NASA.
            </p>
          </div>

          <div className="footer-col">
            <h2 className="footer-heading">Live Telemetry</h2>
            <ul className="footer-links">
              <li><Link to="/iss-tracker">ISS Live Tracker</Link></li>
              <li><Link to="/launches">Upcoming Launches</Link></li>
              <li><Link to="/earth">Earth from Space</Link></li>
              <li><Link to="/asteroids">Asteroids Radar</Link></li>
              <li><Link to="/space-weather">Space Weather</Link></li>
            </ul>
          </div>

          <div className="footer-col">
            <h2 className="footer-heading">Explore</h2>
            <ul className="footer-links">
              <li><Link to="/solar-system">3D Solar System</Link></li>
              <li><Link to="/apod-gallery">APOD Gallery</Link></li>
              <li><Link to="/mars-rover">Mars Rover</Link></li>
              <li><Link to="/exoplanets">Exoplanets</Link></li>
              <li><Link to="/celestial-bodies">Celestial Bodies</Link></li>
            </ul>
          </div>

          <div className="footer-col">
            <h2 className="footer-heading">Archive &amp; Info</h2>
            <ul className="footer-links">
              <li><Link to="/missions">Missions</Link></li>
              <li><Link to="/astronauts">Astronauts</Link></li>
              <li><Link to="/timeline">Timeline</Link></li>
              <li><Link to="/search">Search</Link></li>
              <li><Link to="/credits">Credits &amp; Sources</Link></li>
            </ul>
          </div>
        </div>

        <div className="footer-sources">
          <span className="hud-label">Data Sources</span>
          <p>
            NASA Open APIs &middot; NASA/NOAA DSCOVR EPIC &middot; NASA EONET
            &middot; NASA Exoplanet Archive (Caltech/IPAC) &middot; NOAA SWPC
            &middot; The Space Devs (Launch Library 2) &middot; WhereTheISS.at
            &middot; Esri / OpenStreetMap
          </p>
        </div>

        <div className="footer-bottom">
          <p className="footer-credit">
            Created by{' '}
            <strong>Kevin Kristian Pakpahan (Yazechi)</strong>
            {' '}&middot; &copy; {year}
          </p>
          <div className="footer-repo-links">
            <a
              href="https://github.com/Yazechi"
              target="_blank"
              rel="noopener noreferrer"
              className="footer-ext-link"
            >
              <span>GitHub</span>
              <ExternalLinkIcon size={13} />
            </a>
            <a
              href="https://github.com/Yazechi/AstroView-SpaceExplorationApp"
              target="_blank"
              rel="noopener noreferrer"
              className="footer-ext-link"
            >
              <span>Source Repository</span>
              <ExternalLinkIcon size={13} />
            </a>
          </div>
        </div>
      </div>
    </footer>
  );
}

export default Footer;
