import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { astronauts } from '../data/spaceData';
import { getPeopleInSpace } from '../services/nasaApi';
import useSEO from '../hooks/useSEO';
import { UsersIcon } from '../components/Icons/Icons';
import '../styles/Astronauts.css';

function Astronauts() {
  useSEO({
    title: 'Astronaut Profiles & Humans in Space',
    description:
      'Discover pioneering astronauts and cosmonauts alongside a live roster of crew members currently aboard the ISS and Tiangong space stations.',
    canonicalUrl: 'https://astroview-space.vercel.app/astronauts',
    jsonLd: {
      '@context': 'https://schema.org',
      '@type': 'BreadcrumbList',
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: 'Home', item: 'https://astroview-space.vercel.app/' },
        { '@type': 'ListItem', position: 2, name: 'Astronauts', item: 'https://astroview-space.vercel.app/astronauts' },
      ],
    },
  });

  const [inSpace, setInSpace] = useState(null);

  useEffect(() => {
    let cancelled = false;
    getPeopleInSpace()
      .then((data) => {
        if (!cancelled) setInSpace(data);
      })
      .catch(() => {
        if (!cancelled) setInSpace(null);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <div className="page">
      <div className="container">
        <p className="hud-label">CREW ARCHIVE // HUMAN SPACEFLIGHT</p>
        <h1 className="page-title">Astronauts</h1>
        <p className="page-subtitle">
          Profiles of trailblazing explorers and the astronauts living in orbit right now.
        </p>

        {inSpace?.people && inSpace.people.length > 0 && (
          <section className="astro-live-strip hud-panel" aria-label="Currently in space">
            <div className="astro-live-head">
              <div className="astro-live-title">
                <span className="live-dot" />
                <UsersIcon size={18} />
                <h2>Currently in Space Right Now</h2>
              </div>
              <span className="astro-live-count telemetry-num">{inSpace.number} aboard</span>
            </div>
            <div className="astro-live-grid">
              {inSpace.people.map((person) => (
                <div key={`${person.name}-${person.spacecraft}`} className="astro-live-card">
                  <div className="astro-live-top">
                    <span className={`badge ${person.iss ? 'badge-active' : 'badge-completed'}`}>
                      {person.spacecraft || 'Orbit'}
                    </span>
                    {person.agency && <span className="astro-live-agency">{person.agency}</span>}
                  </div>
                  <h3>{person.name}</h3>
                  <p className="astro-live-role">{person.position || 'Crew Member'}</p>
                  {person.days_in_space != null && (
                    <span className="astro-live-days telemetry-num">
                      {person.days_in_space} days in orbit
                    </span>
                  )}
                </div>
              ))}
            </div>
            <p className="astro-live-credit">
              Live orbital crew feed via{' '}
              <a
                href="https://github.com/corquaid/international-space-station-APIs"
                target="_blank"
                rel="noopener noreferrer"
              >
                corquaid/international-space-station-APIs
              </a>
              .
            </p>
          </section>
        )}

        <h2 className="astro-section-heading">Historic Pioneers</h2>
        <div className="grid">
          {astronauts.map((astro) => (
            <Link to={`/astronauts/${astro.id}`} key={astro.id} className="astro-card-link">
              <article className="card astro-card hud-panel">
                <div className="card-content">
                  <div className="astro-card-head">
                    <h3 className="card-title">{astro.name}</h3>
                    <span className="astro-nationality">{astro.nationality}</span>
                  </div>
                  <p className="card-text">{astro.bio}</p>
                  <div className="astro-mission-tags">
                    {astro.missions.map((m) => (
                      <span key={m} className="astro-mission-pill">{m}</span>
                    ))}
                  </div>
                </div>
              </article>
            </Link>
          ))}
        </div>
      </div>
    </div>
  );
}

export default Astronauts;
