import { initAnalytics } from './analytics.js';

const LANGUAGE_COLORS = {
  Python: '#3572A5',
  TypeScript: '#3178C6',
  JavaScript: '#F1E05A',
  Astro: '#FF5A03',
  HTML: '#E34C26',
  CSS: '#563D7C',
  'Rich Text Format': '#8B5CF6',
  Shell: '#89E051',
};

const TOPIC_DISPLAY_MAP = {
  ai: 'AI',
  api: 'API',
  bom: 'BoM',
  epub: 'EPUB',
  lds: 'LDS',
  ml: 'ML',
  nlp: 'NLP',
};

const PROJECT_ICON_MAP = {
  'bach-docs': 'music',
  'kinderchess': 'chess',
  'culinary-tool': 'culinary',
  'homeschool-tool': 'printer',
  'vocab-to-anki': 'cards',
  'bom-lifespan': 'timeline',
  'nlp-easy-reader': 'nlp',
  'english-syntax-vocab-tool': 'nlp',
  'figures-of-speech': 'history',
  'bom-essays': 'history',
  'gazelem-press': 'publishing',
  'runic-reflections': 'publishing',
  'mr-gospel-study': 'religion',
  'gospel-article-integration': 'religion',
};

const TOPIC_ICON_MAP = {
  all: 'grid',
  music: 'music',
  education: 'education',
  history: 'history',
  publishing: 'publishing',
  religion: 'religion',
  utility: 'utility',
  nlp: 'nlp',
};

const TOPIC_TONE_MAP = {
  music: 'icon-music',
  education: 'icon-education',
  history: 'icon-history',
  publishing: 'icon-publishing',
  religion: 'icon-religion',
  utility: 'icon-utility',
  nlp: 'icon-nlp',
};

const SVG_NS = 'http://www.w3.org/2000/svg';

const ICON_SHAPES = {
  grid: [
    ['rect', { x: '3', y: '3', width: '7', height: '7', rx: '1.5' }],
    ['rect', { x: '14', y: '3', width: '7', height: '7', rx: '1.5' }],
    ['rect', { x: '3', y: '14', width: '7', height: '7', rx: '1.5' }],
    ['rect', { x: '14', y: '14', width: '7', height: '7', rx: '1.5' }],
  ],
  music: [
    ['path', { d: 'M9 18V5l12-2v13' }],
    ['circle', { cx: '6', cy: '18', r: '3' }],
    ['circle', { cx: '18', cy: '16', r: '3' }],
  ],
  chess: [
    ['path', { d: 'm2 6 4 6 6-7 6 7 4-6-2 12H4L2 6Z' }],
    ['path', { d: 'M5 20h14' }],
  ],
  culinary: [
    ['path', { d: 'M3 2v7c0 1.1.9 2 2 2h4a2 2 0 0 0 2-2V2' }],
    ['path', { d: 'M7 2v20' }],
    ['path', { d: 'M21 15V2a5 5 0 0 0-5 5v6c0 1.1.9 2 2 2h3Zm0 0v7' }],
  ],
  printer: [
    ['path', { d: 'M6 9V2h12v7' }],
    ['path', { d: 'M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2' }],
    ['rect', { x: '6', y: '14', width: '12', height: '8' }],
  ],
  cards: [
    ['rect', { x: '3', y: '6', width: '14', height: '14', rx: '2' }],
    ['path', { d: 'M7 6V4a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2h-2' }],
    ['path', { d: 'M7 12h6M7 16h4' }],
  ],
  timeline: [
    ['circle', { cx: '12', cy: '12', r: '9' }],
    ['path', { d: 'M12 7v5l3.5 2' }],
  ],
  nlp: [
    ['path', { d: 'm12 3-1.9 5.8a2 2 0 0 1-1.3 1.3L3 12l5.8 1.9a2 2 0 0 1 1.3 1.3L12 21l1.9-5.8a2 2 0 0 1 1.3-1.3L21 12l-5.8-1.9a2 2 0 0 1-1.3-1.3L12 3Z' }],
  ],
  history: [
    ['path', { d: 'M3 22h18M4 18h16M6 18v-7M10 18v-7M14 18v-7M18 18v-7' }],
    ['path', { d: 'M12 2 3 7v2h18V7l-9-5Z' }],
  ],
  publishing: [
    ['path', { d: 'M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z' }],
    ['path', { d: 'M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z' }],
  ],
  religion: [
    ['path', { d: 'M4 19.5v-15A2.5 2.5 0 0 1 6.5 2H20v20H6.5a2.5 2.5 0 0 1 0-5H20' }],
    ['path', { d: 'M12 6v7' }],
    ['path', { d: 'M9.5 8.5h5' }],
  ],
  education: [
    ['path', { d: 'M22 10v6M2 10l10-5 10 5-10 5-10-5Z' }],
    ['path', { d: 'M6 12v5c3 3 9 3 12 0v-5' }],
  ],
  utility: [
    ['path', { d: 'M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76Z' }],
  ],
  globe: [
    ['circle', { cx: '12', cy: '12', r: '10' }],
    ['path', { d: 'M2 12h20M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10Z' }],
  ],
  external: [
    ['path', { d: 'M7 17 17 7M7 7h10v10' }],
  ],
};

