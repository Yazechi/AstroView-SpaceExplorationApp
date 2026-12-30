import { useState, useEffect, useCallback } from 'react';
import { getAPODRange } from '../services/nasaApi';
import useSEO from '../hooks/useSEO';
import LoadingSpinner from '../components/LoadingSpinner/LoadingSpinner';
import ErrorMessage from '../components/ErrorMessage/ErrorMessage';
import {
  CameraIcon,
  DownloadIcon,
  MonitorIcon,
  SmartphoneIcon,
} from '../components/Icons/Icons';
import '../styles/APODGallery.css';

function formatDateInput(date) {
  return date.toISOString().split('T')[0];
}

function wrapCanvasText(ctx, text, x, y, maxWidth, lineHeight, maxLines = 3) {
  const words = text.split(' ');
  let line = '';
  let linesDrawn = 0;

  for (let i = 0; i < words.length; i++) {
    const testLine = line ? `${line} ${words[i]}` : words[i];
    if (ctx.measureText(testLine).width > maxWidth && line) {
      ctx.fillText(line, x, y + linesDrawn * lineHeight);
      linesDrawn += 1;
      line = words[i];
      if (linesDrawn >= maxLines - 1) break;
    } else {
      line = testLine;
    }
  }
  if (line && linesDrawn < maxLines) {
    ctx.fillText(line, x, y + linesDrawn * lineHeight);
  }
}

