import {
  COLLECTIONS,
  COLLECTION_BY_ID,
  buildProjectCard,
  buildProjectRow,
  formatDate,
  formatTopicLabel,
  getCollection,
  initThemeToggle,
  isFeaturedSite,
  loadCatalogData,
} from './catalog.js';

const VALID_VIEWS = new Set(['compact', 'gallery', 'list']);
const VALID_SORTS = new Set(['updated', 'title', 'commits']);

function readSavedView() {
  try {
    const saved = localStorage.getItem('directoryView');
    if (saved && VALID_VIEWS.has(saved)) return saved;
  } catch {
    // Ignore storage errors.
  }
  return 'compact';
}

function saveView(view) {
  try {
    localStorage.setItem('directoryView', view);
  } catch {
    // Ignore storage errors.
  }
}

const params = new URLSearchParams(window.location.search);
const initialCollection = params.get('collection');
const initialSort = params.get('sort');
const initialView = params.get('view');

const state = {
  sites: [],
  generatedAt: null,
  dualPreviews: new Set(),
  collection:
    initialCollection === 'featured' || (initialCollection && COLLECTION_BY_ID.has(initialCollection))
      ? initialCollection
      : 'all',
  topic: (params.get('topic') || '').trim().toLowerCase(),
  lang: (params.get('lang') || 'all').trim() || 'all',
  query: (params.get('q') || '').trim(),
  sort: initialSort && VALID_SORTS.has(initialSort) ? initialSort : 'updated',
  view: initialView && VALID_VIEWS.has(initialView) ? initialView : readSavedView(),
  mobileDrawerOpen: false,
};

const els = {
  themeToggle: document.getElementById('theme-toggle'),
  syncMeta: document.getElementById('sync-meta'),
  mobileSearch: document.getElementById('mobile-search'),
  mobileSearchClear: document.getElementById('mobile-search-clear'),
  mobileFiltersToggle: document.getElementById('mobile-filters-toggle'),
  mobileFilterCount: document.getElementById('mobile-filter-count'),
  mobileStrip: document.getElementById('mobile-collection-strip'),
  sidebar: document.getElementById('directory-sidebar'),
  sidebarSearch: document.getElementById('dir-search'),
  sidebarSearchClear: document.getElementById('dir-search-clear'),
  sidebarCollections: document.getElementById('sidebar-collections'),
  langSelect: document.getElementById('dir-lang'),
  sortSelect: document.getElementById('dir-sort'),
  resetSidebar: document.getElementById('dir-reset-sidebar'),
  resultsStatus: document.getElementById('results-status'),
  viewSwitcher: document.getElementById('view-switcher'),
  activeFilters: document.getElementById('active-filters'),
  results: document.getElementById('directory-results'),
  emptyState: document.getElementById('empty-state'),
  resetFilters: document.getElementById('reset-filters'),
  errorState: document.getElementById('error-state'),
};

function syncUrl() {
  const next = new URLSearchParams();
  if (state.collection !== 'all') next.set('collection', state.collection);
  if (state.topic) next.set('topic', state.topic);
  if (state.lang !== 'all') next.set('lang', state.lang);
  if (state.query.trim()) next.set('q', state.query.trim());
  if (state.sort !== 'updated') next.set('sort', state.sort);
  if (state.view !== 'compact') next.set('view', state.view);
  const qs = next.toString();
  const target = qs ? `${window.location.pathname}?${qs}` : window.location.pathname;
  history.replaceState(null, '', target);
}

function getCollectionCounts() {
  const counts = new Map();
  counts.set('all', state.sites.length);
  counts.set('featured', state.sites.filter((s) => isFeaturedSite(s)).length);
  for (const col of COLLECTIONS) {
    counts.set(col.id, state.sites.filter((s) => s.collection === col.id).length);
  }
  return counts;
}

function getUniqueLanguages() {
  const set = new Set();
  for (const site of state.sites) {
    if (site.language) {
      set.add(String(site.language).split('(')[0].trim());
    }
    for (const l of site.languages || []) {
      if (l && l !== 'Rich Text Format') set.add(l);
    }
  }
  return Array.from(set).sort((a, b) => a.localeCompare(b));
}

function siteMatchesLanguage(site, lang) {
  if (!lang || lang === 'all') return true;
  const target = lang.toLowerCase();
  const primary = String(site.language || '').split('(')[0].trim().toLowerCase();
  if (primary === target) return true;
  return (site.languages || []).some((l) => String(l).trim().toLowerCase() === target);
}

