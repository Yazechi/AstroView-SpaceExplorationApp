// AstroView Unified Data Service Layer
// All NASA Open API requests route through /api/nasa (cached serverless proxy)
// first, falling back to direct api.nasa.gov only when the proxy is unavailable
// in local Vite dev (404 / non-JSON response). No private API keys are committed.

const NASA_DIRECT_KEY =
  (typeof import.meta !== 'undefined' && import.meta.env?.VITE_NASA_API_KEY) || 'DEMO_KEY';
const NASA_BASE_URL = 'https://api.nasa.gov';
const NASA_IMAGES_URL = 'https://images-api.nasa.gov';
const SCIENCE_NASA_APOD_URL = 'https://science.nasa.gov/wp-json/wp/v2/apod-basic';
const ISS_POSITION_URL = 'https://api.wheretheiss.at/v1/satellites/25544';
const PEOPLE_IN_SPACE_URL =
  'https://corquaid.github.io/international-space-station-APIs/JSON/people-in-space.json';
const EPIC_API_BASE = 'https://epic.gsfc.nasa.gov/api';
const EPIC_ARCHIVE_BASE = 'https://epic.gsfc.nasa.gov/archive';
const EONET_API_URL = 'https://eonet.gsfc.nasa.gov/api/v3/events';

const HTML_ENTITIES = {
  '&amp;': '&',
  '&lt;': '<',
  '&gt;': '>',
  '&quot;': '"',
  '&#039;': "'",
  '&#39;': "'",
  '&#8216;': "'",
  '&#8217;': "'",
  '&#8220;': '"',
  '&#8221;': '"',
  '&#8211;': '–',
  '&#8212;': '—',
  '&#8230;': '...',
  '&#038;': '&',
  '&nbsp;': ' ',
};

function decodeHtml(text) {
  if (typeof text !== 'string') return '';
  return text
    .replace(/<[^>]*>/g, '')
    .replace(/&(?:amp|lt|gt|quot|nbsp|#0?39|#038|#821[1267]|#822[01]|#8230);/g, (m) => HTML_ENTITIES[m] || m)
    .replace(/&#(\d+);/g, (_, code) => {
      const n = Number(code);
      return Number.isFinite(n) ? String.fromCharCode(n) : '';
    })
    .replace(/\s+/g, ' ')
    .trim();
}

async function parseJsonResponse(response) {
  const contentType = response.headers.get('content-type') || '';
  if (!contentType.includes('application/json')) {
    throw new Error(`Unexpected non-JSON response (${response.status})`);
  }
  return response.json();
}

async function fetchJson(url) {
  const response = await fetch(url, { headers: { Accept: 'application/json' } });
  if (!response.ok) {
    let errorDetail = response.statusText || 'Request failed';
    try {
      const contentType = response.headers.get('content-type') || '';
      if (contentType.includes('application/json')) {
        const errJson = await response.json();
        errorDetail = errJson.error?.message || errJson.error || errJson.msg || errJson.message || errorDetail;
      }
    } catch {
      // Preserve HTTP status text
    }
    const err = new Error(`API request failed (${response.status}): ${errorDetail}`);
    err.status = response.status;
    throw err;
  }
  return parseJsonResponse(response);
}

/**
 * Fetches a NASA Open API endpoint via the cached /api/nasa serverless proxy.
 * Falls back to direct api.nasa.gov only when the proxy route itself is missing
 * or serves non-JSON (typical during local `vite dev`).
 */
async function fetchNASAProxy(endpoint, params = {}) {
  const proxyParams = new URLSearchParams({ endpoint });
  const directParams = new URLSearchParams({ api_key: NASA_DIRECT_KEY });

  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== null && value !== '') {
      proxyParams.set(key, String(value));
      directParams.set(key, String(value));
    }
  }

  try {
    const proxyRes = await fetch(`/api/nasa?${proxyParams.toString()}`, {
      headers: { Accept: 'application/json' },
    });
    const contentType = proxyRes.headers.get('content-type') || '';
    const isProxyMissing = proxyRes.status === 404 || !contentType.includes('application/json');

    if (!isProxyMissing) {
      if (!proxyRes.ok) {
        let errorDetail = proxyRes.statusText || 'Request failed';
        try {
          const errJson = await proxyRes.json();
          errorDetail = errJson.error?.message || errJson.error || errJson.msg || errorDetail;
        } catch {
          // Ignore body parse failure
        }
        throw new Error(`NASA API failed (${proxyRes.status}): ${errorDetail}`);
      }
      return proxyRes.json();
    }
  } catch (err) {
    // Only fall back for network/missing-proxy errors; propagate real upstream HTTP errors
    if (err?.message?.startsWith('NASA API failed (')) {
      throw err;
    }
  }

  return fetchJson(`${NASA_BASE_URL}/${endpoint}?${directParams.toString()}`);
}

