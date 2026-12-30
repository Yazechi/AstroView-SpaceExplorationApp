import { useState, useEffect, useCallback } from 'react';
import {
  getDONKI_CME,
  getDONKI_FLR,
  getDONKI_GST,
  getDONKI_SEP,
  getNOAAKpIndex,
  getNOAASolarWind,
  getNOAAXrayFlux,
} from '../services/nasaApi';
import useSEO from '../hooks/useSEO';
import LoadingSpinner from '../components/LoadingSpinner/LoadingSpinner';
import {
  SunIcon,
  FlameIcon,
  WaveIcon,
  WindIcon,
  GaugeIcon,
  AlertTriangleIcon,
} from '../components/Icons/Icons';
import '../styles/SpaceWeather.css';

function formatDateInput(date) {
  return date.toISOString().split('T')[0];
}

function getKpSeverity(kp) {
  if (kp >= 9) return { label: 'G5 Extreme', cls: 'sw-sev-extreme' };
  if (kp >= 8) return { label: 'G4 Severe', cls: 'sw-sev-extreme' };
  if (kp >= 7) return { label: 'G3 Strong', cls: 'sw-sev-high' };
  if (kp >= 6) return { label: 'G2 Moderate', cls: 'sw-sev-med' };
  if (kp >= 5) return { label: 'G1 Minor Storm', cls: 'sw-sev-med' };
  if (kp >= 4) return { label: 'Active', cls: 'sw-sev-active' };
  return { label: 'Quiet', cls: 'sw-sev-quiet' };
}

