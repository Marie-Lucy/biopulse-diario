(() => {
  'use strict';

  const STORAGE_SAVED = 'biopulse_saved_items_v1';
  const STORAGE_DONE = 'biopulse_curriculum_done_v1';
  const STORAGE_LANG = 'biopulse_lang_v1';

  const UI = {
    es: {
      docTitle: 'BioPulse — Ciencia Bioelectrónica Cada Mañana',
      nav: { all: 'Edición', news: 'Noticias', paper: 'Papers', thesis: 'Tesis', curriculum: 'Ruta BioTech' },
      tabs: { all: 'Todo', news: 'Noticias', paper: 'Papers', thesis: 'Tesis', curriculum: 'Ruta BioTech' },
      savedLabel: 'Mi lista',
      heroTitle: 'Ciencia <em>bioelectrónica</em><br />cada mañana.',
      heroSubtitle:
        'Noticias clínicas, preprints de arXiv, tesis universitarias y una ruta abierta para entrar en BioTech — actualizados automáticamente.',
      searchPlaceholder: 'Buscar EEG, biosensor, tesis…',
      searchBtn: 'Explorar',
      explorerKicker: 'Archivo Diario',
      explorerTitle: 'La lectura que <em>importa</em> hoy.',
      syncLine: (ed, items) => `${ed} ${ed === 1 ? 'edición' : 'ediciones'} · ${items} documentos abiertos · 11:23 UTC`,
      pulseLabel: (ed) => `Últimos 14 días · ${ed} ${ed === 1 ? 'edición' : 'ediciones'}`,
      pulseTitleHas: (iso) => `Ver edición ${iso}`,
      pulseTitleNo: (iso) => `Sin edición (${iso})`,
      latestSuffix: 'Última',
      fullArchive: (n) => `Archivo completo (${n})`,
      topicsLabel: 'Temas',
      topicsAll: 'Todos',
      topicsMore: (n) => `+${n} temas`,
      topicsLess: 'Menos',
      searchingChip: (q) => `Buscando: “${q}”`,
      editionHeading: (longDate) => `Edición del ${longDate}`,
      archiveHeading: (n) => `Archivo completo (${n} ediciones)`,
      focusMeta: (topic, count) => `Foco: ${topic} · ${count} ${count === 1 ? 'recurso' : 'recursos'}`,
      countMeta: (count) => `${count} ${count === 1 ? 'recurso' : 'recursos'}`,
      emptyFilterTitle: 'Sin resultados para este filtro',
      emptyFilterDesc: 'Prueba limpiar la búsqueda o cambiar de tema o fecha.',
      resetFilters: 'Restablecer filtros',
      coverSuffix: 'Portada',
      featuredThesis: 'Tesis Destacada',
      readMore: 'Leer más',
      readSummary: 'Leer resumen',
      exploreThesis: 'Explorar tesis',
      startReading: 'Empezar lectura',
      viewPath: (n) => `Ver ruta (${n})`,
      save: '☆ Guardar',
      saved: '★ Guardado',
      inMyList: '★ En mi lista',
      sourceLink: 'Fuente ↗',
      articleLink: 'Artículo ↗',
      openLink: 'Abrir ↗',
      feedRemainingLabel: 'Papers, preprints, noticias y tesis de esta edición',
      resultsLabel: 'Resultados',
      docsCount: (n) => `${n} ${n === 1 ? 'documento' : 'documentos'}`,
      papersListTitle: 'Papers & preprints',
      curriculumLoading: 'Cargando Ruta Into BioTech…',
      curriculumTitle: 'Ruta <em>Into BioTech</em> — Lecturas Esenciales',
      curriculumDesc:
        'Doce lecturas verificadas —revisiones, hardware abierto y guías regulatorias— para construir bases sólidas en bioelectrónica. Cada una indica si es de acceso abierto, de lectura gratuita o si puede requerir suscripción.',
      yourProgress: 'Tu progreso',
      allLevels: 'Todos los niveles',
      levels: { Inicial: 'Inicial', Intermedio: 'Intermedio', Avanzado: 'Avanzado' },
      markRead: 'Marcar leída',
      markedRead: '✓ Leída',
      markedDoneModal: '✓ Completada',
      noLevelReadings: 'Sin lecturas en este nivel',
      metaLabels: {
        source: 'Fuente',
        authors: 'Autores',
        date: 'Fecha',
        id: 'Identificador',
        access: 'Acceso',
        reading: 'Lectura',
        level: 'Nivel',
        citations: 'Citas',
        unknownAuthor: 'No especificado',
        openArchive: 'Archivo abierto',
      },
      access: {
        open: 'Acceso abierto',
        free: 'Lectura gratuita',
        subscription: 'Puede requerir suscripción',
        unknown: 'Acceso sin verificar',
      },
      kind: { news: 'Noticia', paper: 'Paper', thesis: 'Tesis', starter: 'Ruta' },
      catLabels: {
        news: 'Noticia BioTech',
        arxiv: 'Preprint · arXiv',
        epmc: 'Paper Open Access',
        thesis: 'Tesis',
        starter: (lvl) => `Ruta Into BioTech · ${lvl}`,
      },
      relatedTitle: 'Relacionado en el archivo',
      primaryNewsCta: 'Leer artículo completo ↗',
      primaryDocCta: 'Abrir documento original ↗',
      copyApa: 'Copiar cita APA',
      copyBibtex: 'BibTeX',
      origToggleAllOff: 'Ver en idioma original',
      origToggleAllOn: 'Viendo originales · Volver al español',
      translatedNotice: (langName) => `Traducido automáticamente del ${langName}`,
      showingOriginalNotice: (langName) => `Mostrando en idioma original (${langName})`,
      btnViewOriginal: 'Ver en idioma original',
      btnViewTranslated: 'Ver traducción al español',
      cardOrigBadge: (code) => `Orig. ${code.toUpperCase()}`,
      nonLatinNote: 'Texto en el idioma original del repositorio.',
      manifestoKicker: 'Filosofía',
      manifestoP1:
        'Construimos un espacio donde la curiosidad se encuentra con la claridad — donde quienes exploran la bioelectrónica encuentran ciencia abierta, tesis reales y contexto cada mañana.',
      manifestoK1: 'curiosidad,claridad,bioelectrónica',
      manifestoP2:
        'Un archivo vivo donde papers, hardware abierto y guías fundamentales convergen con menos ruido, menos fricción y más profundidad.',
      manifestoK2: 'profundidad',
      ctaTitle: 'Empieza tu <em>recorrido</em>',
      ctaSubtitle:
        'Doce lecturas esenciales sobre bioelectrónica, bioseñales, hardware abierto y regulación médica para dar tus primeros pasos en BioTech.',
      ctaPrimary: 'Abrir Ruta Into BioTech',
      ctaSecondary: 'Ver archivo completo',
      footerCopy: '© 2026 BioPulse Diario · Actualización diaria 11:23 UTC',
      drawerTitle: 'Mi Lista de Lectura',
      drawerEmptyTitle: 'Tu lista está vacía',
      drawerEmptyDesc:
        'Guarda noticias, preprints o tesis con <strong>☆ Guardar</strong> para revisarlos luego o exportarlos a Markdown.',
      drawerRemove: 'Quitar',
      drawerOpenLink: 'Abrir enlace ↗',
      exportMd: 'Copiar Markdown',
      clearList: 'Vaciar',
      toasts: {
        langSwitched: 'Idioma cambiado a Español',
        origOn: 'Mostrando textos en su idioma original',
        origOff: 'Mostrando textos traducidos al español',
        savedAdd: 'Guardado en tu lista',
        savedRemove: 'Eliminado de tu lista',
        done: 'Lectura marcada como completada',
        apa: 'Cita APA copiada',
        bibtex: 'BibTeX copiado',
        copyErr: 'No se pudo copiar automáticamente',
        mdEmpty: 'No hay elementos guardados para exportar',
        mdOk: 'Lista copiada en Markdown',
        cleared: 'Lista vaciada',
        filtering: (t) => `Filtrando por ${t}`,
      },
      loadErrTitle: 'No se pudo cargar la edición diaria',
      loadErrDesc: 'Ábrelo desde GitHub Pages o con un servidor local (<code>python3 -m http.server</code>).',
    },
    en: {
      docTitle: 'BioPulse — Bioelectronic Science Every Morning',
      nav: { all: 'Edition', news: 'News', paper: 'Papers', thesis: 'Theses', curriculum: 'BioTech Path' },
      tabs: { all: 'All', news: 'News', paper: 'Papers', thesis: 'Theses', curriculum: 'BioTech Path' },
      savedLabel: 'My List',
      heroTitle: '<em>Bioelectronic</em> science<br />every morning.',
      heroSubtitle:
        'Clinical news, arXiv preprints, university dissertations, and an open path into BioTech — updated automatically.',
      searchPlaceholder: 'Search EEG, biosensor, thesis…',
      searchBtn: 'Explore',
      explorerKicker: 'Daily Archive',
      explorerTitle: 'The reading that <em>matters</em> today.',
      syncLine: (ed, items) => `${ed} ${ed === 1 ? 'edition' : 'editions'} · ${items} open documents · 11:23 UTC`,
      pulseLabel: (ed) => `Last 14 days · ${ed} ${ed === 1 ? 'edition' : 'editions'}`,
      pulseTitleHas: (iso) => `Open ${iso} edition`,
      pulseTitleNo: (iso) => `No edition (${iso})`,
      latestSuffix: 'Latest',
      fullArchive: (n) => `Full archive (${n})`,
      topicsLabel: 'Topics',
      topicsAll: 'All',
      topicsMore: (n) => `+${n} topics`,
      topicsLess: 'Less',
      searchingChip: (q) => `Searching: “${q}”`,
      editionHeading: (longDate) => `Edition for ${longDate}`,
      archiveHeading: (n) => `Full archive (${n} editions)`,
      focusMeta: (topic, count) => `Focus: ${topic} · ${count} ${count === 1 ? 'resource' : 'resources'}`,
      countMeta: (count) => `${count} ${count === 1 ? 'resource' : 'resources'}`,
      emptyFilterTitle: 'No results for this filter',
      emptyFilterDesc: 'Try clearing the search query or switching topic or date.',
      resetFilters: 'Reset filters',
      coverSuffix: 'Cover',
      featuredThesis: 'Featured Dissertation',
      readMore: 'Read more',
      readSummary: 'Read abstract',
      exploreThesis: 'Explore thesis',
      startReading: 'Start reading',
      viewPath: (n) => `View path (${n})`,
      save: '☆ Save',
      saved: '★ Saved',
      inMyList: '★ In my list',
      sourceLink: 'Source ↗',
      articleLink: 'Article ↗',
      openLink: 'Open ↗',
      feedRemainingLabel: 'Papers, preprints, news, and theses in this edition',
      resultsLabel: 'Results',
      docsCount: (n) => `${n} ${n === 1 ? 'document' : 'documents'}`,
      papersListTitle: 'Papers & preprints',
      curriculumLoading: 'Loading Into BioTech Path…',
      curriculumTitle: '<em>Into BioTech</em> Path — Essential Readings',
      curriculumDesc:
        'Twelve vetted readings — reviews, open hardware, and regulatory guides — to build strong foundations in bioelectronics. Each shows whether it is open access, free to read, or may require a subscription.',
      yourProgress: 'Your progress',
      allLevels: 'All levels',
      levels: { Inicial: 'Beginner', Intermedio: 'Intermediate', Avanzado: 'Advanced' },
      markRead: 'Mark as read',
      markedRead: '✓ Read',
      markedDoneModal: '✓ Completed',
      noLevelReadings: 'No readings at this level',
      metaLabels: {
        source: 'Source',
        authors: 'Authors',
        date: 'Date',
        id: 'Identifier',
        access: 'Access',
        reading: 'Reading time',
        level: 'Level',
        citations: 'Citations',
        unknownAuthor: 'Not specified',
        openArchive: 'Open archive',
      },
      access: {
        open: 'Open access',
        free: 'Free to read',
        subscription: 'May require subscription',
        unknown: 'Access unverified',
      },
      kind: { news: 'News', paper: 'Paper', thesis: 'Thesis', starter: 'Path' },
      catLabels: {
        news: 'BioTech News',
        arxiv: 'Preprint · arXiv',
        epmc: 'Open Access Paper',
        thesis: 'Dissertation',
        starter: (lvl) => `Into BioTech Path · ${lvl}`,
      },
      relatedTitle: 'Related in the archive',
      primaryNewsCta: 'Read full article ↗',
      primaryDocCta: 'Open original document ↗',
      copyApa: 'Copy APA citation',
      copyBibtex: 'BibTeX',
      origToggleAllOff: 'View in original language',
      origToggleAllOn: 'Viewing originals · Back to English',
      translatedNotice: (langName) => `Auto-translated from ${langName}`,
      showingOriginalNotice: (langName) => `Showing original language (${langName})`,
      btnViewOriginal: 'View in original language',
      btnViewTranslated: 'View English translation',
      cardOrigBadge: (code) => `Orig. ${code.toUpperCase()}`,
      nonLatinNote: 'Text shown in the repository’s original language.',
      manifestoKicker: 'Philosophy',
      manifestoP1:
        'We’re building a space where curiosity meets clarity — where people exploring bioelectronics find open science, real dissertations, and context every morning.',
      manifestoK1: 'curiosity,clarity,bioelectronics',
      manifestoP2:
        'A living archive where papers, open hardware, and foundational guides converge — with less noise, less friction, and more depth.',
      manifestoK2: 'depth',
      ctaTitle: 'Start your <em>journey</em>',
      ctaSubtitle:
        'Twelve essential readings on bioelectronics, biosignals, open hardware, and medical regulation to take your first steps into BioTech.',
      ctaPrimary: 'Open Into BioTech Path',
      ctaSecondary: 'Browse full archive',
      footerCopy: '© 2026 BioPulse Daily · Daily update 11:23 UTC',
      drawerTitle: 'My Reading List',
      drawerEmptyTitle: 'Your list is empty',
      drawerEmptyDesc:
        'Save news, preprints, or theses with <strong>☆ Save</strong> to revisit them later or export to Markdown.',
      drawerRemove: 'Remove',
      drawerOpenLink: 'Open link ↗',
      exportMd: 'Copy Markdown',
      clearList: 'Clear',
      toasts: {
        langSwitched: 'Switched language to English',
        origOn: 'Showing entries in their original language',
        origOff: 'Showing English translations',
        savedAdd: 'Saved to your list',
        savedRemove: 'Removed from your list',
        done: 'Reading marked as completed',
        apa: 'APA citation copied',
        bibtex: 'BibTeX copied',
        copyErr: 'Could not copy automatically',
        mdEmpty: 'No saved items to export',
        mdOk: 'List copied as Markdown',
        cleared: 'List cleared',
        filtering: (t) => `Filtering by ${t}`,
      },
      loadErrTitle: 'Could not load the daily edition',
      loadErrDesc: 'Open it on GitHub Pages or via a local server (<code>python3 -m http.server</code>).',
    },
  };

  const TOPIC_EN = {
    'BCI / Neurotech': 'BCI / Neurotech',
    Biosensores: 'Biosensors',
    Wearables: 'Wearables',
    'Implantes & IC': 'Implants & ICs',
    'Bioseñales & IA': 'Biosignals & AI',
    Microfluídica: 'Microfluidics',
    Bioelectrónica: 'Bioelectronics',
    'Ingeniería Biomédica': 'Biomedical Engineering',
    'Investigación Biomédica': 'Biomedical Research',
    'Preprint BioTech': 'BioTech Preprint',
    'Biosensores Wearables': 'Wearable Biosensors',
    'Interfaces Neurales': 'Neural Interfaces',
    'Sensores Electroquímicos': 'Electrochemical Sensors',
    'Microfluídica Biomédica': 'Biomedical Microfluidics',
    'Electrónica Flexible': 'Flexible Electronics',
    'Implantes Biomédicos': 'Biomedical Implants',
    'Prótesis Mioeléctricas': 'Myoelectric Prostheses',
    Biofotónica: 'Biophotonics',
    Neuromodulación: 'Neuromodulation',
    'Electrónica Orgánica': 'Organic Electronics',
    Bioseñales: 'Biosignals',
    Electroquímica: 'Electrochemistry',
    Neurotecnología: 'Neurotechnology',
    Electrofisiología: 'Electrophysiology',
    Instrumentación: 'Instrumentation',
    'Seguridad Eléctrica': 'Electrical Safety',
    Diagnóstico: 'Diagnostics',
    Regulación: 'Regulation',
    'Carrera BioTech': 'BioTech Career',
    'Proyectos Prácticos': 'Hands-On Projects',
    'Parches Inteligentes': 'Smart Patches',
    Implantes: 'Implants',
    'Energía Inalámbrica': 'Wireless Power',
    Telemetría: 'Telemetry',
    'IA Biomédica': 'Biomedical AI',
    'Series Temporales': 'Time Series',
    'Medicina Bioelectrónica': 'Bioelectronic Medicine',
    'Nervio Vago': 'Vagus Nerve',
  };

  const LANG_NAMES = {
    es: {
      en: 'inglés',
      es: 'español',
      el: 'griego',
      de: 'alemán',
      fr: 'francés',
      pt: 'portugués',
      it: 'italiano',
      zh: 'chino',
      ja: 'japonés',
      ko: 'coreano',
      ru: 'ruso',
      nl: 'neerlandés',
      pl: 'polaco',
    },
    en: {
      en: 'English',
      es: 'Spanish',
      el: 'Greek',
      de: 'German',
      fr: 'French',
      pt: 'Portuguese',
      it: 'Italian',
      zh: 'Chinese',
      ja: 'Japanese',
      ko: 'Korean',
      ru: 'Russian',
      nl: 'Dutch',
      pl: 'Polish',
    },
  };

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
    archive: null,
    archiveLoaded: false,
    archivePromise: null,
    selectedDate: null,
    category: 'all',
    topic: null,
    query: '',
    curriculumLevel: 'all',
    savedIds: new Set(),
    completedCurriculum: new Set(),
    itemsById: new Map(),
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
    drawerTitle: document.getElementById('drawer-title'),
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
    modalMedia: document.getElementById('modal-media'),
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
    if (state.lang === 'en') {
      return item.source_en || item.institution || item.source || '';
    }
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
      (tr.translated || origLang !== lang) &&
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
        isTranslatedView: hasDistinctTranslation,
      };
    }
    return {
      title: item.title || '',
      summary: item.summary || '',
      full_abstract: item.full_abstract || item.summary || '',
      origLang,
      showingOriginal: hasDistinctTranslation,
      canToggleOriginal: hasDistinctTranslation,
      isTranslatedView: false,
    };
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
    if (els.drawerTitle) els.drawerTitle.textContent = L.drawerTitle;
    if (els.btnExportMd) els.btnExportMd.textContent = L.exportMd;
    if (els.btnClearSaved) els.btnClearSaved.textContent = L.clearList;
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

  /* ---------- Entry Details & Helpers ---------- */
  function tagLinks(item) {
    return (item.tags || [])
      .map((tag) => `<button type="button" class="tag-link" data-topic-filter="${esc(tag)}" aria-label="${esc(topicLabel(tag))}">${esc(topicLabel(tag))}</button>`)
      .join('');
  }

  function cardId(item) {
    return `data-card-id="${esc(item.id)}"`;
  }

  function cardClasses(base) {
    return `${base} liquid-glass liquid-glass--hover reveal`;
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
        <div class="details__actions">
          <a class="btn-modal-solid" href="${esc(safeUrl(item.url))}" target="_blank" rel="noopener noreferrer">${esc(primaryLabel)}</a>
          ${item.pdf_url ? `<a class="btn-modal-outline" href="${esc(safeUrl(item.pdf_url))}" target="_blank" rel="noopener noreferrer">PDF</a>` : ''}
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

  /* ---------- Two-Stage Fast Data Boot (latest.json -> archive.json) ---------- */
  async function fetchLatestFast() {
    if (window.__BIOPULSE_DATA__) return { full: true, data: window.__BIOPULSE_DATA__ };
    try {
      const resp = await fetch('./data/latest.json');
      if (resp.ok) {
        const latest = await resp.json();
        if (latest && latest.edition) {
          return {
            full: false,
            data: {
              meta: latest.meta || {},
              editions: [latest.edition],
              curriculum: latest.curriculum || [],
            },
          };
        }
      }
    } catch (_) {}
    const resp = await fetch('./data/archive.json');
    if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
    return { full: true, data: await resp.json() };
  }

  function loadFullArchiveBackground() {
    if (state.archiveLoaded) return Promise.resolve(state.archive);
    if (state.archivePromise) return state.archivePromise;

    state.archivePromise = fetch('./data/archive.json')
      .then((resp) => {
        if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
        return resp.json();
      })
      .then((fullData) => {
        state.archive = fullData;
        state.archiveLoaded = true;
        indexAllItems(fullData);
        if (!state.selectedDate) {
          state.selectedDate = fullData.editions?.[0]?.date || '__ALL__';
        }
        renderPulse();
        renderDateSelect();
        const currCount = document.getElementById('count-curriculum');
        if (currCount) currCount.textContent = String((fullData.curriculum || []).length);

        const needsFullRerender =
          state.category === 'curriculum' ||
          state.selectedDate === '__ALL__' ||
          Boolean(state.query.trim()) ||
          (state.selectedDate && state.selectedDate !== fullData.editions?.[0]?.date);
        if (needsFullRerender) {
          render();
        } else {
          refreshModalIfOpen();
        }
        return fullData;
      })
      .catch(() => state.archive);

    return state.archivePromise;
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
    const editions = state.archive?.editions || [];
    const editionSet = new Set(editions.map((e) => e.date));
    const latestStr = state.archive?.meta?.latest_date || editions[0]?.date;
    if (!latestStr) return;

    const totalEd = state.archive?.meta?.total_editions || editions.length;
    const totalItems = state.archive?.meta?.total_items || 0;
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
    const editions = state.archive?.editions || [];
    const latestDate = editions[0]?.date;
    const totalEd = state.archive?.meta?.total_editions || editions.length;
    const options = editions.map((ed) => {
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
    const currLen = (state.archive?.curriculum || []).length;
    document.getElementById('count-curriculum').textContent = String(currLen || 12);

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

    return `
      <article class="${cardClasses('entry-card')}" ${cardId(item)}>
        <div class="card-kicker">
          <span class="cat-badge">${esc(categoryLabelFor(item))}${cardOrigTag(resolved)}</span>
          <span class="card-date">${esc(dateLabel)}</span>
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
    return `
      <article class="entry-row reveal" ${cardId(item)}>
        <div class="entry-row__head">
          <span class="cat-badge">${esc(categoryLabelFor(item))}${cardOrigTag(resolved)}</span>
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
    const isSingleEdition = state.selectedDate !== '__ALL__';
    const currentEdition = (state.archive?.editions || []).find((e) => e.date === state.selectedDate);
    const isUnfilteredFullEdition =
      isSingleEdition && state.category === 'all' && !state.topic && !state.query.trim();

    const headingText = isSingleEdition
      ? L.editionHeading(formatDateLong(state.selectedDate))
      : L.archiveHeading((state.archive?.editions || []).length);

    const focusMeta = currentEdition && isSingleEdition
      ? L.focusMeta(topicLabel(currentEdition.focus_topic), filtered.length)
      : L.countMeta(filtered.length);

    const anyTranslatable = filtered.some((item) => resolveItemText(item).canToggleOriginal);
    const origAllBtn = anyTranslatable
      ? `<button type="button" class="orig-pill-btn ${state.showOriginalAll ? 'is-active' : ''}" data-toggle-original-all="true">${esc(state.showOriginalAll ? L.origToggleAllOn : L.origToggleAllOff)}</button>`
      : '';

    if (filtered.length === 0) {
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

      const leadText = resolveItemText(lead);
      const thesisText = thesisPick ? resolveItemText(thesisPick) : null;
      const starterText = starterPick ? resolveItemText(starterPick) : null;

      const leadImgUrl = lead?.image ? safeUrl(lead.image) : null;
      const mediaBlock = leadImgUrl && leadImgUrl !== '#'
        ? `<div class="lead-card__media"><img src="${esc(leadImgUrl)}" alt="${esc(leadText.title)}" loading="eager" fetchpriority="high" decoding="async" /></div>`
        : '';

      html += `
        <section class="featured-grid" aria-label="${esc(headingText)}">
          <article class="${cardClasses('lead-card')}" ${cardId(lead)}>
            ${mediaBlock}
            <div class="lead-card__body">
              <div class="card-kicker">
                <span class="cat-badge cat-badge--emphasis">${esc(categoryLabelFor(lead))} · ${esc(L.coverSuffix)}${cardOrigTag(leadText)}</span>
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
              <article class="${cardClasses('spotlight-card')}" ${cardId(thesisPick)}>
                <div class="card-kicker">
                  <span class="cat-badge cat-badge--emphasis">${esc(L.featuredThesis)}${cardOrigTag(thesisText)}</span>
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
              <article class="${cardClasses('spotlight-card')}" ${cardId(starterPick)}>
                <div class="card-kicker">
                  <span class="cat-badge">${esc(categoryLabelFor(starterPick))}</span>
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

    els.appRoot.innerHTML = html;
  }

  function renderCurriculumView() {
    const L = t();
    const curriculum = state.archive?.curriculum || [];
    if (!curriculum.length && !state.archiveLoaded) {
      els.appRoot.innerHTML = `<div class="empty-state"><h4>${esc(L.curriculumLoading)}</h4></div>`;
      loadFullArchiveBackground();
      return;
    }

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
          <article class="${cardClasses(`entry-card curriculum-card${isDone ? ' is-completed' : ''}`)}" ${cardId(item)}>
            <div class="card-kicker">
              <span class="cat-badge">${esc(trackFor(c))} · ${esc(lvlLabel)}</span>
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

  /* ---------- Unified Pop-Up Reader Modal ---------- */
  function openReaderModal(id) {
    const item = state.itemsById.get(id);
    if (!item) return;

    state.activeModalId = id;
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
    els.modal.scrollTop = 0;

    document.body.classList.add('has-overlay');
    els.backdrop.classList.add('is-open');
    els.modal.classList.add('is-open');
    els.modal.setAttribute('aria-hidden', 'false');
    els.drawer.classList.remove('is-open');
    els.drawer.setAttribute('aria-hidden', 'true');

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
        return `
          <div class="saved-item">
            <div class="card-kicker">
              <span class="cat-badge">${esc(categoryLabelFor(item))}</span>
              <button type="button" class="mini-btn" data-save-id="${esc(item.id)}">${esc(L.drawerRemove)}</button>
            </div>
            <h4 class="saved-item__title"><button type="button" class="title-btn" data-open-id="${esc(item.id)}">${esc(resolved.title)}</button></h4>
            <div class="card-source">${esc(sourceFor(item))}</div>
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
          if (!state.archiveLoaded) await loadFullArchiveBackground();
        }
        render();
        const target = document.getElementById('edicion');
        if (target) target.scrollIntoView({ behavior: prefersReducedMotion() ? 'auto' : 'smooth', block: 'start' });
      });
    }

    if (els.btnClosingArchive) {
      els.btnClosingArchive.addEventListener('click', async () => {
        if (!state.archiveLoaded) await loadFullArchiveBackground();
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
      if (!state.archiveLoaded) await loadFullArchiveBackground();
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
      if (!state.archiveLoaded) await loadFullArchiveBackground();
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
        if (els.modal.classList.contains('is-open') || els.drawer.classList.contains('is-open')) {
          closeOverlays();
        }
      } else if (
        e.key === '/' &&
        !/^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement?.tagName || '') &&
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
          return `- **[${rt.title}](${i.url})** — *${sourceFor(i) || categoryLabelFor(i)}* (${i.published || ''})`;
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

    try {
      const result = await fetchLatestFast();
      state.archive = result.data;
      state.archiveLoaded = result.full;
      indexAllItems(result.data);
      state.selectedDate = result.data.editions?.[0]?.date || '__ALL__';
      render();

      if (!result.full) {
        if ('requestIdleCallback' in window) {
          requestIdleCallback(() => loadFullArchiveBackground(), { timeout: 600 });
        } else {
          setTimeout(() => loadFullArchiveBackground(), 120);
        }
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