/**
 * Cleans HTML and normalizes APOD records from science.nasa.gov.
 */
function normalizeAPODItem(item) {
  if (!item) return null;

  const rawTitle =
    typeof item.title === 'object' && item.title !== null ? item.title.rendered : item.title;
  const rawExplanation =
    typeof item.explanation === 'object' && item.explanation !== null
      ? item.explanation.rendered
      : item.explanation;

  let url = item.hdurl || item.url || '';
  if (item.url && item.url.includes('/image-article/') && item.hdurl) {
    url = item.hdurl;
  }
  if (url.includes('nasa-logo@2x.png') && item.hdurl && !item.hdurl.includes('nasa-logo@2x.png')) {
    url = item.hdurl;
  }

  let explanation = decodeHtml(rawExplanation || '').replace(/^Explanation:\s*/i, '').trim();
  let title = decodeHtml(rawTitle || '');
  if (!title || title.toLowerCase() === 'nasa science') {
    title = 'Astronomy Picture of the Day';
  }

  const rawCopyright = item.copyright || item.credit || '';
  const copyright = decodeHtml(typeof rawCopyright === 'string' ? rawCopyright : '');

  return {
    date: item.date || new Date().toISOString().split('T')[0],
    title,
    explanation: explanation || 'No explanation provided for this image.',
    media_type: item.media_type || (/\.(mp4|webm)$/i.test(url) || /youtube\.com|vimeo\.com/i.test(url) ? 'video' : 'image'),
    url,
    hdurl: item.hdurl || url,
    copyright,
    service_version: item.service_version || 'v1',
  };
}

// ============================================================================
// Astronomy Picture of the Day (science.nasa.gov)
// ============================================================================

export async function getAPOD(count = 1) {
  const safeCount = Math.max(1, Number(count) || 1);
  const perPage = Math.min(Math.max(safeCount, 1), 100);
  const data = await fetchJson(`${SCIENCE_NASA_APOD_URL}?page=1&per_page=${perPage}`);
  if (!Array.isArray(data) || data.length === 0) {
    throw new Error('No APOD entries returned from science.nasa.gov');
  }
  if (safeCount > 1) {
    return data.slice(0, safeCount).map(normalizeAPODItem).filter(Boolean);
  }
  return normalizeAPODItem(data[0]);
}

export async function getAPODByDate(date) {
  if (!date) return getAPOD(1);

  const page1 = await fetchJson(`${SCIENCE_NASA_APOD_URL}?page=1`);
  if (!Array.isArray(page1) || page1.length === 0) {
    throw new Error('APOD archive unavailable');
  }

  const directMatch = page1.find((entry) => entry.date === date);
  if (directMatch) return normalizeAPODItem(directMatch);

  const latestDateStr = page1[0]?.date;
  const latest = new Date(`${latestDateStr}T00:00:00Z`);
  const target = new Date(`${date}T00:00:00Z`);
  const diffDays = Math.round((latest - target) / (1000 * 60 * 60 * 24));
  if (diffDays < 0) {
    return normalizeAPODItem(page1[0]);
  }

  const pageSize = page1.length || 25;
  const guessedPage = Math.max(1, Math.floor(diffDays / pageSize) + 1);
  const candidatePages = [guessedPage, guessedPage + 1, Math.max(1, guessedPage - 1)].filter(
    (p, idx, arr) => p > 1 && arr.indexOf(p) === idx
  );

  for (const page of candidatePages) {
    try {
      const pageData = await fetchJson(`${SCIENCE_NASA_APOD_URL}?page=${page}`);
      if (Array.isArray(pageData)) {
        const match = pageData.find((entry) => entry.date === date);
        if (match) return normalizeAPODItem(match);
      }
    } catch {
      // Try next adjacent page
    }
  }

  throw new Error(`No APOD found for date ${date}`);
}