const state = {
  sites: [],
  generatedAt: null,
  activeTopic: 'all',
  searchQuery: '',
  sortBy: 'updated',
  dualPreviews: new Set(),
};

const elements = {
  themeToggle: document.getElementById('theme-toggle'),
  heroSiteCount: document.getElementById('hero-site-count'),
  syncMeta: document.getElementById('sync-meta'),
  sortSelect: document.getElementById('project-sort'),
  searchInput: document.getElementById('project-search'),
  searchClear: document.getElementById('search-clear'),
  topicFilters: document.getElementById('topic-filters'),
  resultsStatus: document.getElementById('results-status'),
  projectsGrid: document.getElementById('projects-grid'),
  emptyState: document.getElementById('empty-state'),
  resetFilters: document.getElementById('reset-filters'),
  errorState: document.getElementById('error-state'),
};

function formatTopicLabel(topic) {
  const clean = String(topic || '').trim().toLowerCase();
  if (!clean) return '';
  return clean
    .split(/[-_\s]+/)
    .map((part) => TOPIC_DISPLAY_MAP[part] || (part.charAt(0).toUpperCase() + part.slice(1)))
    .join(' ');
}

function formatDate(isoString) {
  if (!isoString) return '';
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return '';
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  }).format(date);
}

function createSvgIcon(name, size = 16) {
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

function resolveProjectIcon(site) {
  if (PROJECT_ICON_MAP[site.name]) {
    return PROJECT_ICON_MAP[site.name];
  }
  for (const topic of site.topics || []) {
    const key = String(topic).trim().toLowerCase();
    if (TOPIC_ICON_MAP[key]) return TOPIC_ICON_MAP[key];
  }
  return 'globe';
}

function resolveProjectTone(site) {
  for (const topic of site.topics || []) {
    const key = String(topic).trim().toLowerCase();
    if (TOPIC_TONE_MAP[key]) return TOPIC_TONE_MAP[key];
  }
  return 'icon-default';
}

function resolveLanguageColor(language) {
  if (!language) return 'var(--text-muted)';
  if (LANGUAGE_COLORS[language]) return LANGUAGE_COLORS[language];
  const base = String(language).split('(')[0].trim();
  return LANGUAGE_COLORS[base] || 'var(--text-muted)';
}

function getCurrentTheme() {
  return document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light';
}

function resolvePreviewSrc(siteName, theme = getCurrentTheme()) {
  const encoded = encodeURIComponent(siteName);
  if (state.dualPreviews.has(siteName)) {
    return `assets/previews/${encoded}-${theme}.webp`;
  }
  return `assets/previews/${encoded}.webp`;
}

function syncCardPreviewsForTheme(theme = getCurrentTheme()) {
  const imgs = document.querySelectorAll('.card-preview img[data-site-name]');
  for (const img of imgs) {
    const siteName = img.dataset.siteName;
    if (!siteName || !state.dualPreviews.has(siteName)) continue;
    img.src = resolvePreviewSrc(siteName, theme);
  }
}

function initThemeToggle() {
  const btn = elements.themeToggle;
  if (!btn) return;

  const syncState = (theme) => {
    const isDark = theme === 'dark';
    document.documentElement.dataset.theme = theme;
    btn.setAttribute('aria-pressed', String(isDark));
    btn.setAttribute('aria-label', isDark ? 'Switch to light mode' : 'Switch to dark mode');
    syncCardPreviewsForTheme(theme);
  };

  syncState(document.documentElement.dataset.theme || 'light');

  btn.addEventListener('click', () => {
    const next = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
    syncState(next);
    try {
      localStorage.setItem('theme', next);
    } catch {
      // Ignore storage errors in restricted browsing contexts.
    }
  });
}

function collectTopicCounts(sites) {
  const counts = new Map();
  for (const site of sites) {
    for (const topic of site.topics || []) {
      const normalized = String(topic).trim().toLowerCase();
      if (!normalized) continue;
      counts.set(normalized, (counts.get(normalized) || 0) + 1);
    }
  }
  return Array.from(counts.entries()).sort((a, b) => {
    if (b[1] !== a[1]) return b[1] - a[1];
    return a[0].localeCompare(b[0]);
  });
}

function renderTopicFilters() {
  const container = elements.topicFilters;
  if (!container) return;
  container.replaceChildren();

  const topics = collectTopicCounts(state.sites);
  const items = [['all', state.sites.length], ...topics];

  for (const [topic, count] of items) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'topic-pill';
    btn.dataset.topic = topic;
    btn.setAttribute('aria-pressed', String(state.activeTopic === topic));

    const iconName = TOPIC_ICON_MAP[topic] || 'globe';
    const icon = createSvgIcon(iconName, 13);

    const labelSpan = document.createElement('span');
    labelSpan.textContent = topic === 'all' ? 'All' : formatTopicLabel(topic);

    const countSpan = document.createElement('span');
    countSpan.className = 'pill-count';
    countSpan.textContent = String(count);

    btn.append(icon, labelSpan, countSpan);
    btn.addEventListener('click', () => {
      state.activeTopic = topic;
      renderTopicFilters();
      renderProjects();
    });
    container.appendChild(btn);
  }
}