function SpaceWeather() {
  useSEO({
    title: 'Live Space Weather & Solar Activity',
    description:
      'Monitor real-time NOAA SWPC planetary Kp index, solar wind speed, IMF Bz, GOES X-ray flux, and NASA DONKI solar flares, CMEs, geomagnetic storms, and SEPs.',
    canonicalUrl: 'https://astroview-space.vercel.app/space-weather',
    jsonLd: {
      '@context': 'https://schema.org',
      '@type': 'BreadcrumbList',
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: 'Home', item: 'https://astroview-space.vercel.app/' },
        { '@type': 'ListItem', position: 2, name: 'Space Weather', item: 'https://astroview-space.vercel.app/space-weather' },
      ],
    },
  });

  const today = new Date();
  const monthAgo = new Date();
  monthAgo.setDate(today.getDate() - 30);

  const [startDate, setStartDate] = useState(formatDateInput(monthAgo));
  const [endDate, setEndDate] = useState(formatDateInput(today));
  const [activeTab, setActiveTab] = useState('flr');

  // Live NOAA SWPC state
  const [kpSeries, setKpSeries] = useState([]);
  const [solarWind, setSolarWind] = useState(null);
  const [xray, setXray] = useState(null);
  const [liveError, setLiveError] = useState(null);

  // NASA DONKI state
  const [flares, setFlares] = useState([]);
  const [cmes, setCmes] = useState([]);
  const [storms, setStorms] = useState([]);
  const [seps, setSeps] = useState([]);
  const [loading, setLoading] = useState(true);

  const loadNOAA = useCallback(async () => {
    try {
      const [kpRes, windRes, xrayRes] = await Promise.allSettled([
        getNOAAKpIndex(),
        getNOAASolarWind(),
        getNOAAXrayFlux(),
      ]);
      if (kpRes.status === 'fulfilled' && Array.isArray(kpRes.value)) {
        setKpSeries(kpRes.value.slice(-16));
      }
      if (windRes.status === 'fulfilled' && windRes.value) {
        setSolarWind(windRes.value);
      }
      if (xrayRes.status === 'fulfilled' && xrayRes.value) {
        setXray(xrayRes.value);
      }
      setLiveError(null);
    } catch (err) {
      setLiveError(err.message);
    }
  }, []);

  const loadDONKI = useCallback(async () => {
    setLoading(true);
    try {
      const [flrData, cmeData, gstData, sepData] = await Promise.all([
        getDONKI_FLR(startDate, endDate),
        getDONKI_CME(startDate, endDate),
        getDONKI_GST(startDate, endDate),
        getDONKI_SEP(startDate, endDate),
      ]);
      setFlares(Array.isArray(flrData) ? flrData : []);
      setCmes(Array.isArray(cmeData) ? cmeData : []);
      setStorms(Array.isArray(gstData) ? gstData : []);
      setSeps(Array.isArray(sepData) ? sepData : []);
    } finally {
      setLoading(false);
    }
  }, [startDate, endDate]);

  useEffect(() => {
    loadNOAA();
    const timer = setInterval(loadNOAA, 180000);
    return () => clearInterval(timer);
  }, [loadNOAA]);

  useEffect(() => {
    loadDONKI();
  }, [loadDONKI]);

  const latestKpEntry = kpSeries.length > 0 ? kpSeries[kpSeries.length - 1] : null;
  const latestKp = latestKpEntry ? Number(latestKpEntry.kp) : null;
  const kpMeta = latestKp != null && Number.isFinite(latestKp) ? getKpSeverity(latestKp) : null;

  return (
    <div className="page">
      <div className="container">
        <div className="sw-header">
          <div>
            <p className="hud-label">NOAA SWPC + NASA DONKI // HELIOPHYSICS</p>
            <h1 className="page-title">Space Weather</h1>
            <p className="page-subtitle">
              Real-time solar wind, geomagnetic Kp index, GOES X-ray flux, and NASA solar event logs.
            </p>
          </div>
          <div className="sw-live-pill">
            <span className="live-dot" />
            <span>NOAA Live Feed</span>
          </div>
        </div>

        {/* Live NOAA SWPC KPI Strip */}
        <section className="sw-live-grid" aria-label="Live space weather telemetry">
          <div className="sw-kpi-card hud-panel">
            <div className="sw-kpi-head">
              <GaugeIcon size={16} />
              <span>Planetary Kp</span>
            </div>
            <div className="sw-kpi-val telemetry-num">
              {latestKp != null ? latestKp.toFixed(2) : '--'}
            </div>
            {kpMeta ? (
              <span className={`sw-sev-badge ${kpMeta.cls}`}>{kpMeta.label}</span>
            ) : (
              <span className="sw-kpi-sub">Awaiting feed</span>
            )}
          </div>

          <div className="sw-kpi-card hud-panel">
            <div className="sw-kpi-head">
              <WindIcon size={16} />
              <span>Solar Wind Speed</span>
            </div>
            <div className="sw-kpi-val telemetry-num">
              {solarWind?.speed != null ? Math.round(solarWind.speed) : '--'}{' '}
              <span className="sw-unit">km/s</span>
            </div>
            <span className="sw-kpi-sub telemetry-num">
              Density: {solarWind?.density != null ? solarWind.density.toFixed(1) : '--'} p/cm&sup3;
            </span>
          </div>

          <div className="sw-kpi-card hud-panel">
            <div className="sw-kpi-head">
              <WaveIcon size={16} />
              <span>IMF Bz</span>
            </div>
            <div
              className={`sw-kpi-val telemetry-num ${
                solarWind?.bz != null && solarWind.bz < -5 ? 'sw-val-alert' : ''
              }`}
            >
              {solarWind?.bz != null ? solarWind.bz.toFixed(1) : '--'}{' '}
              <span className="sw-unit">nT</span>
            </div>
            <span className="sw-kpi-sub">
              {solarWind?.bz != null && solarWind.bz < -5
                ? 'Southward — aurora watch'
                : 'Bt: ' + (solarWind?.bt != null ? `${solarWind.bt.toFixed(1)} nT` : '--')}
            </span>
          </div>

          <div className="sw-kpi-card hud-panel">
            <div className="sw-kpi-head">
              <SunIcon size={16} />
              <span>GOES X-Ray Class</span>
            </div>
            <div className="sw-kpi-val telemetry-num sw-val-solar">
              {xray?.flareClass || '--'}
            </div>
            <span className="sw-kpi-sub telemetry-num">
              {xray?.flux != null ? `${xray.flux.toExponential(1)} W/m²` : '0.1–0.8 nm band'}
            </span>
          </div>
        </section>

        {liveError && (
          <p className="sw-note">NOAA live telemetry note: {liveError}</p>
        )}

        {/* Recent Kp Bar Chart */}
        {kpSeries.length > 0 && (
          <div className="sw-kp-chart hud-panel">
            <div className="sw-kp-chart-head">
              <h3>Recent Planetary Kp Index (3-hour intervals)</h3>
              <span className="sw-kp-legend">Storm threshold: Kp &ge; 5</span>
            </div>
            <div className="sw-kp-bars" role="img" aria-label="Bar chart of recent planetary Kp index values">
              {kpSeries.map((pt, i) => {
                const val = Number(pt.kp) || 0;
                const pct = Math.min(100, Math.max(8, (val / 9) * 100));
                const tone = val >= 6 ? 'extreme' : val >= 5 ? 'storm' : val >= 4 ? 'active' : 'quiet';
                return (
                  <div key={`${pt.timeTag || i}`} className="sw-kp-bar-col" title={`${pt.timeTag || ''}: Kp ${val.toFixed(2)}`}>
                    <div className={`sw-kp-bar sw-kp-${tone}`} style={{ height: `${pct}%` }} />
                    <span className="sw-kp-bar-val telemetry-num">{val.toFixed(0)}</span>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* NASA DONKI Historical & Recent Archive Controls */}
        <div className="sw-controls hud-panel">
          <div className="sw-tabs" role="tablist" aria-label="DONKI event categories">
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'flr'}
              className={`sw-tab ${activeTab === 'flr' ? 'active' : ''}`}
              onClick={() => setActiveTab('flr')}
            >
              <FlameIcon size={15} />
              <span>Flares ({flares.length})</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'cme'}
              className={`sw-tab ${activeTab === 'cme' ? 'active' : ''}`}
              onClick={() => setActiveTab('cme')}
            >
              <SunIcon size={15} />
              <span>CMEs ({cmes.length})</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'gst'}
              className={`sw-tab ${activeTab === 'gst' ? 'active' : ''}`}
              onClick={() => setActiveTab('gst')}
            >
              <WaveIcon size={15} />
              <span>Storms ({storms.length})</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'sep'}
              className={`sw-tab ${activeTab === 'sep' ? 'active' : ''}`}
              onClick={() => setActiveTab('sep')}
            >
              <AlertTriangleIcon size={15} />
              <span>SEPs ({seps.length})</span>
            </button>
          </div>

          <div className="sw-date-range">
            <div className="sw-date-field">
              <label htmlFor="sw-start-date">From</label>
              <input
                id="sw-start-date"
                type="date"
                value={startDate}
                max={endDate}
                onChange={(e) => setStartDate(e.target.value)}
              />
            </div>
            <div className="sw-date-field">
              <label htmlFor="sw-end-date">To</label>
              <input
                id="sw-end-date"
                type="date"
                value={endDate}
                min={startDate}
                max={formatDateInput(today)}
                onChange={(e) => setEndDate(e.target.value)}
              />
            </div>
          </div>
        </div>

        {loading ? (
          <LoadingSpinner message="Fetching NASA DONKI space weather records..." />
        ) : (
          <div className="sw-events-grid">
            {activeTab === 'flr' &&
              (flares.length === 0 ? (
                <p className="sw-empty">No solar flares recorded in this date window.</p>
              ) : (
                flares.slice(0, 24).map((flr) => (
                  <article key={flr.flrID} className="sw-event-card hud-panel">
                    <div className="sw-event-top">
                      <span className={`sw-class-badge ${String(flr.classType).startsWith('X') ? 'sw-sev-extreme' : String(flr.classType).startsWith('M') ? 'sw-sev-med' : 'sw-sev-quiet'}`}>
                        {flr.classType || 'Flare'}
                      </span>
                      <span className="sw-event-date telemetry-num">
                        {flr.beginTime?.replace('T', ' ').slice(0, 16)} UTC
                      </span>
                    </div>
                    <h3>Solar Flare</h3>
                    <p className="sw-event-meta">
                      Peak: {flr.peakTime?.replace('T', ' ').slice(0, 16) || 'N/A'} UTC
                    </p>
                    <p className="sw-event-meta">
                      Source Location: {flr.sourceLocation || 'Unspecified'}
                    </p>
                  </article>
                ))
              ))}

            {activeTab === 'cme' &&
              (cmes.length === 0 ? (
                <p className="sw-empty">No coronal mass ejections recorded in this date window.</p>
              ) : (
                cmes.slice(0, 24).map((cme) => {
                  const analysis = cme.cmeAnalyses?.[0];
                  return (
                    <article key={cme.activityID} className="sw-event-card hud-panel">
                      <div className="sw-event-top">
                        <span className="sw-class-badge sw-sev-active">CME</span>
                        <span className="sw-event-date telemetry-num">
                          {cme.startTime?.replace('T', ' ').slice(0, 16)} UTC
                        </span>
                      </div>
                      <h3>Coronal Mass Ejection</h3>
                      <p className="sw-event-meta telemetry-num">
                        Speed: {analysis?.speed ? `${analysis.speed} km/s` : 'Analyzing'}
                      </p>
                      <p className="sw-event-desc">
                        {cme.note ? `${cme.note.slice(0, 180)}...` : 'Solar plasma ejection monitored by SOHO/STEREO.'}
                      </p>
                    </article>
                  );
                })
              ))}

            {activeTab === 'gst' &&
              (storms.length === 0 ? (
                <p className="sw-empty">No geomagnetic storms recorded in this date window.</p>
              ) : (
                storms.slice(0, 24).map((gst) => {
                  const maxKp = gst.allKpIndex?.reduce((m, item) => Math.max(m, item.kpIndex || 0), 0) || 0;
                  const meta = getKpSeverity(maxKp);
                  return (
                    <article key={gst.gstID} className="sw-event-card hud-panel">
                      <div className="sw-event-top">
                        <span className={`sw-class-badge ${meta.cls}`}>
                          Max Kp {maxKp}
                        </span>
                        <span className="sw-event-date telemetry-num">
                          {gst.startTime?.replace('T', ' ').slice(0, 16)} UTC
                        </span>
                      </div>
                      <h3>Geomagnetic Storm</h3>
                      <p className="sw-event-meta">Severity: {meta.label}</p>
                      <p className="sw-event-meta">
                        Samples recorded: {gst.allKpIndex?.length || 0}
                      </p>
                    </article>
                  );
                })
              ))}

            {activeTab === 'sep' &&
              (seps.length === 0 ? (
                <p className="sw-empty">No solar energetic particle events recorded in this date window.</p>
              ) : (
                seps.slice(0, 24).map((sep) => (
                  <article key={sep.sepID} className="sw-event-card hud-panel">
                    <div className="sw-event-top">
                      <span className="sw-class-badge sw-sev-med">SEP Event</span>
                      <span className="sw-event-date telemetry-num">
                        {sep.eventTime?.replace('T', ' ').slice(0, 16)} UTC
                      </span>
                    </div>
                    <h3>Solar Energetic Particles</h3>
                    <p className="sw-event-meta">
                      Instruments: {sep.instruments?.map((i) => i.displayName).join(', ') || 'GOES / SOHO'}
                    </p>
                  </article>
                ))
              ))}
          </div>
        )}

        <p className="sw-attribution">
          Live telemetry from{' '}
          <a href="https://www.swpc.noaa.gov/" target="_blank" rel="noopener noreferrer">
            NOAA Space Weather Prediction Center (SWPC)
          </a>
          . Historical event catalog from{' '}
          <a href="https://kauai.ccmc.gsfc.nasa.gov/DONKI/" target="_blank" rel="noopener noreferrer">
            NASA DONKI
          </a>
          .
        </p>
      </div>
    </div>
  );
}

export default SpaceWeather;