export async function getAPODRange(startDate, endDate) {
  const page1 = await fetchJson(`${SCIENCE_NASA_APOD_URL}?page=1`);
  if (!Array.isArray(page1) || page1.length === 0) {
    return [];
  }

  let allItems = [...page1];
  let page = 1;
  const maxPages = 4;

  while (page < maxPages) {
    const oldest = allItems[allItems.length - 1]?.date;
    if (!oldest || oldest <= startDate) break;
    page += 1;
    try {
      const nextPage = await fetchJson(`${SCIENCE_NASA_APOD_URL}?page=${page}`);
      if (!Array.isArray(nextPage) || nextPage.length === 0) break;
      allItems = allItems.concat(nextPage);
    } catch {
      break;
    }
  }

  return allItems
    .filter((item) => item.date >= startDate && item.date <= endDate)
    .map(normalizeAPODItem)
    .filter(Boolean);
}

// ============================================================================
// NASA Image and Video Library
// ============================================================================

export async function searchNASAImages(query, mediaType = 'image', page = 1) {
  const url = `${NASA_IMAGES_URL}/search?q=${encodeURIComponent(query)}&media_type=${encodeURIComponent(mediaType)}&page=${page}`;
  return fetchJson(url);
}

export async function getNASAAsset(nasaId) {
  if (!nasaId) throw new Error('NASA ID is required');
  return fetchJson(`${NASA_IMAGES_URL}/asset/${encodeURIComponent(nasaId)}`);
}

export async function searchMissions(query = 'space mission', page = 1) {
  return searchNASAImages(query, 'image', page);
}

export async function searchAstronauts(query = 'astronaut', page = 1) {
  return searchNASAImages(query, 'image', page);
}

export async function searchCelestialBodies(query = 'planet', page = 1) {
  return searchNASAImages(query, 'image', page);
}

// ============================================================================
// Near-Earth Objects (NeoWS) — 7-day window guard via /api/nasa proxy
// ============================================================================

export async function getNearEarthObjects(startDate, endDate) {
  let validEndDate = endDate;
  if (startDate && endDate) {
    const s = new Date(startDate);
    const e = new Date(endDate);
    const diffDays = Math.round((e - s) / (1000 * 60 * 60 * 24));
    if (diffDays > 7 || diffDays < 0) {
      const adjusted = new Date(s);
      adjusted.setDate(adjusted.getDate() + 7);
      validEndDate = adjusted.toISOString().split('T')[0];
    }
  }
  return fetchNASAProxy('neo/rest/v1/feed', {
    start_date: startDate,
    end_date: validEndDate,
  });
}

// ============================================================================
// NASA DONKI Space Weather Archive — via /api/nasa proxy
// ============================================================================

async function fetchDONKI(endpoint, startDate, endDate) {
  try {
    const res = await fetchNASAProxy(endpoint, { startDate, endDate });
    return Array.isArray(res) ? res : [];
  } catch (err) {
    console.warn(`${endpoint} fetch error:`, err.message);
    return [];
  }
}

export async function getDONKI_CME(startDate, endDate) {
  return fetchDONKI('DONKI/CME', startDate, endDate);
}

export async function getDONKI_GST(startDate, endDate) {
  return fetchDONKI('DONKI/GST', startDate, endDate);
}

export async function getDONKI_FLR(startDate, endDate) {
  return fetchDONKI('DONKI/FLR', startDate, endDate);
}

export async function getDONKI_SEP(startDate, endDate) {
  return fetchDONKI('DONKI/SEP', startDate, endDate);
}

// ============================================================================
// NASA Exoplanet Archive (TAP API — proxied via /exoplanet-api)
// ============================================================================

export async function getExoplanets(query) {
  const url = `/exoplanet-api/TAP/sync?query=${encodeURIComponent(query)}&format=json`;
  return fetchJson(url);
}

// ============================================================================
// Live ISS Position & People in Space
// ============================================================================