function getFilteredSites() {
  const query = state.searchQuery.trim().toLowerCase();
  const topic = state.activeTopic;

  const filtered = state.sites.filter((site) => {
    const siteTopics = (site.topics || []).map((t) => String(t).toLowerCase());
    if (topic !== 'all' && !siteTopics.includes(topic)) {
      return false;
    }
    if (!query) return true;

    const haystack = [
      site.title,
      site.name,
      site.description,
      site.language,
      ...(site.languages || []),
      ...siteTopics,
    ]
      .filter(Boolean)
      .join(' ')
      .toLowerCase();

    return haystack.includes(query);
  });

  if (state.sortBy === 'title') {
    return [...filtered].sort((a, b) =>
      String(a.title || a.name).localeCompare(String(b.title || b.name))
    );
  }

  return [...filtered].sort((a, b) => {
    const diff = new Date(b.pushed_at || 0).getTime() - new Date(a.pushed_at || 0).getTime();
    if (diff !== 0) return diff;
    return String(a.title || a.name).localeCompare(String(b.title || b.name));
  });
}

function buildProjectCard(site) {
  const card = document.createElement('article');
  card.className = 'project-card';

  const previewLink = document.createElement('a');
  previewLink.className = 'card-preview';
  previewLink.href = site.url;
  previewLink.target = '_blank';
  previewLink.rel = 'noopener noreferrer';
  previewLink.setAttribute('aria-label', `Open ${site.title || site.name}`);

  const previewImg = document.createElement('img');
  previewImg.dataset.siteName = site.name;
  previewImg.src = resolvePreviewSrc(site.name, getCurrentTheme());
  previewImg.alt = `${site.title || site.name} preview`;
  previewImg.loading = 'lazy';
  previewImg.decoding = 'async';
  previewImg.width = 640;
  previewImg.height = 360;
  previewImg.addEventListener('error', () => {
    previewLink.remove();
  });
  previewLink.appendChild(previewImg);

  const body = document.createElement('div');
  body.className = 'card-body';

  const top = document.createElement('div');
  top.className = 'card-top';

  const headingGroup = document.createElement('div');
  headingGroup.className = 'card-heading-group';

  const iconBadge = document.createElement('span');
  iconBadge.className = `card-icon ${resolveProjectTone(site)}`;
  iconBadge.setAttribute('aria-hidden', 'true');
  iconBadge.appendChild(createSvgIcon(resolveProjectIcon(site), 17));

  const heading = document.createElement('h3');
  heading.className = 'card-title';
  const titleLink = document.createElement('a');
  titleLink.href = site.url;
  titleLink.target = '_blank';
  titleLink.rel = 'noopener noreferrer';
  titleLink.textContent = site.title || site.name;
  heading.appendChild(titleLink);

  headingGroup.append(iconBadge, heading);

  const dateSpan = document.createElement('span');
  dateSpan.className = 'card-date';
  dateSpan.textContent = formatDate(site.pushed_at);
  if (site.pushed_at) {
    dateSpan.title = `Last pushed ${site.pushed_at}`;
  }

  top.append(headingGroup, dateSpan);

  const desc = document.createElement('p');
  desc.className = 'card-desc';
  desc.textContent = site.description || 'Static web tool hosted on GitHub Pages.';

  const meta = document.createElement('div');
  meta.className = 'card-meta';

  for (const rawTopic of site.topics || []) {
    const normalized = String(rawTopic).trim().toLowerCase();
    if (!normalized) continue;
    const topicBtn = document.createElement('button');
    topicBtn.type = 'button';
    topicBtn.className = 'card-topic';
    topicBtn.textContent = formatTopicLabel(normalized);
    topicBtn.title = `Filter by ${formatTopicLabel(normalized)}`;
    topicBtn.addEventListener('click', () => {
      state.activeTopic = state.activeTopic === normalized ? 'all' : normalized;
      renderTopicFilters();
      renderProjects();
    });
    meta.appendChild(topicBtn);
  }

  if (site.language) {
    const langBadge = document.createElement('span');
    langBadge.className = 'lang-badge';
    const dot = document.createElement('span');
    dot.className = 'lang-dot';
    dot.style.backgroundColor = resolveLanguageColor(site.language);
    const langText = document.createElement('span');
    langText.textContent = site.language;
    langBadge.append(dot, langText);
    meta.appendChild(langBadge);
  }

  const actions = document.createElement('div');
  actions.className = 'card-actions';

  const openBtn = document.createElement('a');
  openBtn.className = 'btn-card-primary';
  openBtn.href = site.url;
  openBtn.target = '_blank';
  openBtn.rel = 'noopener noreferrer';
  openBtn.textContent = 'Open Site';
  openBtn.appendChild(createSvgIcon('external', 14));

  const sourceLink = document.createElement('a');
  sourceLink.className = 'card-source-link';
  sourceLink.href = site.html_url;
  sourceLink.target = '_blank';
  sourceLink.rel = 'noopener noreferrer';
  sourceLink.appendChild(createSvgIcon('github', 14));
  const sourceLabel = document.createElement('span');
  sourceLabel.textContent = 'Source';
  sourceLink.appendChild(sourceLabel);

  actions.append(openBtn, sourceLink);

  body.append(top, desc, meta, actions);
  card.append(previewLink, body);
  return card;
}

