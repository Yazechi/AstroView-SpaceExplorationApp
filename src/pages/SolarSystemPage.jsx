import SolarSystem from '../components/SolarSystem/SolarSystem';
import useSEO from '../hooks/useSEO';
import '../components/SolarSystem/SolarSystem.css';

function SolarSystemPage() {
  useSEO({
    title: '3D Interactive Solar System Observatory',
    description:
      'Explore an animated 3D Solar System built with Three.js featuring procedural planetary textures, 26 major moons, 5 dwarf planets, the Asteroid & Kuiper Belts, Halley & Hale-Bopp comets, and Voyager 1 & JWST.',
    canonicalUrl: 'https://astroview-space.vercel.app/solar-system',
    jsonLd: [
      {
        '@context': 'https://schema.org',
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'Home', item: 'https://astroview-space.vercel.app/' },
          { '@type': 'ListItem', position: 2, name: 'Solar System 3D', item: 'https://astroview-space.vercel.app/solar-system' },
        ],
      },
      {
        '@context': 'https://schema.org',
        '@type': 'WebApplication',
        name: 'AstroView 3D Solar System Observatory',
        url: 'https://astroview-space.vercel.app/solar-system',
        applicationCategory: 'EducationalApplication',
        operatingSystem: 'Web',
        description:
          'Real-time Keplerian 3D solar system simulator with procedural textures, Cassini rings, 26 moons, 5 dwarf planets, comets with anti-solar tails, and deep-space probes.',
      },
    ],
  });

  return (
    <div className="page">
      <div className="ss-page-wide">
        <div className="ss-page-header">
          <div>
            <p className="ss-page-eyebrow">ORBITAL SIMULATION // KEPLERIAN 3D</p>
            <h1 className="page-title">3D Solar System</h1>
            <p className="page-subtitle">
              Real-time elliptical orbits with axial tilt, retrograde rotation, procedural planetary surfaces, and live camera tracking.
            </p>
          </div>
          <div className="ss-page-stats">
            <span className="ss-page-pill">8 Planets</span>
            <span className="ss-page-pill">26 Moons</span>
            <span className="ss-page-pill">5 Dwarf Planets</span>
            <span className="ss-page-pill">2,400 Belt Bodies</span>
            <span className="ss-page-pill">2 Comets &amp; 2 Probes</span>
          </div>
        </div>

        <SolarSystem />

        <p className="ss-page-credit">
          Orbital elements and physical constants informed by NASA Planetary Fact Sheets &amp; JPL Horizons. Distances, radii, and speeds use a compressed visual scale for readability.
        </p>
      </div>
    </div>
  );
}

export default SolarSystemPage;