function getFilteredSites() {
  const q = state.query.trim().toLowerCase();

  const filtered = state.sites.filter((site) => {
    if (state.collection === 'featured' && !isFeaturedSite(site)) {
      return false;
    }
    if (
      state.collection !== 'all' &&
      state.collection !== 'featured' &&
      site.collection !== state.collection
    ) {
      return false;
    }
    if (state.topic) {
      const topics = (site.topics || []).map((t) => String(t).trim().toLowerCase());
      if (!topics.includes(state.topic)) return false;
    }
    if (!siteMatchesLanguage(site, state.lang)) {
      return false;
    }
    if (!q) return true;

    const col = getCollection(site.collection);
    const haystack = [
      site.title,
      site.name,
      site.description,
      site.language,
      col.label,
      ...(site.languages || []),
      ...(site.topics || []),
    ]
      .filter(Boolean)
      .join(' ')
      .toLowerCase();
    return haystack.includes(q);
  });

  const sorted = [...filtered];
  if (state.sort === 'title') {
    return sorted.sort((a, b) =>
      String(a.title || a.name).localeCompare(String(b.title || b.name))
    );
  }
  if (state.sort === 'commits') {
    return sorted.sort((a, b) => {
      const diff = Number(b.commits || 0) - Number(a.commits || 0);
      if (diff !== 0) return diff;
      return String(a.title || a.name).localeCompare(String(b.title || b.name));
    });
  }
  return sorted.sort((a, b) => {
    const diff = new Date(b.pushed_at || 0).getTime() - new Date(a.pushed_at || 0).getTime();
    if (diff !== 0) return diff;
    return String(a.title || a.name).localeCompare(String(b.title || b.name));
  });
}

function attachFadeObserver(scroller) {
  if (!scroller || CSS.supports('animation-timeline', 'scroll()')) return;
  const first = scroller.firstElementChild;
  const last = scroller.lastElementChild;
  if (!first || !last) return;
  const obs = new IntersectionObserver(
    (entries) => {
      for (const { target, intersectionRatio } of entries) {
        scroller.classList.toggle(target === first ? 'more-start' : 'more-end', intersectionRatio < 1);
      }
    },
    { root: scroller, threshold: 1, rootMargin: '1px' }
  );
  obs.observe(first);
  obs.observe(last);
}

function renderCollectionControls() {
  const counts = getCollectionCounts();
  const entries = [
    { id: 'all', label: 'All Tools', short: 'All', count: counts.get('all') || 0, color: null },
    { id: 'featured', label: 'Featured', short: 'Featured', count: counts.get('featured') || 0, color: null },
    ...COLLECTIONS.map((c) => ({
      id: c.id,
      label: c.label,
      short: c.short,
      count: counts.get(c.id) || 0,
      color: c.color,
    })),
  ];

  // Desktop sidebar collection list
  if (els.sidebarCollections) {
    els.sidebarCollections.replaceChildren();
    for (const item of entries) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'sidebar-nav-btn';
      btn.dataset.collection = item.id;
      btn.setAttribute('aria-pressed', String(state.collection === item.id));

      const left = document.createElement('span');
      left.className = 'sidebar-nav-left';
      if (item.color) {
        const dot = document.createElement('span');
        dot.className = 'col-dot';
        dot.style.backgroundColor = item.color;
        left.appendChild(dot);
      }
      const labelSpan = document.createElement('span');
      labelSpan.textContent = item.label;
      left.appendChild(labelSpan);

      const countSpan = document.createElement('span');
      countSpan.className = 'pill-count';
      countSpan.textContent = String(item.count);

      btn.append(left, countSpan);
      btn.addEventListener('click', () => {
        state.collection = item.id;
        renderAll();
      });
      els.sidebarCollections.appendChild(btn);
    }
  }

  // Mobile horizontal collection strip
  if (els.mobileStrip) {
    els.mobileStrip.replaceChildren();
    for (const item of entries) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'collection-pill';
      btn.dataset.collection = item.id;
      btn.setAttribute('aria-pressed', String(state.collection === item.id));
      if (item.color) {
        const dot = document.createElement('span');
        dot.className = 'col-dot';
        dot.style.backgroundColor = item.color;
        btn.appendChild(dot);
      }
      const labelSpan = document.createElement('span');
      labelSpan.textContent = item.short;
      const countSpan = document.createElement('span');
      countSpan.className = 'pill-count';
      countSpan.textContent = String(item.count);
      btn.append(labelSpan, countSpan);

      btn.addEventListener('click', () => {
        state.collection = item.id;
        renderAll();
        btn.scrollIntoView({ block: 'nearest', inline: 'nearest' });
      });
      els.mobileStrip.appendChild(btn);
    }
    attachFadeObserver(els.mobileStrip);
  }
}