export async function getISSPosition() {
  const data = await fetchJson(ISS_POSITION_URL);
  return {
    latitude: Number(data.latitude),
    longitude: Number(data.longitude),
    altitude: Number(data.altitude),
    velocity: Number(data.velocity),
    visibility: data.visibility || 'daylight',
    footprint: Number(data.footprint) || 0,
    solar_lat: Number(data.solar_lat) || 0,
    solar_lon: Number(data.solar_lon) || 0,
    timestamp: data.timestamp || Math.floor(Date.now() / 1000),
  };
}

export async function getPeopleInSpace() {
  const data = await fetchJson(PEOPLE_IN_SPACE_URL);
  const rawPeople = Array.isArray(data?.people) ? data.people : [];
  const nowMs = Date.now();

  const people = rawPeople.map((person) => {
    const launchedMs = person.launched ? Date.parse(person.launched) : NaN;
    const daysInSpace = Number.isFinite(launchedMs)
      ? Math.max(0, Math.floor((nowMs - launchedMs) / (1000 * 60 * 60 * 24)))
      : null;

    return {
      id: person.id || `${person.name}-${person.spacecraft}`,
      name: person.name || 'Unknown Crew Member',
      agency: person.agency || 'International',
      position: person.position || 'Crew Member',
      spacecraft: person.spacecraft || 'Orbital Station',
      country: person.country || '',
      flagCode: person.flag_code || '',
      launched: person.launched || '',
      daysInSpace,
      iss: Boolean(person.iss),
      url: person.url || '',
      image: person.image || '',
    };
  });

  return {
    number: Number(data?.number) || people.length,
    issExpedition: data?.iss_expedition || null,
    expeditionUrl: data?.expedition_url || '',
    people,
  };
}

// ============================================================================
// Launch Library 2 v2.3.0 — Cached /api/launches proxy with /ll-api fallback
// ============================================================================

function normalizeLaunch(item) {
  const statusObj = item.status || {};
  const imageObj = item.image;
  const imageUrl =
    typeof imageObj === 'string'
      ? imageObj
      : imageObj?.thumbnail_url || imageObj?.image_url || '';
  const imageFullUrl =
    typeof imageObj === 'string'
      ? imageObj
      : imageObj?.image_url || imageObj?.thumbnail_url || '';

  return {
    id: item.id,
    name: item.name || 'Scheduled Launch',
    net: item.net || item.window_start || null,
    windowStart: item.window_start || null,
    windowEnd: item.window_end || null,
    netPrecision: item.net_precision?.name || '',
    status: {
      abbrev: statusObj.abbrev || 'TBD',
      name: statusObj.name || 'To Be Determined',
      description: statusObj.description || '',
    },
    agency: item.launch_service_provider?.name || 'Unknown Provider',
    agencyType: item.launch_service_provider?.type?.name || item.launch_service_provider?.type || '',
    rocket:
      item.rocket?.configuration?.full_name ||
      item.rocket?.configuration?.name ||
      'Launch Vehicle',
    missionName: item.mission?.name || item.name || 'Unnamed Mission',
    missionType: item.mission?.type || 'Launch',
    missionDescription: item.mission?.description || '',
    orbit: item.mission?.orbit?.name || 'Unknown Orbit',
    orbitAbbrev: item.mission?.orbit?.abbrev || '',
    padName: item.pad?.name || 'Launch Pad',
    locationName: item.pad?.location?.name || 'Launch Site',
    countryCode:
      item.pad?.country?.alpha_2_code ||
      item.pad?.location?.country?.alpha_2_code ||
      '',
    imageUrl,
    imageFullUrl,
    imageCredit: typeof imageObj === 'object' && imageObj !== null ? imageObj.credit || '' : '',
    webcastLive: Boolean(item.webcast_live),
    url: item.url || '',
  };
}

