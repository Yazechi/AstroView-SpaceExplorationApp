import './Timeline.css';

function Timeline({ events }) {
  return (
    <div className="timeline">
      {events.map((event, index) => (
        <div key={`${event.year}-${index}`} className="timeline-item">
          <div className="timeline-marker" aria-hidden="true" />
          <div className="timeline-content hud-panel">
            <span className="timeline-year telemetry-num">{event.year}</span>
            <h3 className="timeline-title">{event.title}</h3>
            <p className="timeline-description">{event.description}</p>
          </div>
        </div>
      ))}
    </div>
  );
}

export default Timeline;