function populateLanguageSelect() {
  if (!els.langSelect) return;
  const langs = getUniqueLanguages();
  els.langSelect.replaceChildren();

  const allOpt = document.createElement('option');
  allOpt.value = 'all';
  allOpt.textContent = 'All Languages';
  els.langSelect.appendChild(allOpt);

  for (const lang of langs) {
    const opt = document.createElement('option');
    opt.value = lang;
    opt.textContent = lang;
    els.langSelect.appendChild(opt);
  }

  if (state.lang !== 'all' && !langs.includes(state.lang)) {
    state.lang = 'all';
  }
  els.langSelect.value = state.lang;
}

function syncSearchInputs() {
  if (els.sidebarSearch && els.sidebarSearch.value !== state.query) {
    els.sidebarSearch.value = state.query;
  }
  if (els.mobileSearch && els.mobileSearch.value !== state.query) {
    els.mobileSearch.value = state.query;
  }
  if (els.sidebarSearchClear) {
    els.sidebarSearchClear.hidden = state.query.length === 0;
  }
  if (els.mobileSearchClear) {
    els.mobileSearchClear.hidden = state.query.length === 0;
  }
}

function syncControlsState() {
  syncSearchInputs();
  if (els.langSelect) els.langSelect.value = state.lang;
  if (els.sortSelect) els.sortSelect.value = state.sort;

  if (els.sidebarCollections) {
    for (const btn of els.sidebarCollections.querySelectorAll('.sidebar-nav-btn')) {
      btn.setAttribute('aria-pressed', String(btn.dataset.collection === state.collection));
    }
  }
  if (els.mobileStrip) {
    for (const btn of els.mobileStrip.querySelectorAll('.collection-pill')) {
      btn.setAttribute('aria-pressed', String(btn.dataset.collection === state.collection));
    }
  }
  if (els.viewSwitcher) {
    for (const btn of els.viewSwitcher.querySelectorAll('.seg-btn')) {
      btn.setAttribute('aria-pressed', String(btn.dataset.view === state.view));
    }
  }

  const drawerFilterCount =
    (state.lang !== 'all' ? 1 : 0) +
    (state.topic ? 1 : 0) +
    (state.sort !== 'updated' ? 1 : 0);

  if (els.mobileFilterCount) {
    els.mobileFilterCount.textContent = String(drawerFilterCount);
    els.mobileFilterCount.hidden = drawerFilterCount === 0;
  }

  const hasAnyFilter =
    state.collection !== 'all' ||
    Boolean(state.topic) ||
    state.lang !== 'all' ||
    Boolean(state.query.trim()) ||
    state.sort !== 'updated';

  if (els.resetSidebar) {
    els.resetSidebar.hidden = !hasAnyFilter;
  }
}

function renderActiveFilterChips() {
  const wrap = els.activeFilters;
  if (!wrap) return;
  wrap.replaceChildren();

  const chips = [];
  if (state.collection === 'featured') {
    chips.push({
      label: 'Collection: Featured',
      onRemove: () => {
        state.collection = 'all';
        renderAll();
      },
    });
  } else if (state.collection !== 'all') {
    chips.push({
      label: `Collection: ${getCollection(state.collection).label}`,
      onRemove: () => {
        state.collection = 'all';
        renderAll();
      },
    });
  }
  if (state.topic) {
    chips.push({
      label: `Topic: ${formatTopicLabel(state.topic)}`,
      onRemove: () => {
        state.topic = '';
        renderAll();
      },
    });
  }
  if (state.lang !== 'all') {
    chips.push({
      label: `Language: ${state.lang}`,
      onRemove: () => {
        state.lang = 'all';
        renderAll();
      },
    });
  }
  if (state.query.trim()) {
    chips.push({
      label: `Search: "${state.query.trim()}"`,
      onRemove: () => {
        state.query = '';
        renderAll();
      },
    });
  }

  if (chips.length === 0) {
    wrap.hidden = true;
    return;
  }

  wrap.hidden = false;
  for (const chip of chips) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'filter-chip';
    btn.setAttribute('aria-label', `Remove filter ${chip.label}`);
    btn.append(document.createTextNode(chip.label), document.createTextNode(' ×'));
    btn.addEventListener('click', chip.onRemove);
    wrap.appendChild(btn);
  }
}