export async function getUpcomingLaunches({ limit = 15, search = '' } = {}) {
  const safeLimit = Math.min(Math.max(Number(limit) || 15, 1), 30);
  const trimmedSearch = typeof search === 'string' ? search.trim().slice(0, 80) : '';

  const proxyParams = new URLSearchParams({ limit: String(safeLimit) });
  if (trimmedSearch) proxyParams.set('search', trimmedSearch);

  let data = null;

  try {
    const proxyRes = await fetch(`/api/launches?${proxyParams.toString()}`, {
      headers: { Accept: 'application/json' },
    });
    const contentType = proxyRes.headers.get('content-type') || '';
    if (proxyRes.ok && contentType.includes('application/json')) {
      data = await proxyRes.json();
    } else if (proxyRes.status !== 404 && contentType.includes('application/json')) {
      const errBody = await proxyRes.json().catch(() => ({}));
      throw new Error(errBody.detail || errBody.error || `Launch API error (${proxyRes.status})`);
    }
  } catch (err) {
    if (err?.message?.startsWith('Launch API error (')) {
      throw err;
    }
  }

  if (!data) {
    const llParams = new URLSearchParams({
      limit: String(safeLimit),
      mode: 'normal',
      hide_recent_previous: 'true',
    });
    if (trimmedSearch) llParams.set('search', trimmedSearch);
    data = await fetchJson(`/ll-api/launches/upcoming/?${llParams.toString()}`);
  }

  const results = Array.isArray(data?.results) ? data.results : [];
  return {
    count: Number(data?.count) || results.length,
    results: results.map(normalizeLaunch),
  };
}

// ============================================================================
// NASA EPIC (DSCOVR Earth Polychromatic Imaging Camera)
// ============================================================================

export async function getEPICEarth(mode = 'natural') {
  const safeMode = mode === 'enhanced' ? 'enhanced' : 'natural';
  const data = await fetchJson(`${EPIC_API_BASE}/${safeMode}`);
  if (!Array.isArray(data)) return [];

  return data.map((item) => {
    const datePart = (item.date || '').split(' ')[0] || '';
    const [yyyy = '2024', mm = '01', dd = '01'] = datePart.split('-');
    const imageName = item.image || '';
    const archivePath = `${safeMode}/${yyyy}/${mm}/${dd}`;

    return {
      identifier: item.identifier || imageName,
      caption: item.caption || 'Earth observed by DSCOVR EPIC at Sun-Earth L1',
      image: imageName,
      date: item.date || '',
      version: item.version || '',
      centroid: item.centroid_coordinates || null,
      dscovrPosition: item.dscovr_j2000_position || null,
      sunPosition: item.sun_j2000_position || null,
      lunarPosition: item.lunar_j2000_position || null,
      imageUrl: `${EPIC_ARCHIVE_BASE}/${archivePath}/png/${imageName}.png`,
      thumbUrl: `${EPIC_ARCHIVE_BASE}/${archivePath}/jpg/${imageName}.jpg`,
      archiveProxyUrl: `/epic-archive/${archivePath}/png/${imageName}.png`,
    };
  });
}

// ============================================================================
// NASA EONET v3 — Natural Events Observatory (HTTPS)
// ============================================================================

export async function getEONETEvents({ status = 'open', limit = 40, category = '' } = {}) {
  const params = new URLSearchParams({
    status: status || 'open',
    limit: String(Math.min(Math.max(Number(limit) || 40, 1), 100)),
  });
  if (category) params.set('category', category);

  const data = await fetchJson(`${EONET_API_URL}?${params.toString()}`);
  const events = Array.isArray(data?.events) ? data.events : [];

  return {
    title: data?.title || 'EONET Events',
    events: events.map((ev) => {
      const geometries = Array.isArray(ev.geometry) ? ev.geometry : [];
      const latestGeo = geometries[geometries.length - 1] || null;
      let lat = null;
      let lng = null;

      if (latestGeo?.type === 'Point' && Array.isArray(latestGeo.coordinates)) {
        lng = Number(latestGeo.coordinates[0]);
        lat = Number(latestGeo.coordinates[1]);
      } else if (latestGeo?.type === 'Polygon' && Array.isArray(latestGeo.coordinates?.[0]?.[0])) {
        const ring = latestGeo.coordinates[0];
        let sumLng = 0;
        let sumLat = 0;
        ring.forEach((pt) => {
          sumLng += Number(pt[0]) || 0;
          sumLat += Number(pt[1]) || 0;
        });
        lng = sumLng / ring.length;
        lat = sumLat / ring.length;
      }

      return {
        id: ev.id,
        title: ev.title || 'Natural Event',
        description: ev.description || '',
        closed: ev.closed || null,
        categories: Array.isArray(ev.categories) ? ev.categories : [],
        primaryCategory: ev.categories?.[0] || { id: 'other', title: 'Other' },
        sources: Array.isArray(ev.sources) ? ev.sources : [],
        date: latestGeo?.date || '',
        magnitudeValue: latestGeo?.magnitudeValue ?? null,
        magnitudeUnit: latestGeo?.magnitudeUnit || '',
        lat: Number.isFinite(lat) ? lat : null,
        lng: Number.isFinite(lng) ? lng : null,
        geometryCount: geometries.length,
      };
    }),
  };
}

