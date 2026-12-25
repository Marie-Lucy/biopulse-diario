(() => {
  'use strict';

  const STORAGE_SAVED = 'biopulse_saved_items_v1';
  const STORAGE_DONE = 'biopulse_curriculum_done_v1';
  const STORAGE_READ = 'biopulse_read_items_v1';
  const STORAGE_NOTES = 'biopulse_notes_v1';
  const STORAGE_TYPO = 'biopulse_reader_typo_v1';
  const STORAGE_LANG = 'biopulse_lang_v1';

  const { UI, TOPIC_EN, LANG_NAMES } = window.BioPulseI18n;

  function initialLang() {
    try {
      const qs = new URLSearchParams(window.location.search).get('lang');
      if (qs === 'en' || qs === 'es') return qs;
      const saved = localStorage.getItem(STORAGE_LANG);
      if (saved === 'en' || saved === 'es') return saved;
    } catch (_) {}
    return 'es';
  }

  const state = {
    lang: initialLang(),
    showOriginalAll: false,
    originalIds: new Set(),
    meta: null,
    indexEditions: [], // [{ date, month, focus_topic, counts }]
    editionsByDate: new Map(), // date -> full edition object
    loadedMonths: new Set(),
    monthPromises: new Map(),
    curriculum: [],
    curriculumLoaded: false,
    curriculumPromise: null,
    selectedDate: null,
    category: 'all',
    topic: null,
    query: '',
    curriculumLevel: 'all',
    savedIds: new Set(),
    readIds: new Set(),
    notes: {},
    editorialTypo: false,
    completedCurriculum: new Set(),
    itemsById: new Map(),
    visibleOrder: [], // ordered item IDs in current view for modal Prev/Next
    topicsExpanded: false,
    revealedIds: new Set(),
    activeModalId: null,
  };

  const els = {
    navbar: document.getElementById('navbar'),
    langSwitch: document.getElementById('lang-switch'),
    savedLabel: document.getElementById('saved-label'),
    heroTitle: document.getElementById('hero-title'),
    heroSubtitle: document.getElementById('hero-subtitle'),
    heroSearchForm: document.getElementById('hero-search-form'),
    heroSearchInput: document.getElementById('hero-search-input'),
    heroSearchBtn: document.getElementById('hero-search-btn'),
    explorerKicker: document.getElementById('explorer-kicker'),
    explorerTitle: document.getElementById('explorer-title'),
    manifestoKicker: document.getElementById('manifesto-kicker'),
    manifestoP1: document.getElementById('manifesto-p1'),
    manifestoP2: document.getElementById('manifesto-p2'),
    ctaTitle: document.getElementById('cta-title'),
    ctaSubtitle: document.getElementById('cta-subtitle'),
    btnClosingCurriculum: document.getElementById('btn-closing-curriculum'),
    btnClosingArchive: document.getElementById('btn-closing-archive'),
    footerCopy: document.getElementById('footer-copy'),
    footerRss: document.getElementById('footer-rss'),
    drawerTitle: document.getElementById('drawer-title'),
    appRoot: document.getElementById('app-root'),
    dateSelect: document.getElementById('date-select'),
    pulseCells: document.getElementById('pulse-cells'),
    pulseLabel: document.getElementById('pulse-label'),
    syncStatus: document.getElementById('sync-status'),
    categoryTabs: document.getElementById('category-tabs'),
    topicStrip: document.getElementById('topic-strip'),
    signalStrip: document.getElementById('signal-strip'),
    savedCount: document.getElementById('saved-count'),
    btnOpenSaved: document.getElementById('btn-open-saved'),
    backdrop: document.getElementById('backdrop'),
    modal: document.getElementById('reader-modal'),
    modalProgressBar: document.getElementById('modal-progress-bar'),
    btnModalTypo: document.getElementById('btn-modal-typo'),
    modalBadges: document.getElementById('modal-badges'),
    modalMedia: document.getElementById('modal-media'),
    modalTitle: document.getElementById('modal-title'),
    modalDetails: document.getElementById('modal-details'),
    modalNav: document.getElementById('modal-nav'),
    btnModalPrev: document.getElementById('btn-modal-prev'),
    btnModalNext: document.getElementById('btn-modal-next'),
    modalPos: document.getElementById('modal-pos'),
    btnCloseModal: document.getElementById('btn-close-modal'),
    drawer: document.getElementById('saved-drawer'),
    savedListBody: document.getElementById('saved-list-body'),
    btnCloseDrawer: document.getElementById('btn-close-drawer'),
    btnExportMd: document.getElementById('btn-export-md'),
    btnClearSaved: document.getElementById('btn-clear-saved'),
    toast: document.getElementById('toast'),
  };

  const t = () => UI[state.lang] || UI.es;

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

  function topicLabel(tag) {
    if (state.lang === 'en') return TOPIC_EN[tag] || tag;
    return tag;
  }

  function langDisplayName(code) {
    const clean = String(code || 'en').split('-')[0].toLowerCase();
    return (LANG_NAMES[state.lang] && LANG_NAMES[state.lang][clean]) || clean.toUpperCase();
  }

  function categoryLabelFor(item) {
    const L = t();
    if (item.category === 'news') return L.catLabels.news;
    if (item.category === 'thesis') return L.catLabels.thesis;
    if (item.category === 'starter') {
      const lvl = L.levels[item.level] || item.level || L.levels.Inicial;
      return L.catLabels.starter(lvl);
    }
    if ((item.id || '').startsWith('arxiv-')) return L.catLabels.arxiv;
    if ((item.id || '').startsWith('epmc-')) return L.catLabels.epmc;
    return item.category_label || L.kind[item.category] || item.category;
  }

  function sourceFor(item) {
    if (state.lang === 'en') return item.source_en || item.institution || item.source || '';
    return item.institution || item.source || '';
  }

  function trackFor(item) {
    if (state.lang === 'en') return item.track_en || item.track || '';
    return item.track || '';
  }

  function isShowingOriginal(id) {
    return state.showOriginalAll ? !state.originalIds.has(id) : state.originalIds.has(id);
  }

  function resolveItemText(item) {
    const lang = state.lang;
    const origLang = String(item.original_lang || 'en').split('-')[0].toLowerCase();
    const tr = item.i18n && item.i18n[lang];
    const hasDistinctTranslation = Boolean(
      tr &&
      tr.title &&
      (tr.translated !== false || origLang !== lang) &&
      (tr.title !== item.title || (tr.full_abstract || tr.summary) !== (item.full_abstract || item.summary))
    );
    const showingOriginal = hasDistinctTranslation && isShowingOriginal(item.id);

    if (!showingOriginal && tr && tr.title) {
      return {
        title: tr.title,
        summary: tr.summary || item.summary || '',
        full_abstract: tr.full_abstract || tr.summary || item.full_abstract || item.summary || '',
        origLang,
        showingOriginal: false,
        canToggleOriginal: hasDistinctTranslation,
      };
    }
    return {
      title: item.title || '',
      summary: item.summary || '',
      full_abstract: item.full_abstract || item.summary || '',
      origLang,
      showingOriginal: hasDistinctTranslation,
      canToggleOriginal: hasDistinctTranslation,
    };
  }

  /* ---------- Deep-Linking (?edition=YYYY-MM-DD&item=id&lang=es|en) ---------- */
  function syncUrlParams(itemId = null) {
    try {
      const url = new URL(window.location.href);
      if (state.selectedDate && state.selectedDate !== '__ALL__') {
        url.searchParams.set('edition', state.selectedDate);
      } else {
        url.searchParams.delete('edition');
      }
      if (itemId) url.searchParams.set('item', itemId);
      else url.searchParams.delete('item');
      window.history.replaceState(null, '', url.toString());
    } catch (_) {}
  }

  function buildDeepLink(item) {
    const url = new URL(window.location.href);
    url.searchParams.set('lang', state.lang);
    const edDate = item.edition_date || (state.selectedDate !== '__ALL__' ? state.selectedDate : state.meta?.latest_date);
    if (edDate) url.searchParams.set('edition', edDate);
    url.searchParams.set('item', item.id);
    return url.toString();
  }

  /* ---------- Static UI Chrome Localization ---------- */
  function applyLanguageChrome() {
    const L = t();
    document.documentElement.lang = state.lang;
    document.title = L.docTitle;

    if (els.langSwitch) {
      els.langSwitch.querySelectorAll('[data-set-lang]').forEach((btn) => {
        const active = btn.dataset.setLang === state.lang;
        btn.classList.toggle('is-active', active);
        btn.setAttribute('aria-pressed', String(active));
      });
    }

    document.querySelectorAll('[data-nav-cat]').forEach((btn) => {
      const cat = btn.dataset.navCat;
      if (L.nav[cat]) btn.textContent = L.nav[cat];
    });

    if (els.categoryTabs) {
      els.categoryTabs.querySelectorAll('.cat-tab').forEach((btn) => {
        const cat = btn.dataset.cat;
        const lbl = btn.querySelector('.cat-tab__label');
        if (lbl && L.tabs[cat]) lbl.textContent = L.tabs[cat];
      });
    }

    if (els.savedLabel) els.savedLabel.textContent = L.savedLabel;
    if (els.heroTitle) els.heroTitle.innerHTML = L.heroTitle;
    if (els.heroSubtitle) els.heroSubtitle.textContent = L.heroSubtitle;
    if (els.heroSearchInput) els.heroSearchInput.placeholder = L.searchPlaceholder;
    if (els.heroSearchBtn) els.heroSearchBtn.textContent = L.searchBtn;
    if (els.explorerKicker) els.explorerKicker.textContent = L.explorerKicker;
    if (els.explorerTitle) els.explorerTitle.innerHTML = L.explorerTitle;
    if (els.manifestoKicker) els.manifestoKicker.textContent = L.manifestoKicker;
    if (els.manifestoP1) {
      els.manifestoP1.dataset.revealText = L.manifestoP1;
      els.manifestoP1.dataset.keyWords = L.manifestoK1;
    }
    if (els.manifestoP2) {
      els.manifestoP2.dataset.revealText = L.manifestoP2;
      els.manifestoP2.dataset.keyWords = L.manifestoK2;
    }
    setupManifestoWords();
    updateScrollEffects();

    if (els.ctaTitle) els.ctaTitle.innerHTML = L.ctaTitle;
    if (els.ctaSubtitle) els.ctaSubtitle.textContent = L.ctaSubtitle;
    if (els.btnClosingCurriculum) els.btnClosingCurriculum.textContent = L.ctaPrimary;
    if (els.btnClosingArchive) els.btnClosingArchive.textContent = L.ctaSecondary;
    if (els.footerCopy) els.footerCopy.textContent = L.footerCopy;
    if (els.footerRss) els.footerRss.textContent = L.rssLabel;
    if (els.drawerTitle) els.drawerTitle.textContent = L.drawerTitle;
    if (els.btnExportMd) els.btnExportMd.textContent = L.exportMd;
    if (els.btnClearSaved) els.btnClearSaved.textContent = L.clearList;
    if (els.btnModalPrev) els.btnModalPrev.textContent = L.modalPrev;
    if (els.btnModalNext) els.btnModalNext.textContent = L.modalNext;
    applyReaderTypo();
  }

  function setLanguage(lang) {
    if (lang !== 'es' && lang !== 'en') return;
    if (state.lang === lang) return;
    state.lang = lang;
    state.originalIds.clear();
    try { localStorage.setItem(STORAGE_LANG, lang); } catch (_) {}
    applyLanguageChrome();
    render();
    if (els.drawer.classList.contains('is-open')) renderSavedDrawer();
    refreshModalIfOpen();
    showToast(t().toasts.langSwitched);
  }

  /* ---------- Entry Helpers & Details ---------- */
  function tagLinks(item) {
    return (item.tags || [])
      .map((tag) => `<button type="button" class="tag-link" data-topic-filter="${esc(tag)}" aria-label="${esc(topicLabel(tag))}">${esc(topicLabel(tag))}</button>`)
      .join('');
  }

  function cardId(item) {
    return `data-card-id="${esc(item.id)}"`;
  }

  function cardClasses(base, item) {
    const readCls = item && state.readIds.has(item.id) ? ' is-read-card' : '';
    return `${base} liquid-glass liquid-glass--hover reveal${readCls}`;
  }

  function titleButton(item, displayTitle) {
    return `<button type="button" class="title-btn" data-open-id="${esc(item.id)}">${esc(displayTitle)}</button>`;
  }

  function openToggle(item, label) {
    return (
      `<button type="button" class="text-action expand-toggle" data-open-id="${esc(item.id)}">` +
      `${esc(label)} <span class="expand-toggle__icon" aria-hidden="true">→</span></button>`
    );
  }

  function readChip(item) {
    if (!state.readIds.has(item.id)) return '';
    return `<span class="read-chip">${esc(t().readBadge)}</span>`;
  }

  function relatedItems(item, limit = 3) {
    const tags = new Set(item.tags || []);
    if (!tags.size) return [];
    const seenTitles = new Set([item.title]);
    const scored = [];
    for (const other of state.itemsById.values()) {
      if (other.id === item.id || seenTitles.has(other.title)) continue;
      const shared = (other.tags || []).filter((tg) => tags.has(tg)).length;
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
    const authors = item.authors || item.institution || item.source || 'Unknown author';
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
    const L = t();
    const resolved = resolveItemText(item);
    const abstract = resolved.full_abstract;
    const meta = [
      [L.metaLabels.source, sourceFor(item) || L.metaLabels.openArchive],
      [L.metaLabels.authors, item.authors || L.metaLabels.unknownAuthor],
      [L.metaLabels.date, item.published || item.edition_date || '—'],
    ];
    if (item.identifier) meta.push([L.metaLabels.id, item.identifier]);
    if (item.access) meta.push([L.metaLabels.access, L.access[item.access] || L.access.unknown]);
    if (item.reading_minutes) meta.push([L.metaLabels.reading, `${item.reading_minutes} min`]);
    if (item.level) meta.push([L.metaLabels.level, L.levels[item.level] || item.level]);
    if (typeof item.cited_by === 'number' && item.cited_by > 0) meta.push([L.metaLabels.citations, String(item.cited_by)]);

    const related = relatedItems(item);
    const isSaved = state.savedIds.has(item.id);
    const isStarter = item.category === 'starter';
    const isDone = state.completedCurriculum.has(item.id);
    const primaryLabel = item.category === 'news' ? L.primaryNewsCta : L.primaryDocCta;

    const origName = langDisplayName(resolved.origLang);
    const translationCard = resolved.canToggleOriginal
      ? `
        <div class="translation-card${resolved.showingOriginal ? ' is-original' : ''}" role="status">
          <div class="translation-card__info">
            <span class="translation-card__dot" aria-hidden="true"></span>
            <span>${esc(resolved.showingOriginal ? L.showingOriginalNotice(origName) : L.translatedNotice(origName))}</span>
          </div>
          <button type="button" class="translation-card__btn" data-toggle-original="${esc(item.id)}">
            ${esc(resolved.showingOriginal ? L.btnViewTranslated : L.btnViewOriginal)}
          </button>
        </div>
      `
      : '';

    return `
      <div class="details">
        ${translationCard}
        <p class="details__abstract">${esc(abstract)}</p>
        ${isMostlyNonLatin(abstract) ? `<p class="details__lang">${esc(L.nonLatinNote)}</p>` : ''}
        <dl class="details__meta">
          ${meta.map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join('')}
        </dl>
        ${(item.tags || []).length ? `
          <div>
            <p class="details__section-title">${esc(L.topicsLabel)}</p>
            <div class="card-tags">${tagLinks(item)}</div>
          </div>` : ''}
        ${related.length ? `
          <div>
            <p class="details__section-title">${esc(L.relatedTitle)}</p>
            <ul class="details__related">
              ${related.map((r) => {
                const rt = resolveItemText(r);
                return `
                  <li><button type="button" class="related-item" data-open-id="${esc(r.id)}">
                    <span class="related-item__kind">${esc(L.kind[r.category] || r.category)}</span>
                    <span>${esc(rt.title)}</span>
                  </button></li>`;
              }).join('')}
            </ul>
          </div>` : ''}
        <div class="reader-note">
          <div class="reader-note__head">
            <label class="reader-note__label" for="reader-note-input">${esc(L.noteLabel)}</label>
            <span id="reader-note-status" class="reader-note__status">${esc(L.noteSaved)}</span>
          </div>
          <input id="reader-note-input" class="reader-note__input" type="text" maxlength="220" autocomplete="off" data-note-id="${esc(item.id)}" value="${esc(state.notes[item.id] || '')}" placeholder="${esc(L.notePlaceholder)}" />
        </div>
        <div class="details__actions">
          <a class="btn-modal-solid" href="${esc(safeUrl(item.url))}" target="_blank" rel="noopener noreferrer">${esc(primaryLabel)}</a>
          ${item.pdf_url ? `<a class="btn-modal-outline" href="${esc(safeUrl(item.pdf_url))}" target="_blank" rel="noopener noreferrer">PDF</a>` : ''}
          <button type="button" class="btn-modal-outline" data-copy-link="${esc(item.id)}">${esc(L.copyLink)}</button>
          <button type="button" class="btn-modal-outline" data-copy-cite="apa" data-cite-id="${esc(item.id)}">${esc(L.copyApa)}</button>
          <button type="button" class="btn-modal-outline" data-copy-cite="bibtex" data-cite-id="${esc(item.id)}">${esc(L.copyBibtex)}</button>
          <button type="button" class="btn-modal-outline" data-save-id="${esc(item.id)}">${esc(isSaved ? L.inMyList : L.save)}</button>
          ${isStarter ? `<button type="button" class="btn-modal-outline" data-toggle-done="${esc(item.id)}">${esc(isDone ? L.markedDoneModal : L.markRead)}</button>` : ''}
        </div>
      </div>
    `;
  }

  function formatDateLong(isoDate) {
    if (!isoDate || isoDate.length < 10) return isoDate || '';
    const [y, m, d] = isoDate.slice(0, 10).split('-').map(Number);
    const dt = new Date(Date.UTC(y, m - 1, d, 12, 0, 0));
    return new Intl.DateTimeFormat(state.lang === 'en' ? 'en-US' : 'es-ES', {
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
    return new Intl.DateTimeFormat(state.lang === 'en' ? 'en-US' : 'es-ES', {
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
      const read = JSON.parse(localStorage.getItem(STORAGE_READ) || '[]');
      if (Array.isArray(read)) state.readIds = new Set(read.slice(-250));
      const notes = JSON.parse(localStorage.getItem(STORAGE_NOTES) || '{}');
      if (notes && typeof notes === 'object' && !Array.isArray(notes)) state.notes = notes;
      state.editorialTypo = localStorage.getItem(STORAGE_TYPO) === 'editorial';
    } catch (_) {}
  }

  function persistSaved() {
    try { localStorage.setItem(STORAGE_SAVED, JSON.stringify([...state.savedIds])); } catch (_) {}
    updateSavedCounter();
  }

  function persistCompleted() {
    try { localStorage.setItem(STORAGE_DONE, JSON.stringify([...state.completedCurriculum])); } catch (_) {}
  }

  function saveNote(id, value) {
    if (!id) return;
    const cleaned = String(value || '').trim();
    if (cleaned) state.notes[id] = cleaned;
    else delete state.notes[id];
    try { localStorage.setItem(STORAGE_NOTES, JSON.stringify(state.notes)); } catch (_) {}
  }

  function applyReaderTypo() {
    const L = t();
    if (els.modal) els.modal.classList.toggle('is-editorial', state.editorialTypo);
    if (els.btnModalTypo) {
      els.btnModalTypo.classList.toggle('is-active', state.editorialTypo);
      els.btnModalTypo.setAttribute('aria-pressed', String(state.editorialTypo));
      els.btnModalTypo.title = state.editorialTypo ? L.typoTitleEditorial : L.typoTitleSans;
    }
  }

  function updateModalProgress() {
    if (!els.modal || !els.modalProgressBar) return;
    const maxScroll = els.modal.scrollHeight - els.modal.clientHeight;
    const pct = maxScroll > 4 ? Math.max(0, Math.min(1, els.modal.scrollTop / maxScroll)) : 0;
    els.modalProgressBar.style.transform = `scaleX(${pct.toFixed(4)})`;
  }

  function renderSignalStrip(items) {
    if (!els.signalStrip) return;
    if (!items || !items.length) {
      els.signalStrip.hidden = true;
      return;
    }
    const L = t();
    const total = items.length;
    const openCount = items.filter((i) => i.open_access || i.access === 'open' || i.access === 'free').length;
    const openPct = Math.round((openCount / total) * 100);

    const tagCounts = new Map();
    for (const it of items) {
      for (const tg of it.tags || []) {
        tagCounts.set(tg, (tagCounts.get(tg) || 0) + 1);
      }
    }
    const topEntry = [...tagCounts.entries()].sort((a, b) => b[1] - a[1])[0];
    const domTopic = topEntry ? topicLabel(topEntry[0]) : topicLabel('Bioelectrónica');
    const domCount = topEntry ? topEntry[1] : total;

    const totalMinutes = items.reduce(
      (sum, it) => sum + (Number(it.reading_minutes) || (it.category === 'news' ? 4 : it.category === 'thesis' ? 10 : 7)),
      0
    );

    els.signalStrip.setAttribute('aria-label', L.signalAria);
    els.signalStrip.hidden = false;
    els.signalStrip.innerHTML = `
      <div class="signal-cell">
        <span class="signal-cell__label"><span class="signal-cell__dot" aria-hidden="true"></span>${esc(L.signalOpenLabel)}</span>
        <strong class="signal-cell__value">${openPct}%</strong>
        <span class="signal-cell__sub">${esc(L.signalOpenSub(openCount, total))}</span>
      </div>
      <div class="signal-cell">
        <span class="signal-cell__label">${esc(L.signalTopicLabel)}</span>
        <strong class="signal-cell__value">${esc(domTopic)}</strong>
        <span class="signal-cell__sub">${esc(L.signalTopicSub(domCount))}</span>
      </div>
      <div class="signal-cell">
        <span class="signal-cell__label">${esc(L.signalTimeLabel)}</span>
        <strong class="signal-cell__value">~${totalMinutes} min</strong>
        <span class="signal-cell__sub">${esc(L.signalTimeSub(total))}</span>
      </div>
    `;
  }

  function markAsRead(id) {
    if (!id || state.readIds.has(id)) return;
    state.readIds.add(id);
    try { localStorage.setItem(STORAGE_READ, JSON.stringify([...state.readIds].slice(-250))); } catch (_) {}
    const card = els.appRoot.querySelector(`[data-card-id="${CSS.escape(id)}"]`);
    if (card) card.classList.add('is-read-card');
  }

  function updateSavedCounter() {
    els.savedCount.textContent = String(state.savedIds.size);
  }

  /* ---------- Motion: Fade-Up, Navbar Scroll & Word Reveal ---------- */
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
      { rootMargin: '0px 0px -40px 0px', threshold: 0.04 }
    );
    nodes.forEach((n, idx) => {
      n.style.transitionDelay = `${Math.min(idx * 65, 240)}ms`;
      io.observe(n);
    });
  }

  let revealWordSpans = [];
  function setupManifestoWords() {
    const paragraphs = [els.manifestoP1, els.manifestoP2].filter(Boolean);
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

    if (!prefersReducedMotion() && revealWordSpans.length) {
      const section = document.getElementById('filosofia');
      if (section) {
        const rect = section.getBoundingClientRect();
        const vh = window.innerHeight || 800;
        if (rect.top < vh * 1.1 && rect.bottom > -120) {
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
  }

  /* ---------- Sharded Fast Data Engine (latest.json + index.json + months/YYYY-MM.json) ---------- */
  function registerEdition(ed) {
    if (!ed || !ed.date) return;
    state.editionsByDate.set(ed.date, ed);
    for (const item of ed.items || []) {
      state.itemsById.set(item.id, { ...item, edition_date: ed.date });
    }
  }

  function registerCurriculum(list) {
    state.curriculum = list || [];
    state.curriculumLoaded = true;
    for (const c of state.curriculum) {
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

  async function ensureCurriculumLoaded() {
    if (state.curriculumLoaded) return state.curriculum;
    if (state.curriculumPromise) return state.curriculumPromise;
    state.curriculumPromise = fetch('./data/starter_curriculum.json')
      .then((r) => (r.ok ? r.json() : []))
      .then((list) => {
        registerCurriculum(list);
        const cc = document.getElementById('count-curriculum');
        if (cc) cc.textContent = String(state.curriculum.length);
        return state.curriculum;
      })
      .catch(() => []);
    return state.curriculumPromise;
  }

  async function ensureMonthLoaded(monthKey) {
    if (!monthKey || state.loadedMonths.has(monthKey)) return;
    if (state.monthPromises.has(monthKey)) return state.monthPromises.get(monthKey);
    const p = fetch(`./data/months/${encodeURIComponent(monthKey)}.json`)
      .then((r) => (r.ok ? r.json() : null))
      .then((payload) => {
        if (payload && Array.isArray(payload.editions)) {
          payload.editions.forEach(registerEdition);
          state.loadedMonths.add(monthKey);
        }
      })
      .catch(() => {})
      .finally(() => state.monthPromises.delete(monthKey));
    state.monthPromises.set(monthKey, p);
    return p;
  }

  async function ensureEditionLoaded(dateStr) {
    if (!dateStr) return;
    if (dateStr === '__ALL__') {
      const months = [...new Set(state.indexEditions.map((e) => e.month).filter(Boolean))];
      await Promise.all(months.map(ensureMonthLoaded));
      return;
    }
    if (state.editionsByDate.has(dateStr)) return;
    const entry = state.indexEditions.find((e) => e.date === dateStr);
    const monthKey = entry?.month || dateStr.slice(0, 7);
    await ensureMonthLoaded(monthKey);
  }

  function getActiveItemsPool() {
    if (state.selectedDate === '__ALL__') {
      const seen = new Set();
      const merged = [];
      const sortedDates = [...state.editionsByDate.keys()].sort().reverse();
      for (const d of sortedDates) {
        const ed = state.editionsByDate.get(d);
        for (const item of ed?.items || []) {
          const key = item.url || item.id;
          if (!seen.has(key)) {
            seen.add(key);
            merged.push({ ...item, edition_date: ed.date });
          }
        }
      }
      return merged;
    }
    const ed = state.editionsByDate.get(state.selectedDate) || state.editionsByDate.values().next().value;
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
        const es = item.i18n?.es || {};
        const en = item.i18n?.en || {};
        const hay = [
          item.title,
          item.summary,
          es.title,
          es.summary,
          en.title,
          en.summary,
          item.authors,
          item.source,
          item.source_en,
          item.institution,
          (item.tags || []).map((tg) => `${tg} ${TOPIC_EN[tg] || ''}`).join(' '),
        ]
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
    const L = t();
    const dates = state.indexEditions.length
      ? state.indexEditions.map((e) => e.date)
      : [...state.editionsByDate.keys()].sort().reverse();
    const editionSet = new Set(dates);
    const latestStr = state.meta?.latest_date || dates[0];
    if (!latestStr) return;

    const totalEd = state.meta?.total_editions || dates.length;
    const totalItems = state.meta?.total_items || 0;
    els.syncStatus.textContent = L.syncLine(totalEd, totalItems);
    els.pulseLabel.textContent = L.pulseLabel(totalEd);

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
        `title="${esc(hasEdition ? L.pulseTitleHas(iso) : L.pulseTitleNo(iso))}" ` +
        `aria-label="${esc(hasEdition ? L.pulseTitleHas(iso) : L.pulseTitleNo(iso))}"></button>`
      );
    }
    els.pulseCells.innerHTML = cells.join('');
  }

  function renderDateSelect() {
    const L = t();
    const entries = state.indexEditions.length
      ? state.indexEditions
      : [...state.editionsByDate.values()].sort((a, b) => b.date.localeCompare(a.date));
    const latestDate = entries[0]?.date;
    const totalEd = state.meta?.total_editions || entries.length;
    const options = entries.map((ed) => {
      const label = ed.date === latestDate ? `${formatDateShort(ed.date)} · ${L.latestSuffix}` : formatDateShort(ed.date);
      return `<option value="${esc(ed.date)}" ${state.selectedDate === ed.date ? 'selected' : ''}>${esc(label)}</option>`;
    });
    options.push(`<option value="__ALL__" ${state.selectedDate === '__ALL__' ? 'selected' : ''}>${esc(L.fullArchive(totalEd))}</option>`);
    els.dateSelect.innerHTML = options.join('');
  }

  function renderCountsAndTopics(pool) {
    const L = t();
    document.getElementById('count-all').textContent = String(pool.length);
    document.getElementById('count-news').textContent = String(pool.filter((i) => i.category === 'news').length);
    document.getElementById('count-paper').textContent = String(pool.filter((i) => i.category === 'paper').length);
    document.getElementById('count-thesis').textContent = String(pool.filter((i) => i.category === 'thesis').length);
    const currLen = state.curriculum.length || state.meta?.curriculum_count || 12;
    document.getElementById('count-curriculum').textContent = String(currLen);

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
    if (state.topic && !visible.some(([tg]) => tg === state.topic)) {
      const activeEntry = sortedTags.find(([tg]) => tg === state.topic);
      if (activeEntry) visible = [...visible, activeEntry];
    }
    const hidden = sortedTags.length - visible.length;

    els.topicStrip.innerHTML = [
      queryChip(),
      `<span class="topic-label">${esc(L.topicsLabel)}</span>`,
      `<button type="button" class="topic-chip ${!state.topic ? 'is-active' : ''}" data-topic="">${esc(L.topicsAll)}</button>`,
      ...visible.map(([tag, count]) => {
        const active = state.topic === tag;
        return `<button type="button" class="topic-chip ${active ? 'is-active' : ''}" data-topic="${esc(tag)}" aria-pressed="${active}">${esc(topicLabel(tag))} <span class="tab-count">${count}</span></button>`;
      }),
      hidden > 0
        ? `<button type="button" class="topic-chip topic-chip--more" data-topics-more="true">${esc(L.topicsMore(hidden))}</button>`
        : sortedTags.length > TOP
          ? `<button type="button" class="topic-chip topic-chip--more" data-topics-more="true">${esc(L.topicsLess)}</button>`
          : '',
    ].join('');
  }

  function queryChip() {
    const q = state.query.trim();
    if (!q) return '';
    return `<button type="button" class="query-chip" data-clear-query="true">${esc(t().searchingChip(q))} <span aria-hidden="true">×</span></button>`;
  }

  function renderSaveButton(id) {
    const L = t();
    const isSaved = state.savedIds.has(id);
    return (
      `<button type="button" class="mini-btn ${isSaved ? 'is-saved' : ''}" data-save-id="${esc(id)}">` +
      `${esc(isSaved ? L.saved : L.save)}</button>`
    );
  }

  function cardOrigTag(resolved) {
    if (!resolved.canToggleOriginal) return '';
    return `<span class="card-lang-tag">${esc(t().cardOrigBadge(resolved.origLang))}</span>`;
  }

  function renderEntryCard(item) {
    const L = t();
    const resolved = resolveItemText(item);
    const tagsHtml = tagLinks(item);
    const dateLabel = item.published || item.edition_date || '';
    const extraId = item.identifier ? ` · ${item.identifier}` : '';
    const readMin = item.reading_minutes ? ` · ${item.reading_minutes} min` : '';

    return `
      <article class="${cardClasses('entry-card', item)}" ${cardId(item)}>
        <div class="card-kicker">
          <span class="cat-badge">${esc(categoryLabelFor(item))}${cardOrigTag(resolved)}${readChip(item)}</span>
          <span class="card-date">${esc(dateLabel)}${esc(readMin)}</span>
        </div>
        <h4 class="entry-card__title">${titleButton(item, resolved.title)}</h4>
        <div class="card-source">${esc(sourceFor(item))}${esc(extraId)}</div>
        <p class="entry-card__summary">${esc(resolved.summary)}</p>
        <div class="card-tags">${tagsHtml}</div>
        <div class="card-footer">
          ${openToggle(item, L.readMore)}
          <div class="card-actions">
            ${renderSaveButton(item.id)}
            <a class="mini-btn" href="${esc(safeUrl(item.url))}" target="_blank" rel="noopener noreferrer">${esc(L.sourceLink)}</a>
          </div>
        </div>
      </article>
    `;
  }

  function renderEntryRow(item) {
    const L = t();
    const resolved = resolveItemText(item);
    const dateLabel = item.published || item.edition_date || '';
    const extraId = item.identifier ? ` · ${item.identifier}` : '';
    const readCls = state.readIds.has(item.id) ? ' is-read-card' : '';
    return `
      <article class="entry-row reveal${readCls}" ${cardId(item)}>
        <div class="entry-row__head">
          <span class="cat-badge">${esc(categoryLabelFor(item))}${cardOrigTag(resolved)}${readChip(item)}</span>
          <span class="card-date">${esc(dateLabel)}</span>
        </div>
        <h4 class="entry-row__title">${titleButton(item, resolved.title)}</h4>
        <div class="card-source">${esc(sourceFor(item))}${esc(extraId)}</div>
        <p class="entry-row__summary">${esc(resolved.summary)}</p>
        <div class="entry-row__actions">
          ${openToggle(item, L.readSummary)}
          <div class="card-actions">
            ${renderSaveButton(item.id)}
            <a class="mini-btn" href="${esc(safeUrl(item.url))}" target="_blank" rel="noopener noreferrer">${esc(L.sourceLink)}</a>
          </div>
        </div>
      </article>
    `;
  }

  function renderEditionView(pool) {
    const L = t();
    const filtered = filterItems(pool);
    renderSignalStrip(filtered);
    const isSingleEdition = state.selectedDate !== '__ALL__';
    const currentEdition = state.editionsByDate.get(state.selectedDate);
    const isUnfilteredFullEdition =
      isSingleEdition && state.category === 'all' && !state.topic && !state.query.trim();

    const totalEdCount = state.meta?.total_editions || state.indexEditions.length || state.editionsByDate.size;
    const headingText = isSingleEdition
      ? L.editionHeading(formatDateLong(state.selectedDate))
      : L.archiveHeading(totalEdCount);

    const focusMeta = currentEdition && isSingleEdition
      ? L.focusMeta(topicLabel(currentEdition.focus_topic), filtered.length)
      : L.countMeta(filtered.length);

    const anyTranslatable = filtered.some((item) => resolveItemText(item).canToggleOriginal);
    const origAllBtn = anyTranslatable
      ? `<button type="button" class="orig-pill-btn ${state.showOriginalAll ? 'is-active' : ''}" data-toggle-original-all="true">${esc(state.showOriginalAll ? L.origToggleAllOn : L.origToggleAllOff)}</button>`
      : '';

    if (filtered.length === 0) {
      state.visibleOrder = [];
      els.appRoot.innerHTML = `
        <div class="edition-bar-meta">
          <h3>${esc(headingText)}</h3>
          <span>${esc(focusMeta)}</span>
        </div>
        <div class="empty-state">
          <h4>${esc(L.emptyFilterTitle)}</h4>
          <p>${esc(L.emptyFilterDesc)}</p>
          <button type="button" class="btn-modal-outline" id="btn-reset-filters">${esc(L.resetFilters)}</button>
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
        <div class="edition-bar-right">
          <span>${esc(focusMeta)}</span>
          ${origAllBtn}
        </div>
      </div>
    `;

    let remaining = filtered;
    const order = [];

    if (isUnfilteredFullEdition) {
      const lead =
        filtered.find((i) => i.category === 'news' && i.image && !/illustration/i.test(i.image)) ||
        filtered.find((i) => i.category === 'news' && i.image) ||
        filtered.find((i) => i.image) ||
        filtered.find((i) => i.category === 'news') ||
        filtered[0];
      const thesisPick = filtered.find((i) => i.category === 'thesis');
      const starterPick = filtered.find((i) => i.category === 'starter');
      const usedIds = new Set([lead?.id, thesisPick?.id, starterPick?.id].filter(Boolean));
      remaining = filtered.filter((i) => !usedIds.has(i.id));

      if (lead) order.push(lead.id);
      if (thesisPick) order.push(thesisPick.id);
      if (starterPick) order.push(starterPick.id);

      const leadText = resolveItemText(lead);
      const thesisText = thesisPick ? resolveItemText(thesisPick) : null;
      const starterText = starterPick ? resolveItemText(starterPick) : null;

      const leadImgUrl = lead?.image ? safeUrl(lead.image) : null;
      const mediaBlock = leadImgUrl && leadImgUrl !== '#'
        ? `<div class="lead-card__media"><img src="${esc(leadImgUrl)}" alt="${esc(leadText.title)}" loading="eager" fetchpriority="high" decoding="async" /></div>`
        : '';

      html += `
        <section class="featured-grid" aria-label="${esc(headingText)}">
          <article class="${cardClasses('lead-card', lead)}" ${cardId(lead)}>
            ${mediaBlock}
            <div class="lead-card__body">
              <div class="card-kicker">
                <span class="cat-badge cat-badge--emphasis">${esc(categoryLabelFor(lead))} · ${esc(L.coverSuffix)}${cardOrigTag(leadText)}${readChip(lead)}</span>
                <span class="card-date">${esc(lead.published || lead.edition_date)}</span>
              </div>
              <h3 class="lead-card__title">${titleButton(lead, leadText.title)}</h3>
              <div class="card-source">${esc(sourceFor(lead))} · ${esc(lead.authors)}</div>
              <p class="lead-card__summary">${esc(leadText.summary)}</p>
              <div class="card-tags">${tagLinks(lead)}</div>
              <div class="card-footer">
                ${openToggle(lead, L.readMore)}
                <div class="card-actions">
                  ${renderSaveButton(lead.id)}
                  <a class="mini-btn" href="${esc(safeUrl(lead.url))}" target="_blank" rel="noopener noreferrer">${esc(L.articleLink)}</a>
                </div>
              </div>
            </div>
          </article>

          <div class="featured-side">
            ${thesisPick ? `
              <article class="${cardClasses('spotlight-card', thesisPick)}" ${cardId(thesisPick)}>
                <div class="card-kicker">
                  <span class="cat-badge cat-badge--emphasis">${esc(L.featuredThesis)}${cardOrigTag(thesisText)}${readChip(thesisPick)}</span>
                  <span class="card-date">${esc(thesisPick.published || '')}</span>
                </div>
                <h3 class="spotlight-card__title">${titleButton(thesisPick, thesisText.title)}</h3>
                <div class="card-source">${esc(sourceFor(thesisPick))}</div>
                <p class="spotlight-card__desc">${esc(thesisText.summary)}</p>
                <div class="card-footer">
                  ${openToggle(thesisPick, L.exploreThesis)}
                  <div class="card-actions">${renderSaveButton(thesisPick.id)}</div>
                </div>
              </article>
            ` : ''}

            ${starterPick ? `
              <article class="${cardClasses('spotlight-card', starterPick)}" ${cardId(starterPick)}>
                <div class="card-kicker">
                  <span class="cat-badge">${esc(categoryLabelFor(starterPick))}${readChip(starterPick)}</span>
                  <span class="card-date">${esc(starterPick.reading_minutes || 15)} min</span>
                </div>
                <h3 class="spotlight-card__title">${titleButton(starterPick, starterText.title)}</h3>
                <div class="card-source">${esc(trackFor(starterPick) || sourceFor(starterPick))}</div>
                <p class="spotlight-card__desc">${esc(starterText.summary)}</p>
                <div class="card-footer">
                  ${openToggle(starterPick, L.startReading)}
                  <button type="button" class="mini-btn" data-jump-curriculum="true">${esc(L.viewPath(12))}</button>
                </div>
              </article>
            ` : ''}
          </div>
        </section>
      `;
    }

    if (remaining.length > 0) {
      const label = isUnfilteredFullEdition ? L.feedRemainingLabel : L.resultsLabel;
      html += `
        <div class="feed-divider">
          <h3>${esc(label)}</h3>
          <span>${esc(L.docsCount(remaining.length))}</span>
        </div>
      `;
      const papers = remaining.filter((i) => i.category === 'paper');
      const others = remaining.filter((i) => i.category !== 'paper');
      others.forEach((i) => order.push(i.id));
      papers.forEach((i) => order.push(i.id));

      if (others.length) {
        html += `<section class="cards-grid" aria-label="${esc(label)}">${others.map(renderEntryCard).join('')}</section>`;
      }
      if (papers.length) {
        html += `
          <section class="paper-list liquid-glass" aria-label="${esc(L.papersListTitle)}">
            <h4 class="paper-list__title">${esc(L.papersListTitle)} <span>${papers.length}</span></h4>
            ${papers.map(renderEntryRow).join('')}
          </section>
        `;
      }
    }

    state.visibleOrder = order;
    els.appRoot.innerHTML = html;
  }

  function renderCurriculumView() {
    const L = t();
    if (!state.curriculumLoaded) {
      renderSignalStrip([]);
      els.appRoot.innerHTML = `<div class="empty-state"><h4>${esc(L.curriculumLoading)}</h4></div>`;
      ensureCurriculumLoaded().then(() => {
        if (state.category === 'curriculum') render();
      });
      return;
    }

    const curriculum = state.curriculum;
    const q = state.query.trim().toLowerCase();
    const doneCount = curriculum.filter((c) => state.completedCurriculum.has(c.id)).length;
    const pct = curriculum.length ? Math.round((doneCount / curriculum.length) * 100) : 0;

    const filtered = curriculum.filter((c) => {
      if (state.curriculumLevel !== 'all' && c.level !== state.curriculumLevel) return false;
      if (q) {
        const es = c.i18n?.es || {};
        const en = c.i18n?.en || {};
        const hay = `${c.title} ${es.title || ''} ${en.title || ''} ${c.track} ${c.track_en || ''} ${c.summary} ${en.summary || ''} ${(c.tags || []).join(' ')}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    renderSignalStrip(filtered);
    state.visibleOrder = filtered.map((c) => c.id);

    const levels = ['all', 'Inicial', 'Intermedio', 'Avanzado'];
    const levelPills = levels
      .map((lvl) => {
        const label = lvl === 'all' ? L.allLevels : (L.levels[lvl] || lvl);
        const active = state.curriculumLevel === lvl;
        return `<button type="button" class="topic-chip ${active ? 'is-active' : ''}" data-curr-level="${esc(lvl)}">${esc(label)}</button>`;
      })
      .join('');

    const cards = filtered
      .map((c, idx) => {
        const isDone = state.completedCurriculum.has(c.id);
        const item = state.itemsById.get(c.id) || { ...c, category: 'starter' };
        const resolved = resolveItemText(item);
        const lvlLabel = L.levels[c.level] || c.level;
        return `
          <article class="${cardClasses(`entry-card curriculum-card${isDone ? ' is-completed' : ''}`, item)}" ${cardId(item)}>
            <div class="card-kicker">
              <span class="cat-badge">${esc(trackFor(c))} · ${esc(lvlLabel)}${readChip(item)}</span>
              <span class="card-date">#${String(idx + 1).padStart(2, '0')} · ${esc(c.reading_minutes || 15)} min</span>
            </div>
            <h4 class="entry-card__title">${titleButton(item, resolved.title)}</h4>
            <div class="card-source">${esc(c.authors)} · ${esc(sourceFor(c))} (${esc(c.year)}) · <span class="access-label access-label--${esc(c.access || 'unknown')}">${esc(L.access[c.access] || L.access.unknown)}</span></div>
            <p class="entry-card__summary">${esc(resolved.summary)}</p>
            <div class="card-footer">
              ${openToggle(item, L.readMore)}
              <div class="card-actions">
                <button type="button" class="mini-btn ${isDone ? 'is-saved' : ''}" data-toggle-done="${esc(c.id)}">
                  ${esc(isDone ? L.markedRead : L.markRead)}
                </button>
                ${renderSaveButton(c.id)}
                <a class="mini-btn" href="${esc(safeUrl(c.url))}" target="_blank" rel="noopener noreferrer">${esc(L.openLink)}</a>
              </div>
            </div>
          </article>
        `;
      })
      .join('');

    els.appRoot.innerHTML = `
      <section class="curriculum-banner liquid-glass" aria-label="Into BioTech">
        <div>
          <h2>${L.curriculumTitle}</h2>
          <p>${esc(L.curriculumDesc)}</p>
        </div>
        <div class="progress-box">
          <div class="progress-box__top">
            <span>${esc(L.yourProgress)}</span>
            <strong>${doneCount} / ${curriculum.length} (${pct}%)</strong>
          </div>
          <div class="progress-track" role="progressbar" aria-valuenow="${pct}" aria-valuemin="0" aria-valuemax="100">
            <div class="progress-fill" style="width: ${pct}%"></div>
          </div>
        </div>
      </section>

      <div class="level-filters">${levelPills}</div>

      <section class="cards-grid" aria-label="${esc(L.nav.curriculum)}">
        ${cards || `<div class="empty-state"><h4>${esc(L.noLevelReadings)}</h4></div>`}
      </section>
    `;
  }

  /* ---------- Unified Pop-Up Reader Modal + Prev/Next Navigation ---------- */
  function updateModalNav(id) {
    if (!els.modalNav) return;
    const idx = state.visibleOrder.indexOf(id);
    if (idx === -1 || state.visibleOrder.length <= 1) {
      els.modalNav.hidden = true;
      return;
    }
    els.modalNav.hidden = false;
    if (els.btnModalPrev) els.btnModalPrev.disabled = idx <= 0;
    if (els.btnModalNext) els.btnModalNext.disabled = idx >= state.visibleOrder.length - 1;
    if (els.modalPos) els.modalPos.textContent = t().modalPos(idx + 1, state.visibleOrder.length);
  }

  function stepModal(delta) {
    if (!state.activeModalId || !els.modal.classList.contains('is-open')) return;
    const idx = state.visibleOrder.indexOf(state.activeModalId);
    if (idx === -1) return;
    const nextIdx = idx + delta;
    if (nextIdx >= 0 && nextIdx < state.visibleOrder.length) {
      openReaderModal(state.visibleOrder[nextIdx]);
    }
  }

  function openReaderModal(id) {
    const item = state.itemsById.get(id);
    if (!item) return;

    state.activeModalId = id;
    markAsRead(id);
    syncUrlParams(id);

    const resolved = resolveItemText(item);
    const dateLabel = item.published || item.edition_date || '';
    els.modalBadges.innerHTML =
      `<div class="reader-modal__meta-top">` +
      `<span class="cat-badge cat-badge--emphasis">${esc(categoryLabelFor(item))}</span>` +
      (dateLabel ? `<span class="card-date">${esc(dateLabel)}</span>` : '') +
      `</div>`;

    if (els.modalMedia) {
      const imgUrl = item.image ? safeUrl(item.image) : null;
      if (imgUrl && imgUrl !== '#') {
        els.modalMedia.hidden = false;
        els.modalMedia.innerHTML = `<img src="${esc(imgUrl)}" alt="${esc(resolved.title)}" decoding="async" />`;
        const img = els.modalMedia.querySelector('img');
        if (img) {
          img.addEventListener('error', () => {
            els.modalMedia.hidden = true;
            els.modalMedia.innerHTML = '';
          }, { once: true });
        }
      } else {
        els.modalMedia.hidden = true;
        els.modalMedia.innerHTML = '';
      }
    }

    els.modalTitle.textContent = resolved.title;
    els.modalDetails.innerHTML = renderDetails(item);
    updateModalNav(id);
    applyReaderTypo();
    els.modal.scrollTop = 0;
    if (els.modalProgressBar) els.modalProgressBar.style.transform = 'scaleX(0)';

    document.body.classList.add('has-overlay');
    els.backdrop.classList.add('is-open');
    els.modal.classList.add('is-open');
    els.modal.setAttribute('aria-hidden', 'false');
    els.drawer.classList.remove('is-open');
    els.drawer.setAttribute('aria-hidden', 'true');
    requestAnimationFrame(updateModalProgress);

    if (window.LiquidGlass?.refresh) {
      window.LiquidGlass.refresh(els.modal);
    }
  }

  function refreshModalIfOpen() {
    if (!els.modal.classList.contains('is-open') || !state.activeModalId) return;
    const item = state.itemsById.get(state.activeModalId);
    if (!item) return;
    const resolved = resolveItemText(item);
    const dateLabel = item.published || item.edition_date || '';
    els.modalBadges.innerHTML =
      `<div class="reader-modal__meta-top">` +
      `<span class="cat-badge cat-badge--emphasis">${esc(categoryLabelFor(item))}</span>` +
      (dateLabel ? `<span class="card-date">${esc(dateLabel)}</span>` : '') +
      `</div>`;
    els.modalTitle.textContent = resolved.title;
    els.modalDetails.innerHTML = renderDetails(item);
    updateModalNav(state.activeModalId);
    requestAnimationFrame(updateModalProgress);
  }

  /* ---------- Motion: fast staggered card reveal ---------- */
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
          el.style.setProperty('--reveal-delay', `${Math.min(batch * 45, 220)}ms`);
          batch += 1;
          el.classList.add('is-visible');
          state.revealedIds.add(el.dataset.cardId);
          revealObserver.unobserve(el);
        });
        clearTimeout(batchTimer);
        batchTimer = setTimeout(() => { batch = 0; }, 100);
      },
      { rootMargin: '100px 0px 80px 0px', threshold: 0.01 }
    );
    fresh.forEach((el) => revealObserver.observe(el));
  }

  function guardImages() {
    els.appRoot.querySelectorAll('.lead-card__media img').forEach((img) => {
      const media = img.closest('.lead-card__media');
      const ok = () => { media?.classList.add('is-loaded'); };
      const fail = () => { media?.classList.add('is-broken'); };
      if (img.complete) {
        if (img.naturalWidth > 0) ok();
        else fail();
      } else {
        img.addEventListener('load', ok, { once: true });
        img.addEventListener('error', fail, { once: true });
      }
    });
  }

  function copyText(text, okMsg) {
    if (!navigator.clipboard) {
      showToast(t().toasts.copyErr);
      return;
    }
    navigator.clipboard.writeText(text).then(
      () => showToast(okMsg),
      () => showToast(t().toasts.copyErr)
    );
  }

  function renderSavedDrawer() {
    const L = t();
    const saved = [...state.savedIds].map((id) => state.itemsById.get(id)).filter(Boolean);
    if (saved.length === 0) {
      els.savedListBody.innerHTML = `
        <div class="empty-state">
          <h4>${esc(L.drawerEmptyTitle)}</h4>
          <p>${L.drawerEmptyDesc}</p>
        </div>
      `;
      return;
    }

    els.savedListBody.innerHTML = saved
      .map((item) => {
        const resolved = resolveItemText(item);
        const note = (state.notes[item.id] || '').trim();
        return `
          <div class="saved-item">
            <div class="card-kicker">
              <span class="cat-badge">${esc(categoryLabelFor(item))}</span>
              <button type="button" class="mini-btn" data-save-id="${esc(item.id)}">${esc(L.drawerRemove)}</button>
            </div>
            <h4 class="saved-item__title"><button type="button" class="title-btn" data-open-id="${esc(item.id)}">${esc(resolved.title)}</button></h4>
            <div class="card-source">${esc(sourceFor(item))}</div>
            ${note ? `<p class="saved-item__note">${esc(note)}</p>` : ''}
            <a class="text-action" href="${esc(safeUrl(item.url))}" target="_blank" rel="noopener noreferrer">${esc(L.drawerOpenLink)}</a>
          </div>
        `;
      })
      .join('');
  }

  function openSavedDrawer() {
    renderSavedDrawer();
    document.body.classList.add('has-overlay');
    els.backdrop.classList.add('is-open');
    els.drawer.classList.add('is-open');
    els.drawer.setAttribute('aria-hidden', 'false');
    els.modal.classList.remove('is-open');
    els.modal.setAttribute('aria-hidden', 'true');
  }

  function closeOverlays() {
    state.activeModalId = null;
    syncUrlParams(null);
    document.body.classList.remove('has-overlay');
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
    if (target) target.scrollIntoView({ behavior: prefersReducedMotion() ? 'auto' : 'smooth', block: 'start' });
  }

  function render() {
    if (!state.editionsByDate.size) return;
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
    window.dispatchEvent(new Event('biopulse:rendered'));
  }

  function bindEvents() {
    if (els.langSwitch) {
      els.langSwitch.addEventListener('click', (e) => {
        const btn = e.target.closest('[data-set-lang]');
        if (!btn) return;
        setLanguage(btn.dataset.setLang);
      });
    }

    els.btnOpenSaved.addEventListener('click', openSavedDrawer);
    els.btnCloseModal.addEventListener('click', closeOverlays);
    els.btnCloseDrawer.addEventListener('click', closeOverlays);
    els.backdrop.addEventListener('click', closeOverlays);
    if (els.btnModalPrev) els.btnModalPrev.addEventListener('click', () => stepModal(-1));
    if (els.btnModalNext) els.btnModalNext.addEventListener('click', () => stepModal(1));
    if (els.modal) els.modal.addEventListener('scroll', updateModalProgress, { passive: true });
    if (els.btnModalTypo) {
      els.btnModalTypo.addEventListener('click', () => {
        state.editorialTypo = !state.editorialTypo;
        try { localStorage.setItem(STORAGE_TYPO, state.editorialTypo ? 'editorial' : 'sans'); } catch (_) {}
        applyReaderTypo();
        requestAnimationFrame(updateModalProgress);
        showToast(state.editorialTypo ? t().typoToastEditorial : t().typoToastSans);
      });
    }
    let noteStatusTimer = null;
    if (els.modalDetails) {
      els.modalDetails.addEventListener('input', (e) => {
        const input = e.target.closest('[data-note-id]');
        if (!input) return;
        saveNote(input.dataset.noteId, input.value);
        const statusEl = document.getElementById('reader-note-status');
        if (statusEl) {
          statusEl.classList.add('is-visible');
          clearTimeout(noteStatusTimer);
          noteStatusTimer = setTimeout(() => statusEl.classList.remove('is-visible'), 1500);
        }
        if (els.drawer.classList.contains('is-open')) renderSavedDrawer();
      });
    }

    if (els.heroSearchForm) {
      els.heroSearchForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const val = (els.heroSearchInput?.value || '').trim();
        state.query = val;
        if (val) {
          state.selectedDate = '__ALL__';
          if (state.category === 'curriculum') {
            state.category = 'all';
            syncNavAndTabs();
          }
          await ensureEditionLoaded('__ALL__');
        }
        render();
        const target = document.getElementById('edicion');
        if (target) target.scrollIntoView({ behavior: prefersReducedMotion() ? 'auto' : 'smooth', block: 'start' });
      });
    }

    if (els.btnClosingArchive) {
      els.btnClosingArchive.addEventListener('click', async () => {
        await ensureEditionLoaded('__ALL__');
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

    els.dateSelect.addEventListener('change', async () => {
      state.selectedDate = els.dateSelect.value;
      state.topic = null;
      if (state.category === 'curriculum') {
        state.category = 'all';
        syncNavAndTabs();
      }
      await ensureEditionLoaded(state.selectedDate);
      syncUrlParams(null);
      render();
    });

    els.pulseCells.addEventListener('click', async (e) => {
      const btn = e.target.closest('[data-pulse-date]');
      if (!btn || btn.disabled) return;
      state.selectedDate = btn.dataset.pulseDate;
      state.topic = null;
      if (state.category === 'curriculum') {
        state.category = 'all';
        syncNavAndTabs();
      }
      await ensureEditionLoaded(state.selectedDate);
      syncUrlParams(null);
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
      const modalOpen = els.modal.classList.contains('is-open');
      const inField = /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement?.tagName || '');
      if (e.key === 'Escape') {
        if (modalOpen || els.drawer.classList.contains('is-open')) {
          closeOverlays();
        }
      } else if (modalOpen && !inField && e.key === 'ArrowLeft') {
        e.preventDefault();
        stepModal(-1);
      } else if (modalOpen && !inField && e.key === 'ArrowRight') {
        e.preventDefault();
        stepModal(1);
      } else if (
        e.key === '/' &&
        !inField &&
        !e.metaKey &&
        !e.ctrlKey &&
        els.heroSearchInput
      ) {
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
      const toggleOrigAll = e.target.closest('[data-toggle-original-all]');
      if (toggleOrigAll) {
        state.showOriginalAll = !state.showOriginalAll;
        state.originalIds.clear();
        render();
        refreshModalIfOpen();
        showToast(state.showOriginalAll ? t().toasts.origOn : t().toasts.origOff);
        return;
      }

      const toggleOrig = e.target.closest('[data-toggle-original]');
      if (toggleOrig) {
        const id = toggleOrig.dataset.toggleOriginal;
        if (state.originalIds.has(id)) state.originalIds.delete(id);
        else state.originalIds.add(id);
        refreshModalIfOpen();
        render();
        return;
      }

      const copyLinkEl = e.target.closest('[data-copy-link]');
      if (copyLinkEl) {
        const item = state.itemsById.get(copyLinkEl.dataset.copyLink);
        if (item) copyText(buildDeepLink(item), t().toasts.linkCopied);
        return;
      }

      const openEl = e.target.closest('[data-open-id]');
      if (openEl) {
        openReaderModal(openEl.dataset.openId);
        return;
      }

      const topicEl = e.target.closest('[data-topic-filter]');
      if (topicEl) {
        state.topic = topicEl.dataset.topicFilter;
        if (state.category === 'curriculum') state.category = 'all';
        closeOverlays();
        syncNavAndTabs();
        render();
        document.getElementById('edicion')?.scrollIntoView({ behavior: prefersReducedMotion() ? 'auto' : 'smooth', block: 'start' });
        showToast(t().toasts.filtering(topicLabel(state.topic)));
        return;
      }

      const citeEl = e.target.closest('[data-copy-cite]');
      if (citeEl) {
        const item = state.itemsById.get(citeEl.dataset.citeId);
        if (!item) return;
        if (citeEl.dataset.copyCite === 'bibtex') copyText(citationBibTeX(item), t().toasts.bibtex);
        else copyText(citationAPA(item), t().toasts.apa);
        return;
      }

      const saveEl = e.target.closest('[data-save-id]');
      if (saveEl) {
        const id = saveEl.dataset.saveId;
        if (state.savedIds.has(id)) {
          state.savedIds.delete(id);
          showToast(t().toasts.savedRemove);
        } else {
          state.savedIds.add(id);
          showToast(t().toasts.savedAdd);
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
          showToast(t().toasts.done);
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
        return;
      }

      if (!e.target.closest('a, button, input, select')) {
        const card = e.target.closest('[data-card-id]');
        if (card && card.dataset.cardId) {
          openReaderModal(card.dataset.cardId);
        }
      }
    });

    let sheenRaf = 0;
    let sheenEvent = null;
    els.appRoot.addEventListener('pointermove', (e) => {
      sheenEvent = e;
      if (sheenRaf) return;
      sheenRaf = requestAnimationFrame(() => {
        sheenRaf = 0;
        const ev = sheenEvent;
        if (!ev) return;
        const card = ev.target?.closest?.('.liquid-glass--hover');
        if (!card) return;
        const rect = card.getBoundingClientRect();
        card.style.setProperty('--mx', `${(ev.clientX - rect.left).toFixed(0)}px`);
        card.style.setProperty('--my', `${(ev.clientY - rect.top).toFixed(0)}px`);
      });
    }, { passive: true });

    els.btnExportMd.addEventListener('click', () => {
      const L = t();
      const saved = [...state.savedIds].map((id) => state.itemsById.get(id)).filter(Boolean);
      if (!saved.length) {
        showToast(L.toasts.mdEmpty);
        return;
      }
      const md = [
        `# ${L.drawerTitle} — BioPulse`,
        '',
        ...saved.map((i) => {
          const rt = resolveItemText(i);
          const note = (state.notes[i.id] || '').trim();
          const line = `- **[${rt.title}](${i.url})** — *${sourceFor(i) || categoryLabelFor(i)}* (${i.published || ''})`;
          return note ? `${line}\n  > ${L.noteExportPrefix}: ${note}` : line;
        }),
      ].join('\n');
      copyText(md, L.toasts.mdOk);
    });

    els.btnClearSaved.addEventListener('click', () => {
      if (!state.savedIds.size) return;
      state.savedIds.clear();
      persistSaved();
      renderSavedDrawer();
      render();
      showToast(t().toasts.cleared);
    });
  }

  async function init() {
    loadStorage();
    updateSavedCounter();
    applyLanguageChrome();
    setupFadeUp();
    bindEvents();
    updateScrollEffects();

    const params = new URLSearchParams(window.location.search);
    const wantedEdition = params.get('edition');
    const wantedItem = params.get('item');

    try {
      // Stage 1: instant tiny fetch (latest.json + index.json in parallel, ~40 KB total!)
      const [latestRes, indexRes] = await Promise.all([
        fetch('./data/latest.json').then((r) => (r.ok ? r.json() : null)).catch(() => null),
        fetch('./data/index.json').then((r) => (r.ok ? r.json() : null)).catch(() => null),
      ]);

      if (indexRes && Array.isArray(indexRes.editions)) {
        state.indexEditions = indexRes.editions;
        state.meta = indexRes.meta || latestRes?.meta || {};
      }
      if (latestRes && latestRes.edition) {
        state.meta = state.meta || latestRes.meta || {};
        registerEdition(latestRes.edition);
        state.selectedDate = latestRes.edition.date;
      } else {
        // Fallback to archive.json if sharded files unavailable
        const arch = await fetch('./data/archive.json').then((r) => {
          if (!r.ok) throw new Error(`HTTP ${r.status}`);
          return r.json();
        });
        state.meta = arch.meta || {};
        (arch.editions || []).forEach(registerEdition);
        registerCurriculum(arch.curriculum || []);
        state.indexEditions = (arch.editions || []).map((e) => ({
          date: e.date,
          month: e.date.slice(0, 7),
          focus_topic: e.focus_topic,
          counts: e.counts,
        }));
        state.selectedDate = arch.editions?.[0]?.date || '__ALL__';
      }

      // Handle deep-linked edition before first render if different from latest
      if (wantedEdition && wantedEdition !== state.selectedDate) {
        await ensureEditionLoaded(wantedEdition);
        if (state.editionsByDate.has(wantedEdition)) {
          state.selectedDate = wantedEdition;
        }
      }

      render();

      // Open deep-linked article if present in URL (?item=...)
      if (wantedItem) {
        if (!state.itemsById.has(wantedItem)) {
          await ensureCurriculumLoaded();
        }
        if (state.itemsById.has(wantedItem)) {
          openReaderModal(wantedItem);
        }
      }

      // Quietly pre-warm curriculum metadata in idle time (~17 KB) without downloading old months
      if ('requestIdleCallback' in window) {
        requestIdleCallback(() => ensureCurriculumLoaded(), { timeout: 1200 });
      } else {
        setTimeout(() => ensureCurriculumLoaded(), 300);
      }
    } catch (err) {
      const L = t();
      els.appRoot.innerHTML = `
        <div class="empty-state">
          <h4>${esc(L.loadErrTitle)}</h4>
          <p>${L.loadErrDesc}</p>
          <p style="font-family: var(--font-mono); font-size: 0.78rem; opacity: 0.75;">${esc(err.message)}</p>
        </div>
      `;
    }
  }

  init();
})();
