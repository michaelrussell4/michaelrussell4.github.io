export const COLLECTIONS = [
  { id: 'education-music', label: 'Education & Music', short: 'Education & Music', color: '#0284c7' },
  { id: 'scripture-history', label: 'Scripture & History', short: 'Scripture & History', color: '#b45309' },
  { id: 'language-writing', label: 'Language & Writing', short: 'Language & Writing', color: '#7c3aed' },
  { id: 'games-ambient', label: 'Games & Ambient', short: 'Games & Ambient', color: '#059669' },
  { id: 'utilities', label: 'Everyday Utilities', short: 'Utilities', color: '#be123c' },
];

export const COLLECTION_BY_ID = new Map(COLLECTIONS.map((c) => [c.id, c]));

export const PROJECT_COLLECTION_MAP = {
  'bach-docs': 'education-music',
  'resonance-ear': 'education-music',
  kinderchess: 'education-music',
  'homeschool-tool': 'education-music',
  rounded: 'education-music',
  'vocab-to-anki': 'education-music',
  'nlp-easy-reader': 'education-music',
  'bom-essays': 'scripture-history',
  'bom-stylometry': 'scripture-history',
  'bom-lifespan': 'scripture-history',
  'gazelem-press': 'scripture-history',
  'mr-gospel-study': 'scripture-history',
  'light-reader': 'scripture-history',
  'figures-of-speech': 'scripture-history',
  'cadence-pad': 'language-writing',
  'chime-rhymes': 'language-writing',
  'learn-eme': 'language-writing',
  'runic-reflections': 'language-writing',
  'Aegis-Vault': 'games-ambient',
  'chess-lens': 'games-ambient',
  snake: 'games-ambient',
  driftscape: 'games-ambient',
  'ascii-drift': 'games-ambient',
  'culinary-tool': 'utilities',
  'mortgage-investment-analysis-tool': 'utilities',
  'diff-checker': 'utilities',
};

export const LANGUAGE_COLORS = {
  Python: '#3572A5',
  TypeScript: '#3178C6',
  JavaScript: '#F1E05A',
  Astro: '#FF5A03',
  HTML: '#E34C26',
  CSS: '#563D7C',
  'Rich Text Format': '#8B5CF6',
  Shell: '#89E051',
};

export const TOPIC_DISPLAY_MAP = {
  ai: 'AI',
  api: 'API',
  bom: 'BoM',
  diy: 'DIY',
  epub: 'EPUB',
  lds: 'LDS',
  ml: 'ML',
  nlp: 'NLP',
  pdf: 'PDF',
};

const SVG_NS = 'http://www.w3.org/2000/svg';

const ICON_SHAPES = {
  globe: [
    ['circle', { cx: '12', cy: '12', r: '10' }],
    ['path', { d: 'M2 12h20M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10Z' }],
  ],
  external: [
    ['path', { d: 'M7 17 17 7M7 7h10v10' }],
  ],
  search: [
    ['circle', { cx: '11', cy: '11', r: '8' }],
    ['path', { d: 'm21 21-4.3-4.3' }],
  ],
  sliders: [
    ['line', { x1: '4', x2: '4', y1: '21', y2: '14' }],
    ['line', { x1: '4', x2: '4', y1: '10', y2: '3' }],
    ['line', { x1: '12', x2: '12', y1: '21', y2: '12' }],
    ['line', { x1: '12', x2: '12', y1: '8', y2: '3' }],
    ['line', { x1: '20', x2: '20', y1: '21', y2: '16' }],
    ['line', { x1: '20', x2: '20', y1: '12', y2: '3' }],
    ['line', { x1: '2', x2: '6', y1: '14', y2: '14' }],
    ['line', { x1: '10', x2: '14', y1: '8', y2: '8' }],
    ['line', { x1: '18', x2: '22', y1: '16', y2: '16' }],
  ],
  arrowLeft: [
    ['path', { d: 'm12 19-7-7 7-7M19 12H5' }],
  ],
  arrowRight: [
    ['path', { d: 'M5 12h14m-7-7 7 7-7 7' }],
  ],
};