// ============================================================================
// NOAA SWPC Live Space Weather Telemetry
// ============================================================================

function normalizeKpRows(raw) {
  if (!Array.isArray(raw) || raw.length === 0) return [];

  // Array-of-arrays format: first row is header
  if (Array.isArray(raw[0])) {
    const header = raw[0].map((h) => String(h).toLowerCase());
    const timeIdx = header.indexOf('time_tag');
    const kpIdx = header.indexOf('kp');
    const observedIdx = header.indexOf('observed');
    const scaleIdx = header.indexOf('noaa_scale');
    const aIdx = header.indexOf('a_running');
    const stIdx = header.indexOf('station_count');

    return raw
      .slice(1)
      .map((row) => ({
        timeTag: timeIdx >= 0 ? row[timeIdx] : row[0],
        kp: Number(kpIdx >= 0 ? row[kpIdx] : row[1]),
        observed: observedIdx >= 0 ? row[observedIdx] : 'observed',
        noaaScale: scaleIdx >= 0 ? row[scaleIdx] : null,
        aRunning: aIdx >= 0 ? Number(row[aIdx]) : null,
        stationCount: stIdx >= 0 ? Number(row[stIdx]) : null,
      }))
      .filter((entry) => Number.isFinite(entry.kp));
  }

  // Array-of-objects format
  return raw
    .map((row) => ({
      timeTag: row.time_tag || row.timeTag || '',
      kp: Number(row.Kp ?? row.kp ?? row.kp_index),
      observed: row.observed || 'observed',
      noaaScale: row.noaa_scale || null,
      aRunning: row.a_running != null ? Number(row.a_running) : null,
      stationCount: row.station_count != null ? Number(row.station_count) : null,
    }))
    .filter((entry) => Number.isFinite(entry.kp));
}

async function fetchNOAAJson(relativePath) {
  const cleanPath = relativePath.replace(/^\/+/, '');
  try {
    const proxyRes = await fetch(`/api/noaa?path=${encodeURIComponent(cleanPath)}`, {
      headers: { Accept: 'application/json' },
    });
    const contentType = proxyRes.headers.get('content-type') || '';
    if (proxyRes.ok && contentType.includes('application/json')) {
      return proxyRes.json();
    }
  } catch {
    // Fall back to rewrite / Vite proxy below
  }
  return fetchJson(`/noaa-api/${cleanPath}`);
}

export async function getNOAAKpIndex() {
  const raw = await fetchNOAAJson('json/noaa-planetary-k-index.json');
  return normalizeKpRows(raw);
}

export async function getNOAAKpForecast() {
  const raw = await fetchNOAAJson('json/noaa-planetary-k-index-forecast.json');
  return normalizeKpRows(raw);
}

function latestValidRow(rows, valueIndices) {
  if (!Array.isArray(rows) || rows.length < 2) return null;
  for (let i = rows.length - 1; i >= 1; i -= 1) {
    const row = rows[i];
    if (!Array.isArray(row)) continue;
    const hasValid = valueIndices.some((idx) => row[idx] !== null && row[idx] !== '' && Number.isFinite(Number(row[idx])));
    if (hasValid) return row;
  }
  return null;
}