function renderResults() {
  const container = els.results;
  if (!container) return;

  const matches = getFilteredSites();
  container.replaceChildren();

  if (els.resultsStatus) {
    els.resultsStatus.textContent = `Showing ${matches.length} of ${state.sites.length} live sites`;
  }

  if (matches.length === 0 && state.sites.length > 0) {
    if (els.emptyState) els.emptyState.hidden = false;
    return;
  }
  if (els.emptyState) els.emptyState.hidden = true;

  const onCollectionClick = (collectionId) => {
    state.collection = state.collection === collectionId ? 'all' : collectionId;
    renderAll();
  };

  if (state.view === 'list') {
    const list = document.createElement('div');
    list.className = 'directory-list';
    const fragment = document.createDocumentFragment();
    for (const site of matches) {
      fragment.appendChild(
        buildProjectRow(site, { dualPreviews: state.dualPreviews, onCollectionClick })
      );
    }
    list.appendChild(fragment);
    container.appendChild(list);
    return;
  }

  const grid = document.createElement('div');
  grid.className = state.view === 'gallery' ? 'featured-grid' : 'compact-grid';
  const fragment = document.createDocumentFragment();
  for (const site of matches) {
    fragment.appendChild(
      buildProjectCard(site, {
        dualPreviews: state.dualPreviews,
        compact: state.view === 'compact',
        showFeaturedBadge: state.view === 'gallery' && isFeaturedSite(site),
        onCollectionClick,
      })
    );
  }
  grid.appendChild(fragment);
  container.appendChild(grid);
}

function renderAll() {
  syncControlsState();
  renderActiveFilterChips();
  renderResults();
  syncUrl();
}

function resetAllFilters() {
  state.collection = 'all';
  state.topic = '';
  state.lang = 'all';
  state.query = '';
  state.sort = 'updated';
  renderAll();
}

function bindEvents() {
  const bindSearch = (input, clearBtn) => {
    if (input) {
      input.addEventListener('input', (event) => {
        state.query = event.target.value;
        renderAll();
      });
      input.addEventListener('keydown', (event) => {
        if (event.key === 'Escape' && state.query) {
          state.query = '';
          renderAll();
        }
      });
    }
    if (clearBtn) {
      clearBtn.addEventListener('click', () => {
        state.query = '';
        renderAll();
        input?.focus();
      });
    }
  };

  bindSearch(els.sidebarSearch, els.sidebarSearchClear);
  bindSearch(els.mobileSearch, els.mobileSearchClear);

  if (els.langSelect) {
    els.langSelect.addEventListener('change', (event) => {
      state.lang = event.target.value;
      renderAll();
    });
  }

  if (els.sortSelect) {
    els.sortSelect.addEventListener('change', (event) => {
      state.sort = event.target.value;
      renderAll();
    });
  }

  if (els.viewSwitcher) {
    for (const btn of els.viewSwitcher.querySelectorAll('.seg-btn')) {
      btn.addEventListener('click', () => {
        const nextView = btn.dataset.view;
        if (!VALID_VIEWS.has(nextView)) return;
        state.view = nextView;
        saveView(nextView);
        renderAll();
      });
    }
  }

  if (els.mobileFiltersToggle && els.sidebar) {
    els.mobileFiltersToggle.addEventListener('click', () => {
      state.mobileDrawerOpen = !state.mobileDrawerOpen;
      els.sidebar.classList.toggle('is-open', state.mobileDrawerOpen);
      els.mobileFiltersToggle.setAttribute('aria-expanded', String(state.mobileDrawerOpen));
    });
  }

  els.resetFilters?.addEventListener('click', resetAllFilters);
  els.resetSidebar?.addEventListener('click', resetAllFilters);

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
      const target =
        window.innerWidth <= 860 && els.mobileSearch ? els.mobileSearch : els.sidebarSearch;
      target?.focus();
    }
  });
}

async function init() {
  try {
    const { payload, sites, dualPreviews } = await loadCatalogData();
    state.sites = sites;
    state.dualPreviews = dualPreviews;
    state.generatedAt = Array.isArray(payload) ? null : payload.generated_at;

    if (els.syncMeta) {
      const dateStr = formatDate(state.generatedAt);
      els.syncMeta.textContent = dateStr
        ? `${sites.length} live sites · Synced ${dateStr}`
        : `${sites.length} live sites`;
    }

    renderCollectionControls();
    populateLanguageSelect();
    renderAll();
  } catch (error) {
    console.error('Failed to load sites.json:', error);
    if (els.syncMeta) {
      els.syncMeta.textContent = 'Sync unavailable';
    }
    if (els.errorState) {
      els.errorState.hidden = false;
    }
  }
}

initThemeToggle(els.themeToggle, () => state.dualPreviews);
bindEvents();
init();