function renderProjects() {
  const grid = elements.projectsGrid;
  if (!grid) return;

  const matches = getFilteredSites();
  grid.replaceChildren();

  const total = state.sites.length;
  if (elements.resultsStatus) {
    const topicLabel =
      state.activeTopic === 'all' ? '' : ` in ${formatTopicLabel(state.activeTopic)}`;
    const queryLabel = state.searchQuery.trim()
      ? ` matching "${state.searchQuery.trim()}"`
      : '';
    elements.resultsStatus.textContent = `Showing ${matches.length} of ${total} live sites${topicLabel}${queryLabel}`;
  }

  if (matches.length === 0 && total > 0) {
    if (elements.emptyState) elements.emptyState.hidden = false;
    return;
  }

  if (elements.emptyState) elements.emptyState.hidden = true;

  const fragment = document.createDocumentFragment();
  for (const site of matches) {
    fragment.appendChild(buildProjectCard(site));
  }
  grid.appendChild(fragment);
}

function bindFilterControls() {
  if (elements.searchInput) {
    elements.searchInput.addEventListener('input', (event) => {
      state.searchQuery = event.target.value;
      if (elements.searchClear) {
        elements.searchClear.hidden = state.searchQuery.length === 0;
      }
      renderProjects();
    });

    elements.searchInput.addEventListener('keydown', (event) => {
      if (event.key === 'Escape' && state.searchQuery) {
        state.searchQuery = '';
        elements.searchInput.value = '';
        if (elements.searchClear) elements.searchClear.hidden = true;
        renderProjects();
      }
    });
  }

  if (elements.searchClear) {
    elements.searchClear.addEventListener('click', () => {
      state.searchQuery = '';
      if (elements.searchInput) {
        elements.searchInput.value = '';
        elements.searchInput.focus();
      }
      elements.searchClear.hidden = true;
      renderProjects();
    });
  }

  if (elements.sortSelect) {
    elements.sortSelect.addEventListener('change', (event) => {
      state.sortBy = event.target.value;
      renderProjects();
    });
  }

  if (elements.resetFilters) {
    elements.resetFilters.addEventListener('click', () => {
      state.activeTopic = 'all';
      state.searchQuery = '';
      if (elements.searchInput) elements.searchInput.value = '';
      if (elements.searchClear) elements.searchClear.hidden = true;
      renderTopicFilters();
      renderProjects();
    });
  }

  document.addEventListener('keydown', (event) => {
    if (
      event.key === '/' &&
      !event.ctrlKey &&
      !event.metaKey &&
      !event.altKey &&
      document.activeElement &&
      !['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement.tagName)
    ) {
      event.preventDefault();
      elements.searchInput?.focus();
    }
  });
}

async function loadSites() {
  try {
    const [response, manifestRes] = await Promise.all([
      fetch('data/sites.json', { cache: 'no-cache' }),
      fetch('assets/previews/manifest.json', { cache: 'no-cache' }).catch(() => null),
    ]);
    if (!response.ok) {
      throw new Error(`HTTP ${response.status}`);
    }
    if (manifestRes && manifestRes.ok) {
      try {
        const manifest = await manifestRes.json();
        state.dualPreviews = new Set(Array.isArray(manifest?.dual) ? manifest.dual : []);
      } catch {
        state.dualPreviews = new Set();
      }
    }
    const payload = await response.json();
    const sites = Array.isArray(payload) ? payload : payload.sites || [];
    state.sites = sites;
    state.generatedAt = Array.isArray(payload) ? null : payload.generated_at;

    if (elements.heroSiteCount) {
      elements.heroSiteCount.textContent = String(sites.length);
    }
    if (elements.syncMeta) {
      const dateStr = formatDate(state.generatedAt);
      elements.syncMeta.textContent = dateStr
        ? `${sites.length} sites · Synced ${dateStr}`
        : `${sites.length} live sites`;
    }

    renderTopicFilters();
    renderProjects();
    initAnalytics(payload, {
      onFilterTopic: (topic) => {
        state.activeTopic = String(topic || 'all').toLowerCase();
        renderTopicFilters();
        renderProjects();
        document.getElementById('projects')?.scrollIntoView({ behavior: 'smooth' });
      },
      onSearchText: (query) => {
        state.activeTopic = 'all';
        state.searchQuery = String(query || '');
        if (elements.searchInput) {
          elements.searchInput.value = state.searchQuery;
        }
        if (elements.searchClear) {
          elements.searchClear.hidden = state.searchQuery.length === 0;
        }
        renderTopicFilters();
        renderProjects();
        document.getElementById('projects')?.scrollIntoView({ behavior: 'smooth' });
      },
      onFilterIntersection: (topic, query) => {
        state.activeTopic = String(topic || 'all').toLowerCase();
        state.searchQuery = String(query || '');
        if (elements.searchInput) {
          elements.searchInput.value = state.searchQuery;
        }
        if (elements.searchClear) {
          elements.searchClear.hidden = state.searchQuery.length === 0;
        }
        renderTopicFilters();
        renderProjects();
        document.getElementById('projects')?.scrollIntoView({ behavior: 'smooth' });
      },
    });
  } catch (error) {
    console.error('Failed to load sites.json:', error);
    if (elements.syncMeta) {
      elements.syncMeta.textContent = 'Sync unavailable';
    }
    if (elements.errorState) {
      elements.errorState.hidden = false;
    }
  }
}

initThemeToggle();
bindFilterControls();
loadSites();