export async function getNOAASolarWind() {
  const fetchPair = async (windowName) =>
    Promise.all([
      fetchNOAAJson(`products/solar-wind/plasma-${windowName}.json`),
      fetchNOAAJson(`products/solar-wind/mag-${windowName}.json`),
    ]);

  let plasmaRaw;
  let magRaw;
  try {
    [plasmaRaw, magRaw] = await fetchPair('5-minute');
  } catch {
    [plasmaRaw, magRaw] = await fetchPair('1-day');
  }

  const pHeader = Array.isArray(plasmaRaw?.[0]) ? plasmaRaw[0].map((h) => String(h).toLowerCase()) : [];
  const pTimeIdx = pHeader.indexOf('time_tag') >= 0 ? pHeader.indexOf('time_tag') : 0;
  const pDensityIdx = pHeader.indexOf('density') >= 0 ? pHeader.indexOf('density') : 1;
  const pSpeedIdx = pHeader.indexOf('speed') >= 0 ? pHeader.indexOf('speed') : 2;
  const pTempIdx = pHeader.indexOf('temperature') >= 0 ? pHeader.indexOf('temperature') : 3;

  const mHeader = Array.isArray(magRaw?.[0]) ? magRaw[0].map((h) => String(h).toLowerCase()) : [];
  const mTimeIdx = mHeader.indexOf('time_tag') >= 0 ? mHeader.indexOf('time_tag') : 0;
  const mBzIdx = mHeader.indexOf('bz_gsm') >= 0 ? mHeader.indexOf('bz_gsm') : 3;
  const mBtIdx = mHeader.indexOf('bt') >= 0 ? mHeader.indexOf('bt') : 6;

  const latestPlasma = latestValidRow(plasmaRaw, [pSpeedIdx, pDensityIdx]);
  const latestMag = latestValidRow(magRaw, [mBzIdx, mBtIdx]);

  const toNumOrNull = (val) => (val !== null && val !== '' && Number.isFinite(Number(val)) ? Number(val) : null);

  return {
    speed: latestPlasma ? toNumOrNull(latestPlasma[pSpeedIdx]) : null,
    density: latestPlasma ? toNumOrNull(latestPlasma[pDensityIdx]) : null,
    temperature: latestPlasma ? toNumOrNull(latestPlasma[pTempIdx]) : null,
    bz: latestMag ? toNumOrNull(latestMag[mBzIdx]) : null,
    bt: latestMag ? toNumOrNull(latestMag[mBtIdx]) : null,
    timeTag: latestPlasma?.[pTimeIdx] || latestMag?.[mTimeIdx] || '',
  };
}

export function classifyXrayFlux(flux) {
  if (!Number.isFinite(flux) || flux <= 0) {
    return { classLetter: 'A', flareClass: '—', severity: 'quiet' };
  }
  if (flux >= 1e-4) {
    return { classLetter: 'X', flareClass: `X${(flux / 1e-4).toFixed(1)}`, severity: 'extreme' };
  }
  if (flux >= 1e-5) {
    return { classLetter: 'M', flareClass: `M${(flux / 1e-5).toFixed(1)}`, severity: 'moderate' };
  }
  if (flux >= 1e-6) {
    return { classLetter: 'C', flareClass: `C${(flux / 1e-6).toFixed(1)}`, severity: 'minor' };
  }
  if (flux >= 1e-7) {
    return { classLetter: 'B', flareClass: `B${(flux / 1e-7).toFixed(1)}`, severity: 'quiet' };
  }
  return { classLetter: 'A', flareClass: `A${(flux / 1e-8).toFixed(1)}`, severity: 'quiet' };
}

export async function getNOAAXrayFlux() {
  const raw = await fetchNOAAJson('json/goes/primary/xrays-6-hour.json');
  if (!Array.isArray(raw) || raw.length === 0) {
    return { flux: null, flareClass: '—', classLetter: 'A', severity: 'quiet', timeTag: '', energy: '0.1-0.8nm', series: [] };
  }

  // Standard GOES long-wave band used for solar flare classification (A/B/C/M/X)
  const longBand = raw.filter((item) => item.energy === '0.1-0.8nm' && Number.isFinite(Number(item.flux)));
  const pool = longBand.length > 0 ? longBand : raw.filter((item) => Number.isFinite(Number(item.flux)));
  const latest = pool[pool.length - 1] || null;
  const flux = latest ? Number(latest.flux) : null;
  const cls = classifyXrayFlux(flux);

  return {
    flux,
    flareClass: cls.flareClass,
    classLetter: cls.classLetter,
    severity: cls.severity,
    timeTag: latest?.time_tag || '',
    energy: latest?.energy || '0.1-0.8nm',
    satellite: latest?.satellite || null,
    series: pool.slice(-36).map((pt) => ({
      timeTag: pt.time_tag,
      flux: Number(pt.flux),
    })),
  };
}

export async function getNOAAAuroraLatest() {
  return fetchNOAAJson('json/ovation_aurora_latest.json');
}
