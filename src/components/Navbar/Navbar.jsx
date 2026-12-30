import { useEffect, useRef, useState } from 'react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import {
  ChevronDownIcon,
  OrbitIcon,
  SearchIcon,
} from '../Icons/Icons';
import './Navbar.css';

const NAV_GROUPS = [
  {
    id: 'live-data',
    label: 'Live Data',
    items: [
      { to: '/iss-tracker', label: 'ISS Live Tracker', meta: 'Real-time orbit map' },
      { to: '/launches', label: 'Upcoming Launches', meta: 'Global flight manifest' },
      { to: '/earth', label: 'Earth from Space', meta: 'DSCOVR EPIC & EONET' },
      { to: '/asteroids', label: 'Asteroids Radar', meta: 'Close-approach NEOs' },
      { to: '/space-weather', label: 'Space Weather', meta: 'Flares, CME & Kp index' },
    ],
  },
  {
    id: 'explore',
    label: 'Explore',
    items: [
      { to: '/apod-gallery', label: 'APOD Gallery', meta: 'Daily cosmic imagery' },
      { to: '/mars-rover', label: 'Mars Rover', meta: 'Surface & InSight archive' },
      { to: '/exoplanets', label: 'Exoplanets', meta: 'NASA Archive catalog' },
      { to: '/celestial-bodies', label: 'Celestial Bodies', meta: 'Planets & dwarf worlds' },
    ],
  },
  {
    id: 'archive',
    label: 'Archive',
    items: [
      { to: '/missions', label: 'Missions', meta: 'Historic & active flights' },
      { to: '/astronauts', label: 'Astronauts', meta: 'Explorer profiles' },
      { to: '/timeline', label: 'Timeline', meta: 'Spaceflight history' },
      { to: '/credits', label: 'Credits & Sources', meta: 'APIs & attribution' },
    ],
  },
];

function MenuIcon({ open }) {
  return (
    <svg
      width="22"
      height="22"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.9"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {open ? (
        <>
          <line x1="18" y1="6" x2="6" y2="18" />
          <line x1="6" y1="6" x2="18" y2="18" />
        </>
      ) : (
        <>
          <line x1="4" y1="7" x2="20" y2="7" />
          <line x1="4" y1="12" x2="20" y2="12" />
          <line x1="4" y1="17" x2="20" y2="17" />
        </>
      )}
    </svg>
  );
}

function Navbar() {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [openDropdown, setOpenDropdown] = useState(null);
  const [scrolled, setScrolled] = useState(false);
  const navRef = useRef(null);
  const { pathname } = useLocation();

  const [prevPathname, setPrevPathname] = useState(pathname);
  if (prevPathname !== pathname) {
    setPrevPathname(pathname);
    setMobileOpen(false);
    setOpenDropdown(null);
  }

  const closeAll = () => {
    setMobileOpen(false);
    setOpenDropdown(null);
  };

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 12);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    const handlePointerDown = (event) => {
      if (navRef.current && !navRef.current.contains(event.target)) {
        setOpenDropdown(null);
        setMobileOpen(false);
      }
    };

    const handleKeyDown = (event) => {
      if (event.key === 'Escape') {
        setOpenDropdown(null);
        setMobileOpen(false);
      }
    };

    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, []);

  const isGroupActive = (group) =>
    group.items.some((item) => pathname === item.to || pathname.startsWith(`${item.to}/`));

  const toggleDropdown = (id) => {
    setOpenDropdown((prev) => (prev === id ? null : id));
  };

  return (
    <header className={`navbar ${scrolled ? 'navbar-scrolled' : ''}`} ref={navRef}>
      <nav className="navbar-inner" aria-label="Primary navigation">
        <Link to="/" className="navbar-brand" onClick={closeAll}>
          <span className="navbar-brand-mark">
            <OrbitIcon size={22} />
          </span>
          <span className="navbar-brand-text">AstroView</span>
        </Link>

        <div className={`navbar-menu ${mobileOpen ? 'open' : ''}`} id="primary-nav-menu">
          <ul className="navbar-links">
            <li>
              <NavLink
                to="/solar-system"
                className={({ isActive }) =>
                  `navbar-link ${isActive ? 'active' : ''}`
                }
                onClick={closeAll}
              >
                Solar System
              </NavLink>
            </li>

            {NAV_GROUPS.map((group) => {
              const expanded = openDropdown === group.id;
              const active = isGroupActive(group);
              const menuId = `nav-menu-${group.id}`;

              return (
                <li
                  key={group.id}
                  className={`navbar-group ${expanded ? 'expanded' : ''}`}
                >
                  <button
                    type="button"
                    className={`navbar-group-trigger ${active ? 'active' : ''}`}
                    aria-expanded={expanded}
                    aria-controls={menuId}
                    onClick={() => toggleDropdown(group.id)}
                  >
                    <span>{group.label}</span>
                    <ChevronDownIcon size={15} className="navbar-chevron" />
                  </button>

                  <div className="navbar-dropdown" id={menuId} hidden={!expanded}>
                    {group.items.map((item) => (
                      <NavLink
                        key={item.to}
                        to={item.to}
                        className={({ isActive }) =>
                          `navbar-dropdown-item ${isActive ? 'active' : ''}`
                        }
                        onClick={closeAll}
                      >
                        <span className="navbar-dropdown-title">{item.label}</span>
                        <span className="navbar-dropdown-meta">{item.meta}</span>
                      </NavLink>
                    ))}
                  </div>
                </li>
              );
            })}
          </ul>
        </div>

        <div className="navbar-actions">
          <NavLink
            to="/search"
            className={({ isActive }) =>
              `navbar-search-btn ${isActive ? 'active' : ''}`
            }
            aria-label="Search AstroView"
            onClick={closeAll}
          >
            <SearchIcon size={18} />
          </NavLink>

          <button
            type="button"
            className="navbar-toggle"
            aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={mobileOpen}
            aria-controls="primary-nav-menu"
            onClick={() => {
              setMobileOpen((prev) => !prev);
              setOpenDropdown(null);
            }}
          >
            <MenuIcon open={mobileOpen} />
          </button>
        </div>
      </nav>
    </header>
  );
}

export default Navbar;
