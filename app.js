(() => {
  'use strict';

  const STORAGE_SAVED = 'biopulse_saved_items_v1';
  const STORAGE_DONE = 'biopulse_curriculum_done_v1';

  const state = {
    archive: null,
    selectedDate: null,
    category: 'all',
    topic: null,
    query: '',
    curriculumLevel: 'all',
    savedIds: new Set(),
    completedCurriculum: new Set(),
    itemsById: new Map(),
    expandedId: null,
    topicsExpanded: false,
    revealedIds: new Set(),
  };

  const els = {
    navbar: document.getElementById('navbar'),
    heroArtworkWrap: document.getElementById('hero-artwork-wrap'),
    heroSearchForm: document.getElementById('hero-search-form'),
    heroSearchInput: document.getElementById('hero-search-input'),
    btnClosingCurriculum: document.getElementById('btn-closing-curriculum'),
    btnClosingArchive: document.getElementById('btn-closing-archive'),
    appRoot: document.getElementById('app-root'),
    dateSelect: document.getElementById('date-select'),
    pulseCells: document.getElementById('pulse-cells'),
    pulseLabel: document.getElementById('pulse-label'),
    syncStatus: document.getElementById('sync-status'),
    categoryTabs: document.getElementById('category-tabs'),
    topicStrip: document.getElementById('topic-strip'),
    savedCount: document.getElementById('saved-count'),
    btnOpenSaved: document.getElementById('btn-open-saved'),
    backdrop: document.getElementById('backdrop'),
    modal: document.getElementById('reader-modal'),
    modalBadges: document.getElementById('modal-badges'),
    modalTitle: document.getElementById('modal-title'),
    modalDetails: document.getElementById('modal-details'),
    btnCloseModal: document.getElementById('btn-close-modal'),
    drawer: document.getElementById('saved-drawer'),
    savedListBody: document.getElementById('saved-list-body'),
    btnCloseDrawer: document.getElementById('btn-close-drawer'),
    btnExportMd: document.getElementById('btn-export-md'),
    btnClearSaved: document.getElementById('btn-clear-saved'),
    toast: document.getElementById('toast'),
  };

  const prefersReducedMotion = () =>
    window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  function esc(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function safeUrl(url) {
    if (!url || typeof url !== 'string') return '#';
    const trimmed = url.trim();
    return /^https?:\/\//i.test(trimmed) ? trimmed : '#';
  }

  /* ---------- Entry details (inline expansion + bottom sheet) ---------- */
  const ACCESS_LABEL = {
    open: 'Acceso abierto',
    free: 'Lectura gratuita',
    subscription: 'Puede requerir suscripción',
    unknown: 'Acceso sin verificar',
  };

  const KIND_LABEL = { news: 'Noticia', paper: 'Paper', thesis: 'Tesis', starter: 'Ruta' };

  function tagLinks(item) {
    return (item.tags || [])
      .map((t) => `<button type="button" class="tag-link" data-topic-filter="${esc(t)}" aria-label="Filtrar por ${esc(t)}">${esc(t)}</button>`)
      .join('');
  }

  function cardId(item) {
    return `data-card-id="${esc(item.id)}"`;
  }

  function isExpanded(item) {
    return state.expandedId === item.id;
  }

  function cardClasses(item, base) {
    return `${base} liquid-glass liquid-glass--hover reveal${isExpanded(item) ? ' is-expanded' : ''}`;
  }

  function titleButton(item) {
    return `<button type="button" class="title-btn" data-open-id="${esc(item.id)}" aria-expanded="${isExpanded(item)}">${esc(item.title)}</button>`;
  }

  function expandToggle(item, label) {
    const open = isExpanded(item);
    return (
      `<button type="button" class="text-action expand-toggle" data-open-id="${esc(item.id)}" aria-expanded="${open}">` +
      `${open ? 'Cerrar' : esc(label)} <span class="expand-toggle__icon" aria-hidden="true">→</span></button>`
    );
  }

  function relatedItems(item, limit = 3) {
    const tags = new Set(item.tags || []);
    if (!tags.size) return [];
    const seenTitles = new Set([item.title]);
    const scored = [];
    for (const other of state.itemsById.values()) {
      if (other.id === item.id || seenTitles.has(other.title)) continue;
      const shared = (other.tags || []).filter((t) => tags.has(t)).length;
      if (shared === 0) continue;
      seenTitles.add(other.title);
      const recency = String(other.published || other.edition_date || '');
      scored.push({ other, score: shared + (other.category !== item.category ? 0.25 : 0), recency });
    }
    scored.sort((a, b) => b.score - a.score || b.recency.localeCompare(a.recency));
    return scored.slice(0, limit).map((s) => s.other);
  }

  function itemYear(item) {
    return String(item.year || item.published || item.edition_date || '').slice(0, 4) || 's.f.';
  }

  function citationAPA(item) {
    const authors = item.authors || item.institution || item.source || 'Autor desconocido';
    const id = item.identifier ? ` ${item.identifier}.` : '';
    return `${authors} (${itemYear(item)}). ${item.title}. ${item.institution || item.source || ''}.${id} ${item.url || ''}`.replace(/\s+/g, ' ').trim();
  }

  function citationBibTeX(item) {
    const type = item.category === 'thesis' ? 'phdthesis' : item.category === 'news' ? 'misc' : 'article';
    const firstAuthor = (item.authors || 'anon').split(/[,;&]/)[0].trim().split(/\s+/).pop() || 'anon';
    const key = `${firstAuthor}${itemYear(item)}`.replace(/[^A-Za-z0-9]/g, '').toLowerCase();
    const venueField = item.category === 'thesis' ? 'school' : item.category === 'news' ? 'howpublished' : 'journal';
    const doi = (item.url || '').match(/10\.\d{4,9}\/[^\s]+/);
    const fields = [
      ['title', item.title],
      ['author', (item.authors || '').replace(/,\s*/g, ' and ')],
      [venueField, item.institution || item.source],
      ['year', itemYear(item)],
      doi ? ['doi', doi[0]] : null,
      ['url', item.url],
    ].filter((f) => f && f[1]);
    return `@${type}{${key},\n${fields.map(([k, v]) => `  ${k} = {${String(v).replace(/[{}]/g, '')}}`).join(',\n')}\n}`;
  }

  function isMostlyNonLatin(text) {
    const letters = (text || '').match(/\p{L}/gu) || [];
    if (letters.length < 40) return false;
    const latin = letters.filter((ch) => /\p{Script=Latin}/u.test(ch)).length;
    return latin / letters.length < 0.5;
  }

  function renderDetails(item) {
    const abstract = item.full_abstract || item.summary || '';
    const meta = [
      ['Fuente', item.institution || item.source || 'Archivo abierto'],
      ['Autores', item.authors || 'No especificado'],
      ['Fecha', item.published || item.edition_date || '—'],
    ];
    if (item.identifier) meta.push(['Identificador', item.identifier]);
    if (item.access) meta.push(['Acceso', ACCESS_LABEL[item.access] || ACCESS_LABEL.unknown]);
    if (item.reading_minutes) meta.push(['Lectura', `${item.reading_minutes} min`]);
    if (item.level) meta.push(['Nivel', item.level]);
    if (typeof item.cited_by === 'number' && item.cited_by > 0) meta.push(['Citas', String(item.cited_by)]);

    const related = relatedItems(item);
    const isSaved = state.savedIds.has(item.id);
    const isStarter = item.category === 'starter';
    const isDone = state.completedCurriculum.has(item.id);

    return `
      <div class="details">
        <p class="details__abstract">${esc(abstract)}</p>
        ${isMostlyNonLatin(abstract) ? '<p class="details__lang">Resumen en el idioma original del repositorio.</p>' : ''}
        <dl class="details__meta">
          ${meta.map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join('')}
        </dl>
        ${(item.tags || []).length ? `
          <div>
            <p class="details__section-title">Temas</p>
            <div class="card-tags">${tagLinks(item)}</div>
          </div>` : ''}
        ${related.length ? `
          <div>
            <p class="details__section-title">Relacionado en el archivo</p>
            <ul class="details__related">
              ${related.map((r) => `
                <li><button type="button" class="related-item" data-open-id="${esc(r.id)}">
                  <span class="related-item__kind">${esc(KIND_LABEL[r.category] || r.category)}</span>
                  <span>${esc(r.title)}</span>
                </button></li>`).join('')}
            </ul>
          </div>` : ''}
        <div class="details__actions">
          <a class="btn-modal-solid" href="${esc(safeUrl(item.url))}" target="_blank" rel="noopener noreferrer">Abrir original ↗</a>
          ${item.pdf_url ? `<a class="btn-modal-outline" href="${esc(safeUrl(item.pdf_url))}" target="_blank" rel="noopener noreferrer">PDF</a>` : ''}
          <button type="button" class="btn-modal-outline" data-copy-cite="apa" data-cite-id="${esc(item.id)}">Copiar cita APA</button>
          <button type="button" class="btn-modal-outline" data-copy-cite="bibtex" data-cite-id="${esc(item.id)}">BibTeX</button>
          <button type="button" class="btn-modal-outline" data-save-id="${esc(item.id)}">${isSaved ? '★ En mi lista' : '☆ Guardar'}</button>
          ${isStarter ? `<button type="button" class="btn-modal-outline" data-toggle-done="${esc(item.id)}">${isDone ? '✓ Completada' : 'Marcar leída'}</button>` : ''}
        </div>
      </div>
    `;
  }

  function detailsBlock(item) {
    if (!isExpanded(item)) return '';
    return `<div class="entry-details"><div class="entry-details__inner">${renderDetails(item)}</div></div>`;
  }

  function formatDateLong(isoDate) {
    if (!isoDate || isoDate.length < 10) return isoDate || '';
    const [y, m, d] = isoDate.slice(0, 10).split('-').map(Number);
    const dt = new Date(Date.UTC(y, m - 1, d, 12, 0, 0));
    return new Intl.DateTimeFormat('es-ES', {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
      year: 'numeric',
      timeZone: 'UTC',
    }).format(dt);
  }

  function formatDateShort(isoDate) {
    if (!isoDate || isoDate.length < 10) return isoDate || '';
    const [y, m, d] = isoDate.slice(0, 10).split('-').map(Number);
    const dt = new Date(Date.UTC(y, m - 1, d, 12, 0, 0));
    return new Intl.DateTimeFormat('es-ES', {
      day: '2-digit',
      month: 'short',
      timeZone: 'UTC',
    }).format(dt);
  }

  let toastTimer = null;
  function showToast(msg) {
    els.toast.textContent = msg;
    els.toast.classList.add('is-visible');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => els.toast.classList.remove('is-visible'), 2400);
  }

  function loadStorage() {
    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE_SAVED) || '[]');
      if (Array.isArray(saved)) state.savedIds = new Set(saved);
      const done = JSON.parse(localStorage.getItem(STORAGE_DONE) || '[]');
      if (Array.isArray(done)) state.completedCurriculum = new Set(done);
    } catch (_) {}
  }

  function persistSaved() {
    try { localStorage.setItem(STORAGE_SAVED, JSON.stringify([...state.savedIds])); } catch (_) {}
    updateSavedCounter();
  }

  function persistCompleted() {
    try { localStorage.setItem(STORAGE_DONE, JSON.stringify([...state.completedCurriculum])); } catch (_) {}
  }


  function updateSavedCounter() {
    els.savedCount.textContent = String(state.savedIds.size);
  }

  /* ---------- Motion: Fade-Up, Navbar Scroll, Subtle Parallax & Word Reveal ---------- */
  function setupFadeUp() {
    const nodes = document.querySelectorAll('.fade-up');
    if (prefersReducedMotion() || !('IntersectionObserver' in window)) {
      nodes.forEach((n) => n.classList.add('is-visible'));
      return;
    }
    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-visible');
            io.unobserve(entry.target);
          }
        });
      },
      { rootMargin: '0px 0px -60px 0px', threshold: 0.05 }
    );
    nodes.forEach((n, idx) => {
      n.style.transitionDelay = `${Math.min(idx * 70, 280)}ms`;
      io.observe(n);
    });
  }

  let revealWordSpans = [];
  function setupManifestoWords() {
    const paragraphs = [document.getElementById('manifesto-p1'), document.getElementById('manifesto-p2')].filter(Boolean);
    revealWordSpans = [];

    paragraphs.forEach((p) => {
      const text = p.dataset.revealText || '';
      const keys = new Set(
        (p.dataset.keyWords || '')
          .split(',')
          .map((w) => w.trim().toLowerCase())
          .filter(Boolean)
      );
      const words = text.split(/\s+/).filter(Boolean);
      p.innerHTML = words
        .map((word) => {
          const clean = word.replace(/[.,—–;:!?]/g, '').toLowerCase();
          const isKey = keys.has(clean);
          return `<span class="reveal-word ${isKey ? 'reveal-word--key' : ''}">${esc(word)}</span>`;
        })
        .join(' ');
      revealWordSpans.push(...p.querySelectorAll('.reveal-word'));
    });

    if (prefersReducedMotion()) {
      revealWordSpans.forEach((s) => { s.style.opacity = '1'; });
    }
  }

  function updateScrollEffects() {
    const y = window.scrollY || 0;
    els.navbar.classList.toggle('is-scrolled', y > 24);

    if (!prefersReducedMotion() && els.heroArtworkWrap && window.innerWidth >= 768) {
      const offset = Math.min(y * 0.18, 120);
      els.heroArtworkWrap.style.transform = `translate3d(-50%, ${offset}px, 0)`;
    } else if (els.heroArtworkWrap) {
      els.heroArtworkWrap.style.transform = 'translateX(-50%)';
    }

    if (!prefersReducedMotion() && revealWordSpans.length) {
      const section = document.getElementById('filosofia');
      if (section) {
        const rect = section.getBoundingClientRect();
        const vh = window.innerHeight || 800;
        const start = vh * 0.9;
        const end = vh * 0.45;
        const progress = Math.max(0, Math.min(1, (start - rect.top) / (start - end)));
        const total = revealWordSpans.length;
        revealWordSpans.forEach((span, idx) => {
          const threshold = idx / total;
          const local = Math.max(0, Math.min(1, (progress - threshold * 0.85) / 0.18));
          span.style.opacity = String((0.32 + local * 0.68).toFixed(2));
        });
      }
    }
  }

  /* ---------- Data & Indexing ---------- */
  async function loadData() {
    if (window.__BIOPULSE_DATA__) return window.__BIOPULSE_DATA__;
    const resp = await fetch('./data/archive.json', { cache: 'no-cache' });
    if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
    return resp.json();
  }

  function indexAllItems(archive) {
    state.itemsById.clear();
    for (const ed of archive.editions || []) {
      for (const item of ed.items || []) {
        state.itemsById.set(item.id, { ...item, edition_date: ed.date });
      }
    }
    for (const c of archive.curriculum || []) {
      if (!state.itemsById.has(c.id)) {
        state.itemsById.set(c.id, {
          ...c,
          category: 'starter',
          category_label: `Ruta Into BioTech · ${c.level || 'Inicial'}`,
          full_abstract: c.summary,
          published: String(c.year || ''),
          access: c.access || 'unknown',
          open_access: c.access === 'open',
        });
      }
    }
  }

  function getActiveItemsPool() {
    const editions = state.archive?.editions || [];
    if (state.selectedDate === '__ALL__') {
      const seen = new Set();
      const merged = [];
      for (const ed of editions) {
        for (const item of ed.items || []) {
          const key = item.url || item.id;
          if (!seen.has(key)) {
            seen.add(key);
            merged.push({ ...item, edition_date: ed.date });
          }
        }
      }
      return merged;
    }
    const ed = editions.find((e) => e.date === state.selectedDate) || editions[0];
    return ed ? (ed.items || []).map((item) => ({ ...item, edition_date: ed.date })) : [];
  }

  function filterItems(pool) {
    const q = state.query.trim().toLowerCase();
    return pool.filter((item) => {
      if (state.category !== 'all' && state.category !== 'curriculum') {
        if (item.category !== state.category) return false;
      }
      if (state.topic && !(item.tags || []).includes(state.topic)) return false;
      if (q) {
        const hay = [item.title, item.summary, item.authors, item.source, item.institution, (item.tags || []).join(' ')]
          .filter(Boolean)
          .join(' ')
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }

  /* ---------- Render UI ---------- */
  function renderPulse() {
    const editions = state.archive?.editions || [];
    const editionSet = new Set(editions.map((e) => e.date));
    const latestStr = state.archive?.meta?.latest_date || editions[0]?.date;
    if (!latestStr) return;

    const totalEd = state.archive?.meta?.total_editions || editions.length;
    const totalItems = state.archive?.meta?.total_items || 0;
    els.syncStatus.textContent = `${totalEd} ediciones · ${totalItems} documentos abiertos · 11:23 UTC`;
    els.pulseLabel.textContent = `Últimos 14 días · ${totalEd} ${totalEd === 1 ? 'edición' : 'ediciones'}`;

    const [y, m, d] = latestStr.split('-').map(Number);
    const anchor = new Date(Date.UTC(y, m - 1, d, 12, 0, 0));

    const cells = [];
    for (let i = 13; i >= 0; i--) {
      const dt = new Date(anchor.getTime() - i * 86400000);
      const iso = dt.toISOString().slice(0, 10);
      const hasEdition = editionSet.has(iso);
      const isSelected = state.selectedDate === iso;
      cells.push(
        `<button type="button" class="pulse-cell ${hasEdition ? 'active' : ''} ${isSelected ? 'selected' : ''}" ` +
        `data-pulse-date="${iso}" ${hasEdition ? '' : 'disabled'} ` +
        `title="${hasEdition ? `Ver edición ${iso}` : `Sin edición (${iso})`}" ` +
        `aria-label="${hasEdition ? `Edición ${iso}` : `Sin edición ${iso}`}"></button>`
      );
    }
    els.pulseCells.innerHTML = cells.join('');
  }

  function renderDateSelect() {
    const editions = state.archive?.editions || [];
    const latestDate = editions[0]?.date;
    const options = editions.map((ed) => {
      const label = ed.date === latestDate ? `${formatDateShort(ed.date)} · Última` : formatDateShort(ed.date);
      return `<option value="${esc(ed.date)}" ${state.selectedDate === ed.date ? 'selected' : ''}>${esc(label)}</option>`;
    });
    options.push(`<option value="__ALL__" ${state.selectedDate === '__ALL__' ? 'selected' : ''}>Archivo completo (${editions.length})</option>`);
    els.dateSelect.innerHTML = options.join('');
  }

  function renderCountsAndTopics(pool) {
    document.getElementById('count-all').textContent = String(pool.length);
    document.getElementById('count-news').textContent = String(pool.filter((i) => i.category === 'news').length);
    document.getElementById('count-paper').textContent = String(pool.filter((i) => i.category === 'paper').length);
    document.getElementById('count-thesis').textContent = String(pool.filter((i) => i.category === 'thesis').length);
    document.getElementById('count-curriculum').textContent = String((state.archive?.curriculum || []).length);

    if (state.category === 'curriculum') {
      els.topicStrip.innerHTML = queryChip();
      return;
    }

    const tagMap = new Map();
    for (const item of pool) {
      for (const tag of item.tags || []) {
        tagMap.set(tag, (tagMap.get(tag) || 0) + 1);
      }
    }
    const sortedTags = [...tagMap.entries()].sort((a, b) => b[1] - a[1]);
    const TOP = 5;
    let visible = state.topicsExpanded ? sortedTags : sortedTags.slice(0, TOP);
    if (state.topic && !visible.some(([t]) => t === state.topic)) {
      const activeEntry = sortedTags.find(([t]) => t === state.topic);
      if (activeEntry) visible = [...visible, activeEntry];
    }
    const hidden = sortedTags.length - visible.length;

    els.topicStrip.innerHTML = [
      queryChip(),
      `<span class="topic-label">Temas</span>`,
      `<button type="button" class="topic-chip ${!state.topic ? 'is-active' : ''}" data-topic="">Todos</button>`,
      ...visible.map(([tag, count]) => {
        const active = state.topic === tag;
        return `<button type="button" class="topic-chip ${active ? 'is-active' : ''}" data-topic="${esc(tag)}" aria-pressed="${active}">${esc(tag)} <span class="tab-count">${count}</span></button>`;
      }),
      hidden > 0
        ? `<button type="button" class="topic-chip topic-chip--more" data-topics-more="true">+${hidden} temas</button>`
        : sortedTags.length > TOP
          ? `<button type="button" class="topic-chip topic-chip--more" data-topics-more="true">Menos</button>`
          : '',
    ].join('');
  }

  function queryChip() {
    const q = state.query.trim();
    if (!q) return '';
    return `<button type="button" class="query-chip" data-clear-query="true" aria-label="Quitar búsqueda ${esc(q)}">Buscando: “${esc(q)}” <span aria-hidden="true">×</span></button>`;
  }

  function renderSaveButton(id) {
    const isSaved = state.savedIds.has(id);
    return (
      `<button type="button" class="mini-btn ${isSaved ? 'is-saved' : ''}" data-save-id="${esc(id)}" aria-label="${isSaved ? 'Quitar de mi lista' : 'Guardar en mi lista'}">` +
      `${isSaved ? '★ Guardado' : '☆ Guardar'}</button>`
    );
  }

  function renderEntryCard(item) {
    const tagsHtml = tagLinks(item);
    const dateLabel = item.published || item.edition_date || '';
    const extraId = item.identifier ? ` · ${item.identifier}` : '';

    return `
      <article class="${cardClasses(item, 'entry-card')}" data-glass ${cardId(item)}>
        <div class="card-kicker">
          <span class="cat-badge">${esc(item.category_label || item.category)}</span>
          <span class="card-date">${esc(dateLabel)}</span>
        </div>
        <h4 class="entry-card__title">${titleButton(item)}</h4>
        <div class="card-source">${esc(item.source || '')}${esc(extraId)}</div>
        ${isExpanded(item) ? '' : `<p class="entry-card__summary">${esc(item.summary || '')}</p>`}
        ${isExpanded(item) ? '' : `<div class="card-tags">${tagsHtml}</div>`}
        ${detailsBlock(item)}
        <div class="card-footer">
          ${expandToggle(item, 'Leer más')}
          <div class="card-actions">
            ${renderSaveButton(item.id)}
            <a class="mini-btn" href="${esc(safeUrl(item.url))}" target="_blank" rel="noopener noreferrer">Fuente ↗</a>
          </div>
        </div>
      </article>
    `;
  }

  function renderEntryRow(item) {
    const dateLabel = item.published || item.edition_date || '';
    const extraId = item.identifier ? ` · ${item.identifier}` : '';
    return `
      <article class="entry-row reveal${isExpanded(item) ? ' is-expanded' : ''}" ${cardId(item)}>
        <div class="entry-row__head">
          <span class="cat-badge">${esc(item.category_label || item.category)}</span>
          <span class="card-date">${esc(dateLabel)}</span>
        </div>
        <h4 class="entry-row__title">${titleButton(item)}</h4>
        <div class="card-source">${esc(item.source || '')}${esc(extraId)}</div>
        ${isExpanded(item) ? '' : `<p class="entry-row__summary">${esc(item.summary || '')}</p>`}
        ${detailsBlock(item)}
        <div class="entry-row__actions">
          ${expandToggle(item, 'Leer más')}
          <div class="card-actions">
            ${renderSaveButton(item.id)}
            <a class="mini-btn" href="${esc(safeUrl(item.url))}" target="_blank" rel="noopener noreferrer">Fuente ↗</a>
          </div>
        </div>
      </article>
    `;
  }

  function renderEditionView(pool) {
    const filtered = filterItems(pool);
    const isSingleEdition = state.selectedDate !== '__ALL__';
    const currentEdition = (state.archive?.editions || []).find((e) => e.date === state.selectedDate);
    const isUnfilteredFullEdition =
      isSingleEdition && state.category === 'all' && !state.topic && !state.query.trim();

    const headingText = isSingleEdition
      ? `Edición del ${formatDateLong(state.selectedDate)}`
      : `Archivo completo (${(state.archive?.editions || []).length} ediciones)`;

    const focusMeta = currentEdition && isSingleEdition
      ? `Foco: ${currentEdition.focus_topic} · ${filtered.length} recursos`
      : `${filtered.length} recursos`;

    if (filtered.length === 0) {
      els.appRoot.innerHTML = `
        <div class="edition-bar-meta">
          <h3>${esc(headingText)}</h3>
          <span>${esc(focusMeta)}</span>
        </div>
        <div class="empty-state">
          <h4>Sin resultados para este filtro</h4>
          <p>Prueba limpiar la búsqueda o cambiar de tema o fecha.</p>
          <button type="button" class="btn-modal-outline" id="btn-reset-filters">Restablecer filtros</button>
        </div>
      `;
      const resetBtn = document.getElementById('btn-reset-filters');
      if (resetBtn) {
        resetBtn.addEventListener('click', () => {
          state.topic = null;
          state.query = '';
          state.category = 'all';
          if (els.heroSearchInput) els.heroSearchInput.value = '';
          syncNavAndTabs();
          render();
        });
      }
      return;
    }

    let html = `
      <div class="edition-bar-meta">
        <h3>${esc(headingText)}</h3>
        <span>${esc(focusMeta)}</span>
      </div>
    `;

    let remaining = filtered;

    if (isUnfilteredFullEdition) {
      const lead = filtered.find((i) => i.category === 'news') || filtered[0];
      const thesisPick = filtered.find((i) => i.category === 'thesis');
      const starterPick = filtered.find((i) => i.category === 'starter');
      const usedIds = new Set([lead?.id, thesisPick?.id, starterPick?.id].filter(Boolean));
      remaining = filtered.filter((i) => !usedIds.has(i.id));

      // Cover: the news photo when there is one, otherwise an illustration of
      // the item's topic (assets/topics/), and the hero art as a last resort.
      const topicSrc = topicArt(lead, currentEdition?.focus_topic);
      const chain = [lead.image ? safeUrl(lead.image) : null, topicSrc, LOCAL_ART].filter(Boolean);
      const mediaBlock = `<div class="lead-card__media${lead.image ? '' : ' is-fallback'}" data-fallbacks="${esc(chain.slice(1).join('|'))}"><img src="${esc(chain[0])}" alt="${lead.image ? esc(lead.title) : ''}" loading="lazy" /></div>`;

      html += `
        <section class="featured-grid" aria-label="Destacados del día">
          <article class="${cardClasses(lead, 'lead-card')}" data-glass ${cardId(lead)}>
            ${mediaBlock}
            <div class="lead-card__body">
              <div class="card-kicker">
                <span class="cat-badge cat-badge--emphasis">${esc(lead.category_label)} · Portada</span>
                <span class="card-date">${esc(lead.published || lead.edition_date)}</span>
              </div>
              <h3 class="lead-card__title">${titleButton(lead)}</h3>
              <div class="card-source">${esc(lead.source)} · ${esc(lead.authors)}</div>
              ${isExpanded(lead) ? '' : `<p class="lead-card__summary">${esc(lead.summary)}</p>`}
              ${isExpanded(lead) ? '' : `<div class="card-tags">${tagLinks(lead)}</div>`}
              ${detailsBlock(lead)}
              <div class="card-footer">
                ${expandToggle(lead, 'Leer más')}
                <div class="card-actions">
                  ${renderSaveButton(lead.id)}
                  <a class="mini-btn" href="${esc(safeUrl(lead.url))}" target="_blank" rel="noopener noreferrer">Artículo ↗</a>
                </div>
              </div>
            </div>
          </article>

          <div class="featured-side">
            ${thesisPick ? `
              <article class="${cardClasses(thesisPick, 'spotlight-card')}" data-glass ${cardId(thesisPick)}>
                <div class="card-kicker">
                  <span class="cat-badge cat-badge--emphasis">Tesis Destacada</span>
                  <span class="card-date">${esc(thesisPick.published || '')}</span>
                </div>
                <h3 class="spotlight-card__title">${titleButton(thesisPick)}</h3>
                <div class="card-source">${esc(thesisPick.institution || thesisPick.source)}</div>
                ${isExpanded(thesisPick) ? '' : `<p class="spotlight-card__desc">${esc(thesisPick.summary)}</p>`}
                ${detailsBlock(thesisPick)}
                <div class="card-footer">
                  ${expandToggle(thesisPick, 'Explorar tesis')}
                  <div class="card-actions">${renderSaveButton(thesisPick.id)}</div>
                </div>
              </article>
            ` : ''}

            ${starterPick ? `
              <article class="${cardClasses(starterPick, 'spotlight-card')}" data-glass ${cardId(starterPick)}>
                <div class="card-kicker">
                  <span class="cat-badge">${esc(starterPick.category_label)}</span>
                  <span class="card-date">${esc(starterPick.reading_minutes || 15)} min</span>
                </div>
                <h3 class="spotlight-card__title">${titleButton(starterPick)}</h3>
                <div class="card-source">${esc(starterPick.track || starterPick.source)}</div>
                ${isExpanded(starterPick) ? '' : `<p class="spotlight-card__desc">${esc(starterPick.summary)}</p>`}
                ${detailsBlock(starterPick)}
                <div class="card-footer">
                  ${expandToggle(starterPick, 'Empezar lectura')}
                  <button type="button" class="mini-btn" data-jump-curriculum="true">Ver ruta (12)</button>
                </div>
              </article>
            ` : ''}
          </div>
        </section>
      `;
    }

    if (remaining.length > 0) {
      const label = isUnfilteredFullEdition
        ? 'Papers, preprints, noticias y tesis de esta edición'
        : 'Resultados';
      html += `
        <div class="feed-divider">
          <h3>${esc(label)}</h3>
          <span>${remaining.length} ${remaining.length === 1 ? 'documento' : 'documentos'}</span>
        </div>
      `;
      const papers = remaining.filter((i) => i.category === 'paper');
      const others = remaining.filter((i) => i.category !== 'paper');
      if (others.length) {
        html += `<section class="cards-grid" aria-label="${esc(label)}">${others.map(renderEntryCard).join('')}</section>`;
      }
      if (papers.length) {
        html += `
          <section class="paper-list liquid-glass" data-glass aria-label="Papers y preprints">
            <h4 class="paper-list__title">Papers &amp; preprints <span>${papers.length}</span></h4>
            ${papers.map(renderEntryRow).join('')}
          </section>
        `;
      }
    }

    els.appRoot.innerHTML = html;
  }

  function renderCurriculumView() {
    const curriculum = state.archive?.curriculum || [];
    const q = state.query.trim().toLowerCase();
    const doneCount = curriculum.filter((c) => state.completedCurriculum.has(c.id)).length;
    const pct = curriculum.length ? Math.round((doneCount / curriculum.length) * 100) : 0;

    const filtered = curriculum.filter((c) => {
      if (state.curriculumLevel !== 'all' && c.level !== state.curriculumLevel) return false;
      if (q) {
        const hay = `${c.title} ${c.track} ${c.summary} ${(c.tags || []).join(' ')}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    const levels = ['all', 'Inicial', 'Intermedio', 'Avanzado'];
    const levelPills = levels
      .map((lvl) => {
        const label = lvl === 'all' ? 'Todos los niveles' : lvl;
        const active = state.curriculumLevel === lvl;
        return `<button type="button" class="topic-chip ${active ? 'is-active' : ''}" data-curr-level="${esc(lvl)}">${esc(label)}</button>`;
      })
      .join('');

    const cards = filtered
      .map((c, idx) => {
        const isDone = state.completedCurriculum.has(c.id);
        const item = state.itemsById.get(c.id) || { ...c, category: 'starter' };
        return `
          <article class="${cardClasses(item, `entry-card curriculum-card${isDone ? ' is-completed' : ''}`)}" data-glass ${cardId(item)}>
            <div class="card-kicker">
              <span class="cat-badge">${esc(c.track)} · ${esc(c.level)}</span>
              <span class="card-date">#${String(idx + 1).padStart(2, '0')} · ${esc(c.reading_minutes || 15)} min</span>
            </div>
            <h4 class="entry-card__title">${titleButton(item)}</h4>
            <div class="card-source">${esc(c.authors)} · ${esc(c.source)} (${esc(c.year)}) · <span class="access-label access-label--${esc(c.access || 'unknown')}">${esc(ACCESS_LABEL[c.access] || ACCESS_LABEL.unknown)}</span></div>
            ${isExpanded(item) ? '' : `<p class="entry-card__summary">${esc(c.summary)}</p>`}
            ${detailsBlock(item)}
            <div class="card-footer">
              ${expandToggle(item, 'Leer más')}
              <div class="card-actions">
                <button type="button" class="mini-btn ${isDone ? 'is-saved' : ''}" data-toggle-done="${esc(c.id)}">
                  ${isDone ? '✓ Leída' : 'Marcar leída'}
                </button>
                ${renderSaveButton(c.id)}
                <a class="mini-btn" href="${esc(safeUrl(c.url))}" target="_blank" rel="noopener noreferrer">Abrir ↗</a>
              </div>
            </div>
          </article>
        `;
      })
      .join('');

    els.appRoot.innerHTML = `
      <section class="curriculum-banner liquid-glass" data-glass aria-label="Ruta Into BioTech">
        <div>
          <h2>Ruta <em>Into BioTech</em> — Lecturas Esenciales</h2>
          <p>
            Doce lecturas verificadas —revisiones, hardware abierto y guías regulatorias— para construir bases sólidas en bioelectrónica. Cada una indica si es de acceso abierto, de lectura gratuita o si puede requerir suscripción.
          </p>
        </div>
        <div class="progress-box">
          <div class="progress-box__top">
            <span>Tu progreso</span>
            <strong>${doneCount} / ${curriculum.length} (${pct}%)</strong>
          </div>
          <div class="progress-track" role="progressbar" aria-valuenow="${pct}" aria-valuemin="0" aria-valuemax="100">
            <div class="progress-fill" style="width: ${pct}%"></div>
          </div>
        </div>
      </section>

      <div class="level-filters">${levelPills}</div>

      <section class="cards-grid" aria-label="Lecturas recomendadas">
        ${cards || '<div class="empty-state"><h4>Sin lecturas en este nivel</h4></div>'}
      </section>
    `;
  }

  function openReaderModal(id) {
    const item = state.itemsById.get(id);
    if (!item) return;

    els.modalBadges.innerHTML = `<span class="cat-badge cat-badge--emphasis">${esc(item.category_label || item.category)}</span>`;
    els.modalTitle.textContent = item.title;
    els.modalDetails.innerHTML = renderDetails(item);
    els.modal.scrollTop = 0;

    els.backdrop.classList.add('is-open');
    els.modal.classList.add('is-open');
    els.modal.setAttribute('aria-hidden', 'false');
    els.drawer.classList.remove('is-open');
    els.drawer.setAttribute('aria-hidden', 'true');
  }

  function refreshModalIfOpen() {
    if (!els.modal.classList.contains('is-open')) return;
    const btn = els.modalDetails.querySelector('[data-cite-id]');
    if (btn) els.modalDetails.innerHTML = renderDetails(state.itemsById.get(btn.dataset.citeId));
  }

  /* ---------- Expand / collapse with a view transition ---------- */
  const isCompactViewport = () => window.matchMedia('(max-width: 680px)').matches;

  function vtName(el) {
    return `vt-${(el.dataset.cardId || '').replace(/[^a-zA-Z0-9_-]/g, '-')}`;
  }

  function nameCards(on) {
    els.appRoot.querySelectorAll('[data-card-id]').forEach((el) => {
      el.style.viewTransitionName = on ? vtName(el) : '';
    });
  }

  function withTransition(update) {
    if (!document.startViewTransition || prefersReducedMotion()) {
      update();
      return Promise.resolve();
    }
    nameCards(true);
    const vt = document.startViewTransition(() => {
      update();
      nameCards(true);
    });
    return vt.finished.finally(() => nameCards(false));
  }

  function findCard(id) {
    return [...els.appRoot.querySelectorAll('[data-card-id]')].find((el) => el.dataset.cardId === id) || null;
  }

  function openEntry(id) {
    const card = findCard(id);
    if (!card || isCompactViewport()) {
      openReaderModal(id);
      return;
    }
    const next = state.expandedId === id ? null : id;
    withTransition(() => {
      state.expandedId = next;
      render();
    }).then(() => {
      const el = next && findCard(next);
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const navH = 84;
      if (rect.top < navH || rect.top > window.innerHeight * 0.6) {
        window.scrollTo({ top: window.scrollY + rect.top - navH - 12, behavior: prefersReducedMotion() ? 'auto' : 'smooth' });
      }
    });
  }

  /* ---------- Motion: staggered card reveal ---------- */
  let revealObserver = null;
  function setupReveal() {
    const cards = [...els.appRoot.querySelectorAll('.reveal')];
    const fresh = [];
    cards.forEach((el) => {
      if (state.revealedIds.has(el.dataset.cardId) || prefersReducedMotion() || !('IntersectionObserver' in window)) {
        el.classList.add('is-visible');
        state.revealedIds.add(el.dataset.cardId);
      } else {
        fresh.push(el);
      }
    });
    if (!fresh.length) return;
    if (revealObserver) revealObserver.disconnect();
    let batch = 0;
    let batchTimer = null;
    revealObserver = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;
          const el = entry.target;
          el.style.setProperty('--reveal-delay', `${Math.min(batch * 70, 420)}ms`);
          batch += 1;
          el.classList.add('is-visible');
          state.revealedIds.add(el.dataset.cardId);
          revealObserver.unobserve(el);
        });
        clearTimeout(batchTimer);
        batchTimer = setTimeout(() => { batch = 0; }, 120);
      },
      { rootMargin: '0px 0px -40px 0px', threshold: 0.08 }
    );
    fresh.forEach((el) => revealObserver.observe(el));
  }

  const LOCAL_ART = './assets/hero-biotech.webp';
  const TOPIC_ART = {
    'BCI / Neurotech': 'bci',
    Biosensores: 'biosensores',
    Wearables: 'wearables',
    'Implantes & IC': 'implantes',
    'Bioseñales & IA': 'biosenales',
    Microfluídica: 'microfluidica',
    Bioelectrónica: 'bioelectronica',
  };

  function topicArt(item, focus) {
    const tag = (item.tags || []).find((t) => TOPIC_ART[t]) || (TOPIC_ART[focus] ? focus : null);
    return tag ? `./assets/topics/${TOPIC_ART[tag]}.svg` : null;
  }

  function guardImages() {
    els.appRoot.querySelectorAll('.lead-card__media img').forEach((img) => {
      const media = img.closest('.lead-card__media');
      const fail = () => {
        const queue = (media?.dataset.fallbacks || '').split('|').filter(Boolean);
        const next = queue.shift();
        if (!media || !next) {
          media?.classList.add('is-broken');
          return;
        }
        media.dataset.fallbacks = queue.join('|');
        media.classList.add('is-fallback');
        img.alt = '';
        img.src = next;
      };
      img.addEventListener('error', fail);
      if (img.complete && img.naturalWidth === 0) fail();
    });
  }

  function copyText(text, okMsg) {
    if (!navigator.clipboard) {
      showToast('No se pudo copiar automáticamente');
      return;
    }
    navigator.clipboard.writeText(text).then(
      () => showToast(okMsg),
      () => showToast('No se pudo copiar automáticamente')
    );
  }

  function renderSavedDrawer() {
    const saved = [...state.savedIds].map((id) => state.itemsById.get(id)).filter(Boolean);
    if (saved.length === 0) {
      els.savedListBody.innerHTML = `
        <div class="empty-state">
          <h4>Tu lista está vacía</h4>
          <p>Guarda noticias, preprints o tesis con <strong>☆ Guardar</strong> para revisarlos luego o exportarlos a Markdown.</p>
        </div>
      `;
      return;
    }

    els.savedListBody.innerHTML = saved
      .map(
        (item) => `
          <div class="saved-item">
            <div class="card-kicker">
              <span class="cat-badge">${esc(item.category_label || item.category)}</span>
              <button type="button" class="mini-btn" data-save-id="${esc(item.id)}">Quitar</button>
            </div>
            <h4 class="saved-item__title"><button type="button" class="title-btn" data-open-id="${esc(item.id)}">${esc(item.title)}</button></h4>
            <div class="card-source">${esc(item.source || '')}</div>
            <a class="text-action" href="${esc(safeUrl(item.url))}" target="_blank" rel="noopener noreferrer">Abrir enlace ↗</a>
          </div>
        `
      )
      .join('');
  }

  function openSavedDrawer() {
    renderSavedDrawer();
    els.backdrop.classList.add('is-open');
    els.drawer.classList.add('is-open');
    els.drawer.setAttribute('aria-hidden', 'false');
    els.modal.classList.remove('is-open');
  }

  function closeOverlays() {
    els.backdrop.classList.remove('is-open');
    els.modal.classList.remove('is-open');
    els.modal.setAttribute('aria-hidden', 'true');
    els.drawer.classList.remove('is-open');
    els.drawer.setAttribute('aria-hidden', 'true');
  }

  function syncNavAndTabs() {
    els.categoryTabs.querySelectorAll('.cat-tab').forEach((btn) => {
      const active = btn.dataset.cat === state.category;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-selected', String(active));
    });
    document.querySelectorAll('[data-nav-cat]').forEach((btn) => {
      btn.classList.toggle('is-active', btn.dataset.navCat === state.category);
    });
  }

  function jumpToCategory(cat) {
    state.category = cat;
    state.topic = null;
    syncNavAndTabs();
    render();
    const target = document.getElementById('edicion');
    if (target) target.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  function render() {
    if (!state.archive) return;
    renderPulse();
    renderDateSelect();
    const pool = getActiveItemsPool();
    renderCountsAndTopics(pool);

    if (state.category === 'curriculum') {
      renderCurriculumView();
    } else {
      renderEditionView(pool);
    }
    setupReveal();
    guardImages();
  }

  function bindEvents() {

    els.btnOpenSaved.addEventListener('click', openSavedDrawer);
    els.btnCloseModal.addEventListener('click', closeOverlays);
    els.btnCloseDrawer.addEventListener('click', closeOverlays);
    els.backdrop.addEventListener('click', closeOverlays);

    if (els.heroSearchForm) {
      els.heroSearchForm.addEventListener('submit', (e) => {
        e.preventDefault();
        const val = (els.heroSearchInput?.value || '').trim();
        state.query = val;
        state.expandedId = null;
        if (val) {
          state.selectedDate = '__ALL__';
          if (state.category === 'curriculum') {
            state.category = 'all';
            syncNavAndTabs();
          }
        }
        render();
        const target = document.getElementById('edicion');
        if (target) target.scrollIntoView({ behavior: 'smooth', block: 'start' });
      });
    }

    if (els.btnClosingArchive) {
      els.btnClosingArchive.addEventListener('click', () => {
        state.selectedDate = '__ALL__';
        jumpToCategory('all');
      });
    }
    if (els.btnClosingCurriculum) {
      els.btnClosingCurriculum.addEventListener('click', () => jumpToCategory('curriculum'));
    }

    document.querySelectorAll('[data-nav-cat]').forEach((btn) => {
      btn.addEventListener('click', () => jumpToCategory(btn.dataset.navCat));
    });

    els.dateSelect.addEventListener('change', () => {
      state.selectedDate = els.dateSelect.value;
      state.expandedId = null;
      state.topic = null;
      if (state.category === 'curriculum') {
        state.category = 'all';
        syncNavAndTabs();
      }
      render();
    });

    els.pulseCells.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-pulse-date]');
      if (!btn || btn.disabled) return;
      state.selectedDate = btn.dataset.pulseDate;
      state.topic = null;
      if (state.category === 'curriculum') {
        state.category = 'all';
        syncNavAndTabs();
      }
      render();
    });

    els.categoryTabs.addEventListener('click', (e) => {
      const btn = e.target.closest('.cat-tab');
      if (!btn) return;
      state.category = btn.dataset.cat;
      state.topic = null;
      syncNavAndTabs();
      render();
    });

    els.topicStrip.addEventListener('click', (e) => {
      if (e.target.closest('[data-topics-more]')) {
        state.topicsExpanded = !state.topicsExpanded;
        render();
        return;
      }
      if (e.target.closest('[data-clear-query]')) {
        state.query = '';
        if (els.heroSearchInput) els.heroSearchInput.value = '';
        render();
        return;
      }
      const btn = e.target.closest('[data-topic]');
      if (!btn) return;
      state.topic = btn.dataset.topic || null;
      render();
    });

    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        const overlayOpen = els.modal.classList.contains('is-open') || els.drawer.classList.contains('is-open');
        if (overlayOpen) closeOverlays();
        else if (state.expandedId) openEntry(state.expandedId);
      } else if (
        e.key === '/' &&
        !/^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement?.tagName || '') &&
        !e.metaKey &&
        !e.ctrlKey &&
        els.heroSearchInput
      ) {
        // Single search: "/" brings the reader back to the hero search box.
        e.preventDefault();
        els.heroSearchInput.scrollIntoView({ behavior: prefersReducedMotion() ? 'auto' : 'smooth', block: 'center' });
        els.heroSearchInput.focus({ preventScroll: true });
        els.heroSearchInput.select();
      }
    });

    let scrollTicking = false;
    window.addEventListener(
      'scroll',
      () => {
        if (!scrollTicking) {
          scrollTicking = true;
          requestAnimationFrame(() => {
            updateScrollEffects();
            scrollTicking = false;
          });
        }
      },
      { passive: true }
    );

    document.addEventListener('click', (e) => {
      const openEl = e.target.closest('[data-open-id]');
      if (openEl) {
        if (openEl.closest('#reader-modal, #saved-drawer')) openReaderModal(openEl.dataset.openId);
        else openEntry(openEl.dataset.openId);
        return;
      }

      const topicEl = e.target.closest('[data-topic-filter]');
      if (topicEl) {
        state.topic = topicEl.dataset.topicFilter;
        state.expandedId = null;
        if (state.category === 'curriculum') state.category = 'all';
        closeOverlays();
        syncNavAndTabs();
        render();
        document.getElementById('edicion')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
        showToast(`Filtrando por ${state.topic}`);
        return;
      }

      const citeEl = e.target.closest('[data-copy-cite]');
      if (citeEl) {
        const item = state.itemsById.get(citeEl.dataset.citeId);
        if (!item) return;
        if (citeEl.dataset.copyCite === 'bibtex') copyText(citationBibTeX(item), 'BibTeX copiado');
        else copyText(citationAPA(item), 'Cita APA copiada');
        return;
      }

      const saveEl = e.target.closest('[data-save-id]');
      if (saveEl) {
        const id = saveEl.dataset.saveId;
        if (state.savedIds.has(id)) {
          state.savedIds.delete(id);
          showToast('Eliminado de tu lista');
        } else {
          state.savedIds.add(id);
          showToast('Guardado en tu lista');
        }
        persistSaved();
        if (els.drawer.classList.contains('is-open')) renderSavedDrawer();
        refreshModalIfOpen();
        render();
        return;
      }

      const doneEl = e.target.closest('[data-toggle-done]');
      if (doneEl) {
        const id = doneEl.dataset.toggleDone;
        if (state.completedCurriculum.has(id)) {
          state.completedCurriculum.delete(id);
        } else {
          state.completedCurriculum.add(id);
          showToast('Lectura marcada como completada');
        }
        persistCompleted();
        refreshModalIfOpen();
        render();
        return;
      }

      const lvlEl = e.target.closest('[data-curr-level]');
      if (lvlEl) {
        state.curriculumLevel = lvlEl.dataset.currLevel;
        render();
        return;
      }

      const jumpEl = e.target.closest('[data-jump-curriculum]');
      if (jumpEl) {
        jumpToCategory('curriculum');
      }
    });

    els.appRoot.addEventListener('pointermove', (e) => {
      const card = e.target.closest('.liquid-glass--hover');
      if (!card) return;
      const rect = card.getBoundingClientRect();
      card.style.setProperty('--mx', `${e.clientX - rect.left}px`);
      card.style.setProperty('--my', `${e.clientY - rect.top}px`);
    }, { passive: true });

    els.btnExportMd.addEventListener('click', () => {
      const saved = [...state.savedIds].map((id) => state.itemsById.get(id)).filter(Boolean);
      if (!saved.length) {
        showToast('No hay elementos guardados para exportar');
        return;
      }
      const md = [
        '# Mi Lista de Lectura — BioPulse Diario',
        '',
        ...saved.map(
          (i) => `- **[${i.title}](${i.url})** — *${i.source || i.category_label}* (${i.published || 'reciente'})`
        ),
      ].join('\n');
      navigator.clipboard?.writeText(md).then(
        () => showToast('Lista copiada en Markdown'),
        () => showToast('No se pudo copiar al portapapeles')
      );
    });

    els.btnClearSaved.addEventListener('click', () => {
      if (!state.savedIds.size) return;
      state.savedIds.clear();
      persistSaved();
      renderSavedDrawer();
      render();
      showToast('Lista vaciada');
    });
  }

  async function init() {
    loadStorage();
    updateSavedCounter();
    setupManifestoWords();
    setupFadeUp();
    bindEvents();
    updateScrollEffects();

    try {
      const data = await loadData();
      state.archive = data;
      indexAllItems(data);
      state.selectedDate = data.editions?.[0]?.date || '__ALL__';
      render();
    } catch (err) {
      els.appRoot.innerHTML = `
        <div class="empty-state">
          <h4>No se pudo cargar <code>data/archive.json</code></h4>
          <p>Ábrelo desde GitHub Pages o con un servidor local (<code>python3 -m http.server</code>).</p>
          <p style="font-family: var(--font-mono); font-size: 0.78rem; opacity: 0.75;">${esc(err.message)}</p>
        </div>
      `;
    }
  }

  init();
})();