function APODGallery() {
  useSEO({
    title: 'NASA Astronomy Picture of the Day Gallery',
    description:
      'Browse NASA Astronomy Picture of the Day archives with date filtering, credits, detailed explanations, and personal wallpaper export.',
    canonicalUrl: 'https://astroview-space.vercel.app/apod-gallery',
    jsonLd: {
      '@context': 'https://schema.org',
      '@type': 'BreadcrumbList',
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: 'Home', item: 'https://astroview-space.vercel.app/' },
        { '@type': 'ListItem', position: 2, name: 'APOD Gallery', item: 'https://astroview-space.vercel.app/apod-gallery' },
      ],
    },
  });

  const today = new Date();
  const twelveDaysAgo = new Date();
  twelveDaysAgo.setDate(today.getDate() - 12);

  const [startDate, setStartDate] = useState(formatDateInput(twelveDaysAgo));
  const [endDate, setEndDate] = useState(formatDateInput(today));
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [selectedItem, setSelectedItem] = useState(null);
  const [exportStatus, setExportStatus] = useState(null);

  const fetchRange = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await getAPODRange(startDate, endDate);
      const sorted = Array.isArray(data)
        ? [...data].sort((a, b) => (b.date > a.date ? 1 : -1))
        : [];
      setItems(sorted);
    } catch (err) {
      setError(err.message || 'Unable to load APOD gallery.');
    } finally {
      setLoading(false);
    }
  }, [startDate, endDate]);

  useEffect(() => {
    fetchRange();
  }, [fetchRange]);

  useEffect(() => {
    if (!selectedItem) return;
    const onKey = (e) => {
      if (e.key === 'Escape') {
        setSelectedItem(null);
        setExportStatus(null);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [selectedItem]);

  const exportWallpaper = async (width, height, label) => {
    if (!selectedItem || selectedItem.media_type !== 'image') return;
    setExportStatus({ type: 'info', text: `Preparing ${label} wallpaper...` });
    try {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      await new Promise((resolve, reject) => {
        img.onload = resolve;
        img.onerror = () => reject(new Error('Image host blocked CORS export. Open the full image directly to save.'));
        img.src = selectedItem.hdurl || selectedItem.url;
      });

      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');

      // Cover crop
      const imgRatio = img.width / img.height;
      const targetRatio = width / height;
      let sx = 0;
      let sy = 0;
      let sw = img.width;
      let sh = img.height;
      if (imgRatio > targetRatio) {
        sw = img.height * targetRatio;
        sx = (img.width - sw) / 2;
      } else {
        sh = img.width / targetRatio;
        sy = (img.height - sh) / 2;
      }

      ctx.drawImage(img, sx, sy, sw, sh, 0, 0, width, height);

      // Subtle bottom gradient scrim
      const grad = ctx.createLinearGradient(0, height * 0.72, 0, height);
      grad.addColorStop(0, 'rgba(3, 5, 10, 0)');
      grad.addColorStop(1, 'rgba(3, 5, 10, 0.85)');
      ctx.fillStyle = grad;
      ctx.fillRect(0, height * 0.72, width, height * 0.28);

      const pad = Math.round(width * 0.05);
      const titleSize = width < height ? 44 : 38;
      ctx.fillStyle = '#f3f7fc';
      ctx.font = `700 ${titleSize}px sans-serif`;
      wrapCanvasText(ctx, selectedItem.title, pad, height - Math.round(height * 0.14), width - pad * 2, titleSize * 1.2, 2);

      const credit = selectedItem.copyright ? `Credit: ${selectedItem.copyright}` : 'Credit: NASA APOD';
      ctx.fillStyle = '#9ec5e6';
      ctx.font = `400 ${Math.round(titleSize * 0.5)}px sans-serif`;
      ctx.fillText(`${selectedItem.date} · ${credit} · AstroView`, pad, height - Math.round(height * 0.04));

      const dataUrl = canvas.toDataURL('image/jpeg', 0.92);
      const a = document.createElement('a');
      a.href = dataUrl;
      a.download = `astroview-apod-${selectedItem.date}-${width}x${height}.jpg`;
      a.click();
      setExportStatus({ type: 'success', text: `${label} wallpaper saved.` });
    } catch (err) {
      setExportStatus({ type: 'error', text: err.message });
    }
  };

  return (
    <div className="page">
      <div className="container">
        <div className="apod-gal-header">
          <div>
            <p className="hud-label">NASA SCIENCE // DAILY ARCHIVE</p>
            <h1 className="page-title">APOD Gallery</h1>
            <p className="page-subtitle">
              Astronomy Picture of the Day archive with photographer attribution and personal wallpaper export.
            </p>
          </div>
          <div className="apod-gal-filters">
            <div className="apod-date-field">
              <label htmlFor="apod-start-date">From</label>
              <input
                id="apod-start-date"
                type="date"
                value={startDate}
                max={endDate}
                onChange={(e) => setStartDate(e.target.value)}
              />
            </div>
            <div className="apod-date-field">
              <label htmlFor="apod-end-date">To</label>
              <input
                id="apod-end-date"
                type="date"
                value={endDate}
                min={startDate}
                max={formatDateInput(today)}
                onChange={(e) => setEndDate(e.target.value)}
              />
            </div>
          </div>
        </div>

        {loading && <LoadingSpinner message="Loading NASA APOD archive..." />}
        {error && <ErrorMessage message={error} onRetry={fetchRange} />}

        {!loading && !error && (
          <div className="apod-gal-grid">
            {items.map((item) => (
              <article
                key={item.date}
                className="apod-gal-card hud-panel"
                role="button"
                tabIndex={0}
                onClick={() => {
                  setSelectedItem(item);
                  setExportStatus(null);
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    setSelectedItem(item);
                    setExportStatus(null);
                  }
                }}
              >
                <div className="apod-gal-thumb">
                  {item.media_type === 'image' ? (
                    <img src={item.url} alt={item.title} loading="lazy" />
                  ) : (
                    <div className="apod-video-placeholder">
                      <CameraIcon size={28} />
                      <span>Video Entry</span>
                    </div>
                  )}
                  <span className="apod-gal-date telemetry-num">{item.date}</span>
                </div>
                <div className="apod-gal-body">
                  <h3>{item.title}</h3>
                  <p className="apod-gal-credit">
                    {item.copyright ? `© ${item.copyright}` : 'NASA / Public Domain'}
                  </p>
                </div>
              </article>
            ))}
          </div>
        )}

        {selectedItem && (
          <div
            className="apod-modal-backdrop"
            role="dialog"
            aria-modal="true"
            aria-label={selectedItem.title}
            onClick={() => {
              setSelectedItem(null);
              setExportStatus(null);
            }}
          >
            <div className="apod-modal-box hud-panel" onClick={(e) => e.stopPropagation()}>
              <div className="apod-modal-top">
                <div>
                  <span className="hud-label">{selectedItem.date} // NASA APOD</span>
                  <h2>{selectedItem.title}</h2>
                </div>
                <button
                  type="button"
                  className="apod-modal-close"
                  aria-label="Close APOD preview"
                  onClick={() => {
                    setSelectedItem(null);
                    setExportStatus(null);
                  }}
                >
                  &times;
                </button>
              </div>

              <div className="apod-modal-media">
                {selectedItem.media_type === 'image' ? (
                  <img src={selectedItem.hdurl || selectedItem.url} alt={selectedItem.title} />
                ) : (
                  <iframe src={selectedItem.url} title={selectedItem.title} allowFullScreen />
                )}
              </div>

              <div className="apod-modal-content">
                <p className="apod-modal-credit">
                  Image Credit:{' '}
                  <strong>
                    {selectedItem.copyright || 'NASA / Public Domain'}
                  </strong>
                </p>
                <p className="apod-modal-explanation">{selectedItem.explanation}</p>

                {selectedItem.media_type === 'image' && (
                  <div className="apod-export-panel">
                    <div className="apod-export-buttons">
                      <button
                        type="button"
                        className="btn btn-secondary"
                        onClick={() => exportWallpaper(1920, 1080, 'Desktop 16:9')}
                      >
                        <MonitorIcon size={16} />
                        Desktop (1920&times;1080)
                      </button>
                      <button
                        type="button"
                        className="btn btn-secondary"
                        onClick={() => exportWallpaper(1080, 1920, 'Mobile 9:16')}
                      >
                        <SmartphoneIcon size={16} />
                        Mobile (1080&times;1920)
                      </button>
                      <a
                        href={selectedItem.hdurl || selectedItem.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="btn btn-primary"
                      >
                        <DownloadIcon size={16} />
                        Open Full Resolution
                      </a>
                    </div>
                    {exportStatus && (
                      <p className={`apod-export-status apod-status-${exportStatus.type}`}>
                        {exportStatus.text}
                      </p>
                    )}
                    <p className="apod-copyright-note">
                      Note: Some APOD entries are copyrighted by independent astrophotographers. Exports are for personal viewing only; obtain permission from the credit holder before republishing.
                    </p>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

export default APODGallery;
