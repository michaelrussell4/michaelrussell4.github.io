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

const state = {
  sites: [],
  generatedAt: null,
  activeTopic: 'all',
  searchQuery: '',
  sortBy: 'updated',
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

function initThemeToggle() {
  const btn = elements.themeToggle;
  if (!btn) return;

  const syncState = (theme) => {
    const isDark = theme === 'dark';
    document.documentElement.dataset.theme = theme;
    btn.setAttribute('aria-pressed', String(isDark));
    btn.setAttribute('aria-label', isDark ? 'Switch to light mode' : 'Switch to dark mode');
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

function createExternalArrowIcon() {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('width', '14');
  svg.setAttribute('height', '14');
  svg.setAttribute('fill', 'none');
  svg.setAttribute('stroke', 'currentColor');
  svg.setAttribute('stroke-width', '2');
  svg.setAttribute('stroke-linecap', 'round');
  svg.setAttribute('stroke-linejoin', 'round');
  svg.setAttribute('aria-hidden', 'true');

  const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
  path.setAttribute('d', 'M7 17 17 7M7 7h10v10');
  svg.appendChild(path);
  return svg;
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

    const labelSpan = document.createElement('span');
    labelSpan.textContent = topic === 'all' ? 'All' : formatTopicLabel(topic);

    const countSpan = document.createElement('span');
    countSpan.className = 'pill-count';
    countSpan.textContent = String(count);

    btn.append(labelSpan, countSpan);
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

  const top = document.createElement('div');
  top.className = 'card-top';

  const heading = document.createElement('h3');
  heading.className = 'card-title';
  const titleLink = document.createElement('a');
  titleLink.href = site.url;
  titleLink.target = '_blank';
  titleLink.rel = 'noopener noreferrer';
  titleLink.textContent = site.title || site.name;
  heading.appendChild(titleLink);

  const dateSpan = document.createElement('span');
  dateSpan.className = 'card-date';
  dateSpan.textContent = formatDate(site.pushed_at);
  if (site.pushed_at) {
    dateSpan.title = `Last pushed ${site.pushed_at}`;
  }

  top.append(heading, dateSpan);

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
    dot.style.backgroundColor = LANGUAGE_COLORS[site.language] || 'var(--text-muted)';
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
  openBtn.appendChild(createExternalArrowIcon());

  const sourceLink = document.createElement('a');
  sourceLink.className = 'card-source-link';
  sourceLink.href = site.html_url;
  sourceLink.target = '_blank';
  sourceLink.rel = 'noopener noreferrer';
  sourceLink.textContent = 'Source';

  actions.append(openBtn, sourceLink);

  card.append(top, desc, meta, actions);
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
    const response = await fetch('data/sites.json', { cache: 'no-cache' });
    if (!response.ok) {
      throw new Error(`HTTP ${response.status}`);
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
