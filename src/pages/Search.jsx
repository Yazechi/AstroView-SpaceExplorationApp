import { useState, useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import { missions, astronauts, celestialBodies } from '../data/spaceData';
import useSEO from '../hooks/useSEO';
import { SearchIcon } from '../components/Icons/Icons';
import '../styles/Search.css';

function Search() {
  useSEO({
    title: 'Search AstroView',
    description: 'Search missions, astronauts, planets, dwarf planets, and moons across AstroView.',
    canonicalUrl: 'https://astroview-space.vercel.app/search',
    robots: 'noindex,follow',
  });

  const [query, setQuery] = useState('');
  const [debouncedQuery, setDebouncedQuery] = useState('');
  const timerRef = useRef(null);

  useEffect(() => {
    if (timerRef.current) clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => {
      setDebouncedQuery(query.trim().toLowerCase());
    }, 180);
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, [query]);

  const matchedMissions = debouncedQuery
    ? missions.filter(
        (m) =>
          m.name.toLowerCase().includes(debouncedQuery) ||
          m.description.toLowerCase().includes(debouncedQuery)
      )
    : [];

  const matchedAstronauts = debouncedQuery
    ? astronauts.filter(
        (a) =>
          a.name.toLowerCase().includes(debouncedQuery) ||
          a.bio.toLowerCase().includes(debouncedQuery) ||
          a.nationality.toLowerCase().includes(debouncedQuery)
      )
    : [];

  const matchedBodies = debouncedQuery
    ? celestialBodies.filter(
        (b) =>
          b.name.toLowerCase().includes(debouncedQuery) ||
          b.type.toLowerCase().includes(debouncedQuery) ||
          b.description.toLowerCase().includes(debouncedQuery)
      )
    : [];

  const totalResults = matchedMissions.length + matchedAstronauts.length + matchedBodies.length;

  return (
    <div className="page">
      <div className="container">
        <p className="hud-label">GLOBAL INDEX // QUICK SEARCH</p>
        <h1 className="page-title">Search AstroView</h1>
        <p className="page-subtitle">
          Search across missions, astronauts, planets, dwarf planets, and moons.
        </p>

        <div className="search-box-wrap hud-panel">
          <label htmlFor="global-search-input" className="search-box-label">
            <SearchIcon size={18} />
            <span className="sr-only">Search query</span>
          </label>
          <input
            id="global-search-input"
            type="search"
            className="search-box-input"
            placeholder="Search Apollo, JWST, Pluto, Ceres, Armstrong..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            autoFocus
          />
        </div>

        {debouncedQuery && (
          <p className="search-summary telemetry-num">
            {totalResults} {totalResults === 1 ? 'result' : 'results'} for &ldquo;{debouncedQuery}&rdquo;
          </p>
        )}

        {matchedMissions.length > 0 && (
          <section className="search-section">
            <h2>Missions ({matchedMissions.length})</h2>
            <div className="grid">
              {matchedMissions.map((m) => (
                <Link to={`/missions/${m.id}`} key={m.id} className="search-card-link">
                  <article className="card hud-panel">
                    <div className="card-content">
                      <h3 className="card-title">{m.name}</h3>
                      <p className="card-text">{m.description}</p>
                    </div>
                  </article>
                </Link>
              ))}
            </div>
          </section>
        )}

        {matchedAstronauts.length > 0 && (
          <section className="search-section">
            <h2>Astronauts ({matchedAstronauts.length})</h2>
            <div className="grid">
              {matchedAstronauts.map((a) => (
                <Link to={`/astronauts/${a.id}`} key={a.id} className="search-card-link">
                  <article className="card hud-panel">
                    <div className="card-content">
                      <h3 className="card-title">{a.name}</h3>
                      <p className="card-text">{a.bio}</p>
                    </div>
                  </article>
                </Link>
              ))}
            </div>
          </section>
        )}

        {matchedBodies.length > 0 && (
          <section className="search-section">
            <h2>Celestial Bodies ({matchedBodies.length})</h2>
            <div className="grid">
              {matchedBodies.map((b) => (
                <Link to={`/celestial-bodies/${b.id}`} key={b.id} className="search-card-link">
                  <article className="card hud-panel">
                    <div className="card-content">
                      <div className="search-card-head">
                        <h3 className="card-title">{b.name}</h3>
                        <span className="search-type-pill">{b.type}</span>
                      </div>
                      <p className="card-text">{b.description}</p>
                    </div>
                  </article>
                </Link>
              ))}
            </div>
          </section>
        )}

        {debouncedQuery && totalResults === 0 && (
          <p className="search-empty">
            No matching entries found. Try searching for &ldquo;Mars&rdquo;, &ldquo;Saturn&rdquo;, &ldquo;Voyager&rdquo;, or &ldquo;Pluto&rdquo;.
          </p>
        )}
      </div>
    </div>
  );
}

export default Search;