export function createSvgIcon(name, size = 16) {
  const svg = document.createElementNS(SVG_NS, 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('width', String(size));
  svg.setAttribute('height', String(size));
  svg.setAttribute('aria-hidden', 'true');

  if (name === 'github') {
    svg.setAttribute('fill', 'currentColor');
    const path = document.createElementNS(SVG_NS, 'path');
    path.setAttribute(
      'd',
      'M12 2C6.477 2 2 6.484 2 12.017c0 4.425 2.865 8.18 6.839 9.504.5.092.682-.217.682-.483 0-.237-.008-.868-.013-1.703-2.782.605-3.369-1.343-3.369-1.343-.454-1.158-1.11-1.466-1.11-1.466-.908-.62.069-.608.069-.608 1.003.07 1.53 1.032 1.53 1.032.892 1.53 2.341 1.088 2.91.832.092-.647.35-1.088.636-1.338-2.22-.253-4.555-1.113-4.555-4.951 0-1.093.39-1.988 1.029-2.688-.103-.253-.446-1.272.098-2.65 0 0 .84-.27 2.75 1.026A9.564 9.564 0 0 1 12 6.844a9.59 9.59 0 0 1 2.504.337c1.909-1.296 2.747-1.027 2.747-1.027.546 1.379.202 2.398.1 2.651.64.7 1.028 1.595 1.028 2.688 0 3.848-2.339 4.695-4.566 4.943.359.309.678.92.678 1.855 0 1.338-.012 2.419-.012 2.747 0 .268.18.58.688.482A10.02 10.02 0 0 0 22 12.017C22 6.484 17.522 2 12 2Z'
    );
    svg.appendChild(path);
    return svg;
  }

  svg.setAttribute('fill', 'none');
  svg.setAttribute('stroke', 'currentColor');
  svg.setAttribute('stroke-width', '1.9');
  svg.setAttribute('stroke-linecap', 'round');
  svg.setAttribute('stroke-linejoin', 'round');

  const shapes = ICON_SHAPES[name] || ICON_SHAPES.globe;
  for (const [tag, attrs] of shapes) {
    const node = document.createElementNS(SVG_NS, tag);
    for (const [key, val] of Object.entries(attrs)) {
      node.setAttribute(key, val);
    }
    svg.appendChild(node);
  }
  return svg;
}

export function formatTopicLabel(topic) {
  const clean = String(topic || '').trim().toLowerCase();
  if (!clean) return '';
  return clean
    .split(/[-_\s]+/)
    .map((part) => TOPIC_DISPLAY_MAP[part] || (part.charAt(0).toUpperCase() + part.slice(1)))
    .join(' ');
}

export function formatDate(isoString, short = false) {
  if (!isoString) return '';
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return '';
  return new Intl.DateTimeFormat('en-US', short
    ? { month: 'short', day: 'numeric' }
    : { month: 'short', day: 'numeric', year: 'numeric' }
  ).format(date);
}

export function resolveLanguageColor(language) {
  if (!language) return 'var(--text-muted)';
  if (LANGUAGE_COLORS[language]) return LANGUAGE_COLORS[language];
  const base = String(language).split('(')[0].trim();
  return LANGUAGE_COLORS[base] || 'var(--text-muted)';
}

export function inferCollection(site) {
  if (site.collection && COLLECTION_BY_ID.has(site.collection)) {
    return site.collection;
  }
  if (PROJECT_COLLECTION_MAP[site.name]) {
    return PROJECT_COLLECTION_MAP[site.name];
  }
  const topics = new Set((site.topics || []).map((t) => String(t).trim().toLowerCase()));
  if (topics.has('religion') || topics.has('history')) return 'scripture-history';
  if (topics.has('music') || topics.has('education')) return 'education-music';
  if (topics.has('nlp') || topics.has('language') || topics.has('publishing')) return 'language-writing';
  if (topics.has('games') || topics.has('ambient')) return 'games-ambient';
  return 'utilities';
}

export function getCollection(id) {
  return COLLECTION_BY_ID.get(id) || COLLECTIONS[COLLECTIONS.length - 1];
}

export function isFeaturedSite(site) {
  return site.featured === true;
}

export function getFeaturedSites(sites, fallbackLimit = 6) {
  const flagged = sites
    .filter((s) => s.featured === true)
    .sort((a, b) => {
      const rA = Number.isFinite(a.featuredRank) ? a.featuredRank : 9999;
      const rB = Number.isFinite(b.featuredRank) ? b.featuredRank : 9999;
      if (rA !== rB) return rA - rB;
      return new Date(b.pushed_at || 0).getTime() - new Date(a.pushed_at || 0).getTime();
    });

  if (flagged.length > 0) {
    return flagged;
  }

  return [...sites]
    .sort((a, b) => new Date(b.pushed_at || 0).getTime() - new Date(a.pushed_at || 0).getTime())
    .slice(0, fallbackLimit);
}

export function getCurrentTheme() {
  return document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light';
}

export function resolvePreviewSrc(siteName, dualPreviews, theme = getCurrentTheme()) {
  const encoded = encodeURIComponent(siteName);
  if (dualPreviews && dualPreviews.has(siteName)) {
    return `assets/previews/${encoded}-${theme}.webp`;
  }
  return `assets/previews/${encoded}.webp`;
}

export function syncCardPreviewsForTheme(dualPreviews, theme = getCurrentTheme()) {
  if (!dualPreviews) return;
  const imgs = document.querySelectorAll('img[data-site-name]');
  for (const img of imgs) {
    const siteName = img.dataset.siteName;
    if (!siteName || !dualPreviews.has(siteName)) continue;
    img.src = resolvePreviewSrc(siteName, dualPreviews, theme);
  }
}

export function initThemeToggle(btn, getDualPreviews = () => null) {
  if (!btn) return;

  const syncState = (theme) => {
    const isDark = theme === 'dark';
    document.documentElement.dataset.theme = theme;
    btn.setAttribute('aria-pressed', String(isDark));
    btn.setAttribute('aria-label', isDark ? 'Switch to light mode' : 'Switch to dark mode');
    syncCardPreviewsForTheme(getDualPreviews(), theme);
  };

  syncState(document.documentElement.dataset.theme || 'light');

  btn.addEventListener('click', () => {
    const next = getCurrentTheme() === 'dark' ? 'light' : 'dark';
    syncState(next);
    try {
      localStorage.setItem('theme', next);
    } catch {
      // Ignore storage errors in restricted browsing contexts.
    }
  });
}

export async function loadCatalogData() {
  const [response, manifestRes, featuredRes] = await Promise.all([
    fetch('data/sites.json', { cache: 'no-cache' }),
    fetch('assets/previews/manifest.json', { cache: 'no-cache' }).catch(() => null),
    fetch('data/featured.json', { cache: 'no-cache' }).catch(() => null),
  ]);
  if (!response.ok) {
    throw new Error(`HTTP ${response.status}`);
  }
  let dualPreviews = new Set();
  if (manifestRes && manifestRes.ok) {
    try {
      const manifest = await manifestRes.json();
      dualPreviews = new Set(Array.isArray(manifest?.dual) ? manifest.dual : []);
    } catch {
      dualPreviews = new Set();
    }
  }
  let featuredFromFile = [];
  if (featuredRes && featuredRes.ok) {
    try {
      const parsed = await featuredRes.json();
      if (Array.isArray(parsed)) {
        featuredFromFile = parsed
          .filter((item) => typeof item === 'string' && item.trim())
          .map((item) => item.trim());
      }
    } catch {
      featuredFromFile = [];
    }
  }
  const payload = await response.json();
  const rawSites = Array.isArray(payload) ? payload : payload.sites || [];
  const featuredFromPayload =
    !Array.isArray(payload) && Array.isArray(payload.featured)
      ? payload.featured
          .filter((item) => typeof item === 'string' && item.trim())
          .map((item) => item.trim())
      : [];
  const featuredOrder =
    featuredFromFile.length > 0
      ? featuredFromFile
      : featuredFromPayload.length > 0
        ? featuredFromPayload
        : rawSites.filter((s) => s.featured === true).map((s) => s.name);

  const rankMap = new Map();
  featuredOrder.forEach((name, idx) => {
    if (!rankMap.has(name)) rankMap.set(name, idx);
  });

  const sites = rawSites.map((site) => ({
    ...site,
    collection: inferCollection(site),
    featured: rankMap.has(site.name),
    featuredRank: rankMap.has(site.name) ? rankMap.get(site.name) : null,
  }));
  return { payload, sites, dualPreviews };
}

export function buildProjectCard(
  site,
  { dualPreviews, compact = false, showFeaturedBadge = false, onCollectionClick = null } = {}
) {
  const col = getCollection(site.collection);
  const card = document.createElement('article');
  card.className = compact
    ? 'project-card project-card-trimmed project-card-compact'
    : 'project-card project-card-trimmed';

  const previewLink = document.createElement('a');
  previewLink.className = 'card-preview';
  previewLink.href = site.url;
  previewLink.target = '_blank';
  previewLink.rel = 'noopener noreferrer';
  previewLink.setAttribute('aria-label', `Open ${site.title || site.name}`);

  const previewImg = document.createElement('img');
  previewImg.dataset.siteName = site.name;
  previewImg.src = resolvePreviewSrc(site.name, dualPreviews, getCurrentTheme());
  previewImg.alt = `${site.title || site.name} preview`;
  previewImg.loading = 'lazy';
  previewImg.decoding = 'async';
  previewImg.width = 640;
  previewImg.height = 360;
  previewImg.addEventListener('error', () => {
    previewLink.remove();
  });
  previewLink.appendChild(previewImg);

  if (showFeaturedBadge) {
    const featBadge = document.createElement('span');
    featBadge.className = 'featured-badge';
    featBadge.textContent = 'Featured';
    previewLink.appendChild(featBadge);
  }

  const body = document.createElement('div');
  body.className = 'card-body';

  const head = document.createElement('div');
  head.className = 'card-head';

  const heading = document.createElement('h3');
  heading.className = 'card-title';
  const titleLink = document.createElement('a');
  titleLink.href = site.url;
  titleLink.target = '_blank';
  titleLink.rel = 'noopener noreferrer';
  titleLink.textContent = site.title || site.name;
  heading.appendChild(titleLink);
  head.appendChild(heading);

  if (!compact) {
    const dateSpan = document.createElement('span');
    dateSpan.className = 'card-date';
    dateSpan.textContent = formatDate(site.pushed_at, true);
    if (site.pushed_at) {
      dateSpan.title = `Last pushed ${site.pushed_at}`;
    }
    head.appendChild(dateSpan);
  }

  const desc = document.createElement('p');
  desc.className = 'card-desc';
  desc.textContent = site.description || 'Static web tool hosted on GitHub Pages.';

  const footer = document.createElement('div');
  footer.className = 'card-footer';

  const metaLeft = document.createElement('div');
  metaLeft.className = 'card-meta-left';

  const colBadge = onCollectionClick
    ? document.createElement('button')
    : document.createElement('span');
  colBadge.className = 'collection-badge';
  if (onCollectionClick) {
    colBadge.type = 'button';
    colBadge.title = `Filter by ${col.label}`;
    colBadge.addEventListener('click', () => onCollectionClick(col.id));
  }
  const colDot = document.createElement('span');
  colDot.className = 'col-dot';
  colDot.style.backgroundColor = col.color;
  colBadge.append(colDot, document.createTextNode(col.short));
  metaLeft.appendChild(colBadge);

  if (!compact && site.language) {
    const langDot = document.createElement('span');
    langDot.className = 'lang-dot card-lang-dot';
    langDot.style.backgroundColor = resolveLanguageColor(site.language);
    langDot.title = site.language;
    metaLeft.appendChild(langDot);
  }

  const links = document.createElement('div');
  links.className = 'card-links';

  const openLink = document.createElement('a');
  openLink.className = 'card-link-open';
  openLink.href = site.url;
  openLink.target = '_blank';
  openLink.rel = 'noopener noreferrer';
  openLink.textContent = 'Open ↗';

  const sourceLink = document.createElement('a');
  sourceLink.className = 'card-link-source';
  sourceLink.href = site.html_url;
  sourceLink.target = '_blank';
  sourceLink.rel = 'noopener noreferrer';
  sourceLink.textContent = 'Source';

  links.append(openLink, sourceLink);
  footer.append(metaLeft, links);
  body.append(head, desc, footer);
  card.append(previewLink, body);
  return card;
}

export function buildProjectRow(site, { dualPreviews, onCollectionClick = null } = {}) {
  const col = getCollection(site.collection);
  const row = document.createElement('article');
  row.className = 'directory-list-row';

  const thumbLink = document.createElement('a');
  thumbLink.className = 'list-thumb-link';
  thumbLink.href = site.url;
  thumbLink.target = '_blank';
  thumbLink.rel = 'noopener noreferrer';
  thumbLink.setAttribute('tabindex', '-1');
  thumbLink.setAttribute('aria-hidden', 'true');

  const thumb = document.createElement('img');
  thumb.className = 'list-thumb';
  thumb.dataset.siteName = site.name;
  thumb.src = resolvePreviewSrc(site.name, dualPreviews, getCurrentTheme());
  thumb.alt = '';
  thumb.loading = 'lazy';
  thumb.decoding = 'async';
  thumb.width = 64;
  thumb.height = 36;
  thumb.addEventListener('error', () => {
    thumb.style.visibility = 'hidden';
  });
  thumbLink.appendChild(thumb);

  const main = document.createElement('div');
  main.className = 'list-main';
  const titleLink = document.createElement('a');
  titleLink.className = 'list-title';
  titleLink.href = site.url;
  titleLink.target = '_blank';
  titleLink.rel = 'noopener noreferrer';
  titleLink.textContent = site.title || site.name;
  const desc = document.createElement('p');
  desc.className = 'list-desc';
  desc.textContent = site.description || 'Static web tool hosted on GitHub Pages.';
  main.append(titleLink, desc);

  const colBadge = onCollectionClick
    ? document.createElement('button')
    : document.createElement('span');
  colBadge.className = 'collection-badge list-col';
  if (onCollectionClick) {
    colBadge.type = 'button';
    colBadge.title = `Filter by ${col.label}`;
    colBadge.addEventListener('click', () => onCollectionClick(col.id));
  }
  const colDot = document.createElement('span');
  colDot.className = 'col-dot';
  colDot.style.backgroundColor = col.color;
  colBadge.append(colDot, document.createTextNode(col.short));

  const lang = document.createElement('span');
  lang.className = 'list-lang';
  const langDot = document.createElement('span');
  langDot.className = 'lang-dot';
  langDot.style.backgroundColor = resolveLanguageColor(site.language);
  lang.append(langDot, document.createTextNode(site.language || 'Web'));

  const date = document.createElement('span');
  date.className = 'list-date';
  date.textContent = formatDate(site.pushed_at, true);

  const actions = document.createElement('div');
  actions.className = 'list-actions';
  const openLink = document.createElement('a');
  openLink.className = 'card-link-open';
  openLink.href = site.url;
  openLink.target = '_blank';
  openLink.rel = 'noopener noreferrer';
  openLink.textContent = 'Open ↗';
  const sourceLink = document.createElement('a');
  sourceLink.className = 'card-link-source';
  sourceLink.href = site.html_url;
  sourceLink.target = '_blank';
  sourceLink.rel = 'noopener noreferrer';
  sourceLink.textContent = 'Src';
  actions.append(openLink, sourceLink);

  row.append(thumbLink, main, colBadge, lang, date, actions);
  return row;
}
