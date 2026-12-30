import Timeline from '../components/Timeline/Timeline';
import { timelineEvents } from '../data/spaceData';
import useSEO from '../hooks/useSEO';

function TimelinePage() {
  useSEO({
    title: 'Space Exploration Timeline',
    description:
      'Journey through the major milestones of human and robotic space exploration, from Sputnik 1 in 1957 to the James Webb Space Telescope and Artemis I.',
    canonicalUrl: 'https://astroview-space.vercel.app/timeline',
    jsonLd: {
      '@context': 'https://schema.org',
      '@type': 'BreadcrumbList',
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: 'Home', item: 'https://astroview-space.vercel.app/' },
        { '@type': 'ListItem', position: 2, name: 'Timeline', item: 'https://astroview-space.vercel.app/timeline' },
      ],
    },
  });

  return (
    <div className="page">
      <div className="container">
        <p className="hud-label">CHRONOLOGY // 1957–PRESENT</p>
        <h1 className="page-title">Space Exploration Timeline</h1>
        <p className="page-subtitle">
          Key milestones that expanded humanity&apos;s reach from low Earth orbit to interstellar space.
        </p>
        <Timeline events={timelineEvents} />
      </div>
    </div>
  );
}

export default TimelinePage;
