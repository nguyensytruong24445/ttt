/* ==========================================================================
   全球龍族博物圖鑑 · 靜態單頁應用程式核心邏輯 (Vanilla JS)
   支援 URL Hash 路由、即時多維篩選、圖版切換、形態對比與 localStorage 書籤
   ========================================================================== */

(function () {
  'use strict';

  const STORAGE_BOOKMARKS_KEY = 'dragon_archive_bookmarks_v1';
  const STORAGE_MOTION_KEY = 'dragon_archive_motion_v1';
  const STORAGE_RIDER_KEY = 'dragon_archive_rider_v1';
  const STORAGE_LANG_KEY = 'dragon_archive_lang_v1';
  const DEFAULT_COMPARE_IDS = ['SPEC-001', 'SPEC-002', 'SPEC-003'];

  const PREY_DATA = {
    beef: { label: '鮮血野牛排', staminaGain: 28, bondGain: 8, color: '#9a3412' },
    goat: { label: '高山岩羊肉', staminaGain: 22, bondGain: 7, color: '#a16207' },
    whale: { label: '深海巨鯨肉', staminaGain: 34, bondGain: 10, color: '#1e3a8a' },
    serpent: { label: '沼澤巨蟒餌', staminaGain: 25, bondGain: 9, color: '#15803d' }
  };

  const state = {
    lang: loadLanguagePreference(),
    search: '',
    category: 'all',
    anatomy: 'all',
    sort: 'id-asc',
    viewMode: 'grid', // 'grid' | 'table'
    motionEnabled: loadMotionPreference(),
    bookmarks: loadBookmarks(),
    riderStats: loadRiderStats(),
    compareIds: [...DEFAULT_COMPARE_IDS],
    activeModalId: null,
    modalZoomed: false,
    modalLiveMotion: true,
    arena: {
      mountId: 'SPEC-001',
      selectedPrey: 'beef',
      isRiding: false,
      autoHunt: false,
      altitude: 0,
      speed: 0,
      pitch: 0,
      roll: 0,
      boostTimer: 0,
      particles: [],
      flyingPrey: [],
      lastTick: 0
    }
  };

  const speciesList = window.DRAGON_SPECIES || [];
  const taxonomyList = window.DRAGON_TAXONOMY || [];
  const i18nDict = window.DRAGON_I18N || {};
  const speciesViMap = window.DRAGON_SPECIES_VI || {};
  const taxonomyViMap = window.DRAGON_TAXONOMY_VI || {};

  // DOM References
  const el = {
    searchInput: document.getElementById('search-input'),
    anatomySelect: document.getElementById('anatomy-select'),
    sortSelect: document.getElementById('sort-select'),
    viewGridBtn: document.getElementById('view-grid-btn'),
    viewTableBtn: document.getElementById('view-table-btn'),
    categoryTabs: Array.from(document.querySelectorAll('.category-tab')),
    resultsCountText: document.getElementById('results-count-text'),
    resetFiltersBtn: document.getElementById('reset-filters-btn'),
    emptyResetBtn: document.getElementById('empty-reset-btn'),
    catalogGrid: document.getElementById('catalog-grid'),
    catalogTableWrap: document.getElementById('catalog-table-wrap'),
    catalogTableBody: document.getElementById('catalog-table-body'),
    emptyState: document.getElementById('empty-state'),
    taxonomyFolderGrid: document.getElementById('taxonomy-folder-grid'),
    compareSlotSelectors: document.getElementById('compare-slot-selectors'),
    comparisonBoard: document.getElementById('comparison-board'),
    resetCompareBtn: document.getElementById('reset-compare-btn'),
    statBookmarkCount: document.getElementById('stat-bookmark-count'),
    tabBookmarkCount: document.getElementById('tab-bookmark-count'),
    randomSpecimenBtn: document.getElementById('random-specimen-btn'),
    mobileMenuToggle: document.getElementById('mobile-menu-toggle'),
    mobileNavDrawer: document.getElementById('mobile-nav-drawer'),
    // Modal elements
    modal: document.getElementById('specimen-modal'),
    modalAccession: document.getElementById('modal-accession'),
    modalCategoryName: document.getElementById('modal-category-name'),
    modalBookmarkBtn: document.getElementById('modal-bookmark-btn'),
    modalCompareBtn: document.getElementById('modal-compare-btn'),
    modalCloseBtn: document.getElementById('modal-close-btn'),
    modalPlateBox: document.getElementById('modal-plate-box'),
    modalFolderPath: document.getElementById('modal-folder-path'),
    modalLiveBtn: document.getElementById('modal-live-btn'),
    modalZoomBtn: document.getElementById('modal-zoom-btn'),
    modal3dBtn: document.getElementById('modal-3d-btn'),
    modalRideBtn: document.getElementById('modal-ride-btn'),
    heroMotionToggle: document.getElementById('hero-motion-toggle'),
    toolbarMotionToggle: document.getElementById('toolbar-motion-toggle'),
    modalTitle: document.getElementById('modal-title'),
    modalLatin: document.getElementById('modal-latin'),
    modalAliases: document.getElementById('modal-aliases'),
    modalSpecsDl: document.getElementById('modal-specs-dl'),
    modalEssay: document.getElementById('modal-essay'),
    modalCitation: document.getElementById('modal-citation'),
    modalPrevBtn: document.getElementById('modal-prev-btn'),
    modalNextBtn: document.getElementById('modal-next-btn'),
    // Arena elements
    arenaStage: document.getElementById('arena-stage'),
    arenaDragonImg: document.getElementById('arena-dragon-img'),
    arenaCanvas: document.getElementById('arena-fx-canvas'),
    arenaStatusText: document.getElementById('arena-status-text'),
    arenaMountName: document.getElementById('arena-mount-name'),
    arenaSpeedVal: document.getElementById('arena-speed-val'),
    arenaAltVal: document.getElementById('arena-alt-val'),
    arenaStaminaVal: document.getElementById('arena-stamina-val'),
    arenaBondVal: document.getElementById('arena-bond-val'),
    arenaEventLog: document.getElementById('arena-event-log'),
    arenaMountSelect: document.getElementById('arena-mount-select'),
    arenaDietInfo: document.getElementById('arena-diet-info'),
    arenaStaminaBar: document.getElementById('arena-stamina-bar'),
    arenaStaminaBarText: document.getElementById('arena-stamina-bar-text'),
    arenaBondBar: document.getElementById('arena-bond-bar'),
    arenaBondBarText: document.getElementById('arena-bond-bar-text'),
    preyButtons: Array.from(document.querySelectorAll('.prey-btn')),
    arenaFeedBtn: document.getElementById('arena-feed-btn'),
    arenaHuntToggle: document.getElementById('arena-hunt-toggle'),
    arenaRideToggle: document.getElementById('arena-ride-toggle'),
    arenaBreathBtn: document.getElementById('arena-breath-btn'),
    flightKeys: Array.from(document.querySelectorAll('.flight-key'))
  };

  function loadLanguagePreference() {
    try {
      const saved = window.localStorage.getItem(STORAGE_LANG_KEY);
      if (saved === 'vi' || saved === 'zh') {
        return saved;
      }
      return 'zh';
    } catch (_err) {
      return 'zh';
    }
  }

  function t(key) {
    const dict = i18nDict[state.lang] || i18nDict.zh || {};
    return dict[key] !== undefined ? dict[key] : (i18nDict.zh && i18nDict.zh[key]) || key;
  }

  function getLocalizedSpecies(item) {
    if (state.lang === 'vi' && speciesViMap[item.id]) {
      return Object.assign({}, item, speciesViMap[item.id]);
    }
    return item;
  }

  function getLocalizedTaxonomy(folder) {
    if (state.lang === 'vi' && taxonomyViMap[folder.id]) {
      return Object.assign({}, folder, taxonomyViMap[folder.id]);
    }
    return folder;
  }

  function getPreyLabel(preyKey) {
    const labels = t('preyLabels');
    if (labels && labels[preyKey]) {
      return labels[preyKey];
    }
    return PREY_DATA[preyKey] ? PREY_DATA[preyKey].label : preyKey;
  }

  function applyLanguage(newLang) {
    if (newLang === 'vi' || newLang === 'zh') {
      state.lang = newLang;
      try {
        window.localStorage.setItem(STORAGE_LANG_KEY, state.lang);
      } catch (_err) {
        // Ignore storage errors
      }
    }

    document.documentElement.lang = state.lang === 'vi' ? 'vi' : 'zh-Hant';
    document.title = t('pageTitle');

    document.querySelectorAll('.js-lang-btn').forEach(function (btn) {
      const active = btn.dataset.lang === state.lang;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-pressed', String(active));
    });

    document.querySelectorAll('[data-i18n]').forEach(function (node) {
      const key = node.getAttribute('data-i18n');
      if (key) {
        node.textContent = t(key);
      }
    });

    if (el.searchInput) {
      el.searchInput.placeholder = t('searchPlaceholder');
    }

    el.preyButtons.forEach(function (btn) {
      const key = btn.dataset.prey;
      if (key) {
        btn.textContent = getPreyLabel(key);
      }
    });

    if (el.arenaHuntToggle) {
      el.arenaHuntToggle.textContent = state.arena.autoHunt ? t('arenaHuntOn') : t('arenaHuntOff');
    }
    if (el.arenaRideToggle) {
      el.arenaRideToggle.textContent = state.arena.isRiding ? t('arenaRideStop') : t('arenaRideStart');
    }

    applyMotionMode();
    updateBookmarkCounters();
    renderTaxonomyFolders();
    renderCatalog();
    renderComparisonSection();
    populateMountSelect();
    selectArenaMount(state.arena.mountId, false);
    if (state.activeModalId && !el.modal.hidden) {
      openSpecimenModal(state.activeModalId, false);
    }
    window.dispatchEvent(new CustomEvent('dragon:langchange', { detail: { lang: state.lang } }));
  }

  function loadMotionPreference() {
    try {
      const saved = window.localStorage.getItem(STORAGE_MOTION_KEY);
      if (saved === 'false') {
        return false;
      }
      if (saved === 'true') {
        return true;
      }
      return !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    } catch (_err) {
      return true;
    }
  }

  function applyMotionMode() {
    document.body.classList.toggle('motion-enabled', state.motionEnabled);
    const label = state.motionEnabled ? t('motionOn') : t('motionOff');
    [el.heroMotionToggle, el.toolbarMotionToggle].forEach(function (btn) {
      if (!btn) {
        return;
      }
      btn.textContent = label;
      btn.classList.toggle('is-active', state.motionEnabled);
      btn.setAttribute('aria-pressed', String(state.motionEnabled));
    });
    try {
      window.localStorage.setItem(STORAGE_MOTION_KEY, String(state.motionEnabled));
    } catch (_err) {
      // Ignore storage errors
    }
  }

  function loadBookmarks() {
    try {
      const raw = window.localStorage.getItem(STORAGE_BOOKMARKS_KEY);
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch (_err) {
      return [];
    }
  }

  function loadRiderStats() {
    try {
      const raw = window.localStorage.getItem(STORAGE_RIDER_KEY);
      const parsed = raw ? JSON.parse(raw) : {};
      return parsed && typeof parsed === 'object' ? parsed : {};
    } catch (_err) {
      return {};
    }
  }

  function saveRiderStats() {
    try {
      window.localStorage.setItem(STORAGE_RIDER_KEY, JSON.stringify(state.riderStats));
    } catch (_err) {
      // Ignore storage errors
    }
  }

  function getMountStats(id) {
    if (!state.riderStats[id]) {
      state.riderStats[id] = { stamina: 80, bond: 45, fedCount: 0 };
    }
    return state.riderStats[id];
  }

  function saveBookmarks() {
    try {
      window.localStorage.setItem(STORAGE_BOOKMARKS_KEY, JSON.stringify(state.bookmarks));
    } catch (_err) {
      // Ignore storage quota errors in restricted browsing modes
    }
  }

  function escapeHtml(value) {
    return String(value)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function formatLength(meters) {
    return state.lang === 'vi' ? meters + ' m' : meters + ' 公尺';
  }

  function formatWingspan(meters) {
    if (state.lang === 'vi') {
      return meters > 0 ? meters + ' m' : 'Không cánh';
    }
    return meters > 0 ? meters + ' 公尺' : '無翼構造';
  }

  function formatEraShort(year) {
    if (state.lang === 'vi') {
      return year < 0 ? Math.abs(year) + ' TCN' : year + ' SCN';
    }
    return year < 0 ? '前 ' + Math.abs(year) + ' 年' : '公元 ' + year + ' 年';
  }

  // Bespoke museum anatomical SVG plate for secondary archival specimens
  function buildAnatomicalSvg(specimen) {
    const motif = specimen.svgMotif;
    const accent = '#9a3412';
    const lapis = '#1e3a8a';
    const ink = '#1c1917';
    const muted = '#78716c';

    let silhouette = '';
    if (motif === 'eastern') {
      silhouette = `
        <path d="M40 135 C75 65, 115 155, 155 85 C185 35, 225 130, 265 75 C280 55, 295 62, 305 72" fill="none" stroke="${ink}" stroke-width="3.2" stroke-linecap="round"/>
        <path d="M58 112 L48 92 M66 108 L74 88 M152 92 L138 118 M232 95 L220 120" stroke="${accent}" stroke-width="2" stroke-linecap="round"/>
        <circle cx="292" cy="68" r="3" fill="${accent}"/>
      `;
    } else if (motif === 'wyvern') {
      silhouette = `
        <path d="M70 130 Q145 105 225 82" fill="none" stroke="${ink}" stroke-width="3" stroke-linecap="round"/>
        <path d="M165 92 L105 32 L185 68 L245 38 L195 88" fill="rgba(154,52,18,0.08)" stroke="${accent}" stroke-width="2" stroke-linejoin="round"/>
        <path d="M162 98 L152 140 M176 96 L186 140 M70 130 L52 114 L64 110" fill="none" stroke="${ink}" stroke-width="2.2" stroke-linecap="round"/>
      `;
    } else if (motif === 'drake') {
      silhouette = `
        <path d="M55 128 Q145 110 250 96" fill="none" stroke="${ink}" stroke-width="4" stroke-linecap="round"/>
        <path d="M125 114 L118 148 M145 112 L140 148 M205 104 L198 146 M225 102 L222 146" stroke="${ink}" stroke-width="2.8" stroke-linecap="round"/>
        <polygon points="248,88 282,94 252,106" fill="rgba(154,52,18,0.12)" stroke="${accent}" stroke-width="1.8"/>
      `;
    } else if (motif === 'serpent') {
      silhouette = `
        <path d="M35 120 C75 75, 115 150, 160 95 C205 45, 240 140, 285 88" fill="none" stroke="${lapis}" stroke-width="3.4" stroke-linecap="round"/>
        <path d="M90 104 L98 90 M155 102 L162 84 M222 92 L230 78" stroke="${ink}" stroke-width="1.8" stroke-linecap="round"/>
        <line x1="25" y1="138" x2="295" y2="138" stroke="${muted}" stroke-width="1" stroke-dasharray="4 4"/>
      `;
    } else if (motif === 'wyrm') {
      silhouette = `
        <path d="M45 130 C95 130, 100 68, 160 68 C220 68, 225 132, 275 108" fill="none" stroke="${ink}" stroke-width="3.6" stroke-linecap="round"/>
        <circle cx="160" cy="105" r="46" fill="none" stroke="${accent}" stroke-width="1" stroke-dasharray="3 3"/>
        <path d="M262 110 L288 102 L274 118" fill="none" stroke="${accent}" stroke-width="2"/>
      `;
    } else {
      silhouette = `
        <path d="M60 125 Q150 95 255 82" fill="none" stroke="${ink}" stroke-width="3.2" stroke-linecap="round"/>
        <path d="M165 92 L115 36 L195 72 L248 34 L205 88" fill="rgba(154,52,18,0.09)" stroke="${accent}" stroke-width="2"/>
        <path d="M145 105 L138 142 M162 100 L158 142 M205 94 L198 142 M222 92 L220 142" stroke="${ink}" stroke-width="2.2" stroke-linecap="round"/>
      `;
    }

    return `
      <svg viewBox="0 0 320 180" width="100%" height="100%" role="img" aria-label="${escapeHtml(specimen.name)} 形態學解剖示意圖版">
        <rect x="8" y="8" width="304" height="164" fill="none" stroke="#cfc6b6" stroke-width="1"/>
        <line x1="20" y1="26" x2="300" y2="26" stroke="#e4ddd0" stroke-width="1"/>
        <line x1="20" y1="156" x2="300" y2="156" stroke="#e4ddd0" stroke-width="1"/>
        <text x="22" y="21" font-family="IBM Plex Mono, monospace" font-size="8.5" fill="${muted}">${escapeHtml(specimen.id)} · ARCHIVAL MORPHOLOGY PLATE</text>
        ${silhouette}
        <text x="22" y="169" font-family="IBM Plex Mono, monospace" font-size="8" fill="${muted}">LEN ${specimen.lengthMeters}M · WING ${specimen.wingspanMeters}M · ${escapeHtml(specimen.anatomy)}</text>
      </svg>
    `;
  }

  function renderPlateVisual(specimen, className) {
    if (specimen.image) {
      const variantClass = specimen.photoVariant ? ' ' + specimen.photoVariant : '';
      return `
        <img
          src="${escapeHtml(specimen.image)}"
          alt="${escapeHtml(specimen.name)}（${escapeHtml(specimen.latinName)}）實景攝影紀錄"
          referrerpolicy="no-referrer"
          class="${className}${escapeHtml(variantClass)}"
          onerror="this.parentElement.innerHTML = window.__fallbackPlate('${escapeHtml(specimen.id)}')"
        />
      `;
    }
    return `<div class="card-svg-plate">${buildAnatomicalSvg(specimen)}</div>`;
  }

  window.__fallbackPlate = function (id) {
    const found = speciesList.find(function (item) {
      return item.id === id;
    });
    if (!found) {
      return '';
    }
    return '<div class="card-svg-plate">' + buildAnatomicalSvg(found) + '</div>';
  };

  function getFilteredAndSortedSpecies() {
    const query = state.search.trim().toLowerCase();

    const filtered = speciesList.filter(function (item) {
      if (state.category === 'bookmarked') {
        if (!state.bookmarks.includes(item.id)) {
          return false;
        }
      } else if (state.category !== 'all' && item.category !== state.category) {
        return false;
      }

      if (state.anatomy !== 'all' && item.anatomy !== state.anatomy) {
        return false;
      }

      if (query) {
        const vi = speciesViMap[item.id] || {};
        const haystack = [
          item.id,
          item.name,
          item.latinName,
          item.aliases,
          item.categoryLabel,
          item.origin,
          item.habitat,
          item.breathAbility,
          item.excerpt,
          vi.name || '',
          vi.aliases || '',
          vi.categoryLabel || '',
          vi.origin || '',
          vi.habitat || '',
          vi.breathAbility || '',
          vi.excerpt || ''
        ]
          .join(' ')
          .toLowerCase();
        if (!haystack.includes(query)) {
          return false;
        }
      }

      return true;
    });

    const sorted = filtered.slice();
    sorted.sort(function (a, b) {
      if (state.sort === 'length-desc') {
        return b.lengthMeters - a.lengthMeters;
      }
      if (state.sort === 'wingspan-desc') {
        return b.wingspanMeters - a.wingspanMeters;
      }
      if (state.sort === 'era-asc') {
        return a.eraYear - b.eraYear;
      }
      return a.id.localeCompare(b.id);
    });

    return sorted;
  }

  function updateBookmarkCounters() {
    const count = state.bookmarks.length;
    if (el.statBookmarkCount) {
      el.statBookmarkCount.textContent = state.lang === 'vi' ? count + ' loài' : count + ' 筆';
    }
    if (el.tabBookmarkCount) {
      el.tabBookmarkCount.textContent = String(count);
    }
  }

  function renderCatalog() {
    const items = getFilteredAndSortedSpecies();
    const hasFilters =
      state.search.trim() !== '' ||
      state.category !== 'all' ||
      state.anatomy !== 'all' ||
      state.sort !== 'id-asc';

    el.resultsCountText.textContent =
      state.lang === 'vi'
        ? 'Hiển thị ' + items.length + ' / ' + speciesList.length + ' hồ sơ loài'
        : '顯示 ' + items.length + ' / ' + speciesList.length + ' 筆館藏檔案';
    el.resetFiltersBtn.hidden = !hasFilters;

    if (items.length === 0) {
      el.catalogGrid.hidden = true;
      el.catalogTableWrap.hidden = true;
      el.emptyState.hidden = false;
      return;
    }

    el.emptyState.hidden = true;

    if (state.viewMode === 'grid') {
      el.catalogGrid.hidden = false;
      el.catalogTableWrap.hidden = true;
      el.catalogGrid.innerHTML = items.map(renderCardHtml).join('');
    } else {
      el.catalogGrid.hidden = true;
      el.catalogTableWrap.hidden = false;
      el.catalogTableBody.innerHTML = items.map(renderTableRowHtml).join('');
    }
  }

  function renderCardHtml(rawItem) {
    const item = getLocalizedSpecies(rawItem);
    const isBookmarked = state.bookmarks.includes(item.id);
    const isCompared = state.compareIds.includes(item.id);
    const isVi = state.lang === 'vi';

    return `
      <article class="specimen-card" data-id="${escapeHtml(item.id)}">
        <button
          type="button"
          class="card-media-trigger js-open-specimen"
          data-id="${escapeHtml(item.id)}"
          aria-label="${escapeHtml(item.name)}"
        >
          ${renderPlateVisual(item, 'card-media-img')}
        </button>

        <div class="card-body">
          <div class="card-meta-line">
            <span class="tabular-nums">${escapeHtml(item.id)}</span>
            <span aria-hidden="true">·</span>
            <span>${escapeHtml(item.categoryLabel)}</span>
            <span aria-hidden="true">·</span>
            <span>${escapeHtml(item.origin)}</span>
          </div>

          <button type="button" class="card-title-btn js-open-specimen" data-id="${escapeHtml(item.id)}">
            <h3 class="card-title">${escapeHtml(item.name)}</h3>
          </button>
          <p class="card-latin">${escapeHtml(item.latinName)}</p>
          <p class="card-excerpt">${escapeHtml(item.excerpt)}</p>

          <dl class="card-specs-strip">
            <div class="mini-spec">
              <dt>${isVi ? 'Cấu trúc chi' : '肢體構型'}</dt>
              <dd>${escapeHtml(item.anatomy)}</dd>
            </div>
            <div class="mini-spec">
              <dt>${isVi ? 'Chiều dài TB' : '平均體長'}</dt>
              <dd class="tabular-nums">${escapeHtml(formatLength(item.lengthMeters))}</dd>
            </div>
          </dl>

          <div class="card-actions">
            <button type="button" class="text-action-btn js-open-specimen" data-id="${escapeHtml(item.id)}">
              ${isVi ? 'Xem chi tiết →' : '檢視完整考據 →'}
            </button>

            <div class="card-icon-actions">
              <button
                type="button"
                class="icon-action-btn js-view-3d"
                data-id="${escapeHtml(item.id)}"
              >
                3D
              </button>
              <button
                type="button"
                class="icon-action-btn js-mount-dragon"
                data-id="${escapeHtml(item.id)}"
              >
                ${isVi ? 'Cưỡi' : '騎乘'}
              </button>
              <button
                type="button"
                class="icon-action-btn js-toggle-bookmark ${isBookmarked ? 'is-active' : ''}"
                data-id="${escapeHtml(item.id)}"
                aria-pressed="${isBookmarked}"
              >
                ${isBookmarked ? (isVi ? 'Đã lưu' : '已收藏') : (isVi ? 'Lưu' : '收藏')}
              </button>
              <button
                type="button"
                class="icon-action-btn js-toggle-compare ${isCompared ? 'is-active' : ''}"
                data-id="${escapeHtml(item.id)}"
                aria-pressed="${isCompared}"
              >
                ${isCompared ? (isVi ? 'Đang so' : '對比中') : (isVi ? 'So sánh' : '對比')}
              </button>
            </div>
          </div>
        </div>
      </article>
    `;
  }

  function renderTableRowHtml(rawItem) {
    const item = getLocalizedSpecies(rawItem);
    const isVi = state.lang === 'vi';
    return `
      <tr>
        <td class="tabular-nums">${escapeHtml(item.id)}</td>
        <td class="table-name-cell">
          <strong>${escapeHtml(item.name)}</strong>
          <span>${escapeHtml(item.latinName)}</span>
        </td>
        <td><code>${escapeHtml(item.category)}/</code></td>
        <td>${escapeHtml(item.origin)}</td>
        <td>${escapeHtml(item.anatomy)}</td>
        <td class="num-col tabular-nums">${escapeHtml(formatLength(item.lengthMeters))}</td>
        <td class="num-col tabular-nums">${escapeHtml(formatEraShort(item.eraYear))}</td>
        <td>
          <button type="button" class="text-action-btn js-open-specimen" data-id="${escapeHtml(item.id)}">
            ${isVi ? 'Mở hồ sơ' : '調閱檔案'}
          </button>
        </td>
      </tr>
    `;
  }

  function renderTaxonomyFolders() {
    const isVi = state.lang === 'vi';
    el.taxonomyFolderGrid.innerHTML = taxonomyList
      .map(function (rawFolder) {
        const folder = getLocalizedTaxonomy(rawFolder);
        const count = speciesList.filter(function (s) {
          return s.category === folder.id;
        }).length;

        return `
          <button type="button" class="folder-card js-select-folder" data-category="${escapeHtml(folder.id)}">
            <div>
              <div class="folder-thumb-wrap">
                <img
                  src="${escapeHtml(folder.representativeImage)}"
                  alt="${escapeHtml(folder.name)}"
                  referrerpolicy="no-referrer"
                  class="folder-thumb-img"
                />
              </div>
              <div class="folder-path-line">
                <span>${escapeHtml(folder.folderPath)}</span>
                <span class="tabular-nums">${count} ${isVi ? 'loài' : '筆物種'}</span>
              </div>
              <h3 class="folder-title">${escapeHtml(folder.name)}</h3>
              <p class="folder-desc">${escapeHtml(folder.description)}</p>
            </div>
            <div class="folder-footer">
              <span>${isVi ? 'Thư mục ảnh cục bộ' : '對應本地圖片資料夾'}</span>
              <span class="folder-action-label">${isVi ? 'Lọc phân ngành →' : '篩選此分類 →'}</span>
            </div>
          </button>
        `;
      })
      .join('');
  }

  function renderComparisonSection() {
    const isVi = state.lang === 'vi';
    const maxLength = Math.max.apply(
      null,
      speciesList.map(function (s) {
        return s.lengthMeters;
      })
    );
    const maxWing = Math.max.apply(
      null,
      speciesList.map(function (s) {
        return s.wingspanMeters;
      })
    );

    // Slot selectors
    el.compareSlotSelectors.innerHTML = state.compareIds
      .map(function (selectedId, idx) {
        const options = speciesList
          .map(function (rawSp) {
            const sp = getLocalizedSpecies(rawSp);
            return `<option value="${escapeHtml(sp.id)}" ${sp.id === selectedId ? 'selected' : ''}>${escapeHtml(sp.id)} · ${escapeHtml(sp.name)}</option>`;
          })
          .join('');
        return `
          <div class="select-group">
            <label for="compare-slot-${idx}" class="select-label">${isVi ? 'Cột đối chiếu ' : '對比欄 '}${idx + 1}</label>
            <select id="compare-slot-${idx}" class="control-select js-compare-slot-select" data-slot="${idx}">
              ${options}
            </select>
          </div>
        `;
      })
      .join('');

    // Comparison cards
    el.comparisonBoard.innerHTML = state.compareIds
      .map(function (id) {
        const raw = speciesList.find(function (s) {
          return s.id === id;
        });
        if (!raw) {
          return '';
        }
        const item = getLocalizedSpecies(raw);

        const lenPct = Math.round((item.lengthMeters / maxLength) * 100);
        const wingPct = maxWing > 0 ? Math.round((item.wingspanMeters / maxWing) * 100) : 0;

        return `
          <div class="compare-column">
            <div class="compare-header">
              <h3 class="compare-title">${escapeHtml(item.name)}</h3>
              <p class="compare-sub">${escapeHtml(item.latinName)} · ${escapeHtml(item.origin)}</p>
            </div>

            <div class="compare-bars">
              <div>
                <div class="bar-row-label">
                  <span>${isVi ? 'Chiều dài TB' : '平均體長'}</span>
                  <span class="tabular-nums">${escapeHtml(formatLength(item.lengthMeters))}</span>
                </div>
                <div class="bar-track">
                  <div class="bar-fill" style="width: ${lenPct}%"></div>
                </div>
              </div>

              <div>
                <div class="bar-row-label">
                  <span>${isVi ? 'Sải cánh ước tính' : '估計翼展'}</span>
                  <span class="tabular-nums">${escapeHtml(formatWingspan(item.wingspanMeters))}</span>
                </div>
                <div class="bar-track">
                  <div class="bar-fill bar-fill-lapis" style="width: ${wingPct}%"></div>
                </div>
              </div>
            </div>

            <dl class="compare-dl">
              <div class="compare-dl-row">
                <dt>${isVi ? 'Phân ngành' : '分類亞門'}</dt>
                <dd>${escapeHtml(item.categoryLabel)}</dd>
              </div>
              <div class="compare-dl-row">
                <dt>${isVi ? 'Cấu trúc chi' : '肢體構型'}</dt>
                <dd>${escapeHtml(item.anatomy)}</dd>
              </div>
              <div class="compare-dl-row">
                <dt>${isVi ? 'Sinh cảnh' : '棲息生態'}</dt>
                <dd>${escapeHtml(item.habitat)}</dd>
              </div>
              <div class="compare-dl-row">
                <dt>${isVi ? 'Năng lực cốt lõi' : '核心能力'}</dt>
                <dd>${escapeHtml(item.breathAbility)}</dd>
              </div>
            </dl>
          </div>
        `;
      })
      .join('');
  }

  function setCategory(category) {
    state.category = category;
    el.categoryTabs.forEach(function (tab) {
      const active = tab.dataset.category === category;
      tab.classList.toggle('is-active', active);
      tab.setAttribute('aria-selected', String(active));
    });
    renderCatalog();
  }

  function resetAllFilters() {
    state.search = '';
    state.category = 'all';
    state.anatomy = 'all';
    state.sort = 'id-asc';
    el.searchInput.value = '';
    el.anatomySelect.value = 'all';
    el.sortSelect.value = 'id-asc';
    setCategory('all');
  }

  function toggleBookmark(id) {
    const idx = state.bookmarks.indexOf(id);
    if (idx === -1) {
      state.bookmarks.push(id);
    } else {
      state.bookmarks.splice(idx, 1);
    }
    saveBookmarks();
    updateBookmarkCounters();
    renderCatalog();
    if (state.activeModalId === id) {
      syncModalActionButtons(id);
    }
  }

  function toggleCompare(id) {
    const idx = state.compareIds.indexOf(id);
    if (idx !== -1) {
      if (state.compareIds.length > 1) {
        state.compareIds.splice(idx, 1);
        const fallback = speciesList.find(function (s) {
          return !state.compareIds.includes(s.id);
        });
        if (fallback) {
          state.compareIds.push(fallback.id);
        }
      }
    } else {
      state.compareIds.pop();
      state.compareIds.unshift(id);
    }
    renderCatalog();
    renderComparisonSection();
    if (state.activeModalId === id) {
      syncModalActionButtons(id);
    }
  }

  function syncModalActionButtons(id) {
    const isBookmarked = state.bookmarks.includes(id);
    const isCompared = state.compareIds.includes(id);
    const isVi = state.lang === 'vi';

    el.modalBookmarkBtn.textContent = isBookmarked ? (isVi ? 'Đã lưu' : '已收藏書籤') : (isVi ? 'Lưu mục' : '收藏書籤');
    el.modalCompareBtn.textContent = isCompared ? (isVi ? 'Đang so sánh' : '已加入對比') : (isVi ? 'So sánh' : '加入對比');
  }

  function openSpecimenModal(id, updateHash) {
    const rawItem = speciesList.find(function (s) {
      return s.id === id;
    });
    if (!rawItem) {
      return;
    }
    const item = getLocalizedSpecies(rawItem);
    const isVi = state.lang === 'vi';

    state.activeModalId = id;
    state.modalZoomed = false;
    state.modalLiveMotion = state.motionEnabled;
    el.modalPlateBox.classList.remove('is-zoomed');
    el.modalPlateBox.classList.toggle('is-live-motion', state.modalLiveMotion);
    el.modalZoomBtn.textContent = t('zoomIn');
    el.modalZoomBtn.hidden = !item.image;
    el.modalLiveBtn.hidden = !item.image;
    el.modalLiveBtn.textContent = state.modalLiveMotion ? t('liveOn') : t('liveOff');
    el.modalLiveBtn.classList.toggle('is-active', state.modalLiveMotion);
    el.modalLiveBtn.setAttribute('aria-pressed', String(state.modalLiveMotion));

    el.modalAccession.textContent = item.id;
    el.modalCategoryName.textContent = item.categoryLabel;
    el.modalTitle.textContent = item.name;
    el.modalLatin.textContent = item.latinName;
    el.modalAliases.textContent = (isVi ? 'Tên khác: ' : '別稱：') + item.aliases;
    el.modalFolderPath.textContent = item.folderPath;
    el.modalPlateBox.innerHTML = renderPlateVisual(item, 'modal-plate-img');

    el.modalSpecsDl.innerHTML = `
      <div class="accession-row"><dt>${isVi ? 'Nguồn gốc văn hóa' : '地理與文化起源'}</dt><dd>${escapeHtml(item.origin)}</dd></div>
      <div class="accession-row"><dt>${isVi ? 'Cấu trúc chi & cánh' : '肢體與翼膜構造'}</dt><dd>${escapeHtml(item.limbsCount)}</dd></div>
      <div class="accession-row"><dt>${isVi ? 'Chiều dài trung bình' : '平均體長規模'}</dt><dd class="tabular-nums">${escapeHtml(formatLength(item.lengthMeters))}</dd></div>
      <div class="accession-row"><dt>${isVi ? 'Sải cánh ước tính' : '估計翼展寬度'}</dt><dd class="tabular-nums">${escapeHtml(formatWingspan(item.wingspanMeters))}</dd></div>
      <div class="accession-row"><dt>${isVi ? 'Sinh cảnh chính' : '主要棲息生態'}</dt><dd>${escapeHtml(item.habitat)}</dd></div>
      <div class="accession-row"><dt>${isVi ? 'Hơi thở & năng lực' : '吐息與特殊能力'}</dt><dd>${escapeHtml(item.breathAbility)}</dd></div>
      <div class="accession-row"><dt>${isVi ? 'Khẩu phần ăn thịt' : '肉食食性偏好'}</dt><dd>${escapeHtml(item.diet)}</dd></div>
      <div class="accession-row"><dt>${isVi ? 'Niên đại ghi chép' : '文獻首見紀年'}</dt><dd>${escapeHtml(item.eraLabel)}</dd></div>
    `;

    el.modalEssay.textContent = item.essay;
    el.modalCitation.textContent = item.citation;

    syncModalActionButtons(id);

    el.modal.hidden = false;
    document.body.style.overflow = 'hidden';

    if (updateHash) {
      window.history.replaceState(null, '', '#specimen/' + encodeURIComponent(id));
    }
    el.modalCloseBtn.focus();
  }

  function closeSpecimenModal(clearHash) {
    if (el.modal.hidden) {
      return;
    }
    el.modal.hidden = true;
    state.activeModalId = null;
    document.body.style.overflow = '';
    if (clearHash && window.location.hash.startsWith('#specimen/')) {
      window.history.replaceState(null, '', '#catalog');
    }
  }

  function stepModalSpecimen(direction) {
    if (!state.activeModalId) {
      return;
    }
    const idx = speciesList.findIndex(function (s) {
      return s.id === state.activeModalId;
    });
    if (idx === -1) {
      return;
    }
    const nextIdx = (idx + direction + speciesList.length) % speciesList.length;
    openSpecimenModal(speciesList[nextIdx].id, true);
  }

  function handleHashRoute() {
    const hash = window.location.hash || '';
    if (hash.startsWith('#specimen/')) {
      const id = decodeURIComponent(hash.replace('#specimen/', ''));
      if (speciesList.some(function (s) { return s.id === id; })) {
        openSpecimenModal(id, false);
        return;
      }
    }
    closeSpecimenModal(false);
  }

  function bindEvents() {
    el.searchInput.addEventListener('input', function (e) {
      state.search = e.target.value;
      renderCatalog();
    });

    el.anatomySelect.addEventListener('change', function (e) {
      state.anatomy = e.target.value;
      renderCatalog();
    });

    el.sortSelect.addEventListener('change', function (e) {
      state.sort = e.target.value;
      renderCatalog();
    });

    el.viewGridBtn.addEventListener('click', function () {
      state.viewMode = 'grid';
      el.viewGridBtn.classList.add('is-active');
      el.viewTableBtn.classList.remove('is-active');
      el.viewGridBtn.setAttribute('aria-pressed', 'true');
      el.viewTableBtn.setAttribute('aria-pressed', 'false');
      renderCatalog();
    });

    el.viewTableBtn.addEventListener('click', function () {
      state.viewMode = 'table';
      el.viewTableBtn.classList.add('is-active');
      el.viewGridBtn.classList.remove('is-active');
      el.viewTableBtn.setAttribute('aria-pressed', 'true');
      el.viewGridBtn.setAttribute('aria-pressed', 'false');
      renderCatalog();
    });

    el.categoryTabs.forEach(function (tab) {
      tab.addEventListener('click', function () {
        setCategory(tab.dataset.category || 'all');
      });
    });

    el.resetFiltersBtn.addEventListener('click', resetAllFilters);
    el.emptyResetBtn.addEventListener('click', resetAllFilters);

    // Event delegation for catalog grid & table
    document.addEventListener('click', function (e) {
      const openBtn = e.target.closest('.js-open-specimen');
      if (openBtn) {
        openSpecimenModal(openBtn.dataset.id, true);
        return;
      }

      const bookmarkBtn = e.target.closest('.js-toggle-bookmark');
      if (bookmarkBtn) {
        toggleBookmark(bookmarkBtn.dataset.id);
        return;
      }

      const compareBtn = e.target.closest('.js-toggle-compare');
      if (compareBtn) {
        toggleCompare(compareBtn.dataset.id);
        return;
      }

      const folderCard = e.target.closest('.js-select-folder');
      if (folderCard) {
        const cat = folderCard.dataset.category;
        setCategory(cat);
        document.getElementById('catalog').scrollIntoView({ behavior: 'smooth' });
        return;
      }

      const view3dBtn = e.target.closest('.js-view-3d');
      if (view3dBtn) {
        window.dispatchEvent(
          new CustomEvent('dragon:select3d', {
            detail: { id: view3dBtn.dataset.id, scrollIntoView: true }
          })
        );
        return;
      }

      const mountBtn = e.target.closest('.js-mount-dragon');
      if (mountBtn) {
        selectArenaMount(mountBtn.dataset.id, true);
      }
    });

    // Comparison slot dropdowns
    el.compareSlotSelectors.addEventListener('change', function (e) {
      if (!e.target.classList.contains('js-compare-slot-select')) {
        return;
      }
      const slot = Number(e.target.dataset.slot);
      state.compareIds[slot] = e.target.value;
      renderCatalog();
      renderComparisonSection();
    });

    el.resetCompareBtn.addEventListener('click', function () {
      state.compareIds = [...DEFAULT_COMPARE_IDS];
      renderCatalog();
      renderComparisonSection();
    });

    // Random specimen button in top bar
    el.randomSpecimenBtn.addEventListener('click', function () {
      const randomIndex = Math.floor(Math.random() * speciesList.length);
      openSpecimenModal(speciesList[randomIndex].id, true);
    });

    // Mobile nav toggle
    el.mobileMenuToggle.addEventListener('click', function () {
      const expanded = el.mobileMenuToggle.getAttribute('aria-expanded') === 'true';
      el.mobileMenuToggle.setAttribute('aria-expanded', String(!expanded));
      el.mobileNavDrawer.hidden = expanded;
    });

    el.mobileNavDrawer.addEventListener('click', function (e) {
      if (e.target.closest('.mobile-nav-link')) {
        el.mobileMenuToggle.setAttribute('aria-expanded', 'false');
        el.mobileNavDrawer.hidden = true;
      }
    });

    // Modal handlers
    el.modalCloseBtn.addEventListener('click', function () {
      closeSpecimenModal(true);
    });

    el.modal.addEventListener('click', function (e) {
      if (e.target === el.modal) {
        closeSpecimenModal(true);
      }
    });

    el.modalBookmarkBtn.addEventListener('click', function () {
      if (state.activeModalId) {
        toggleBookmark(state.activeModalId);
      }
    });

    el.modalCompareBtn.addEventListener('click', function () {
      if (state.activeModalId) {
        toggleCompare(state.activeModalId);
      }
    });

    el.modalZoomBtn.addEventListener('click', function () {
      state.modalZoomed = !state.modalZoomed;
      el.modalPlateBox.classList.toggle('is-zoomed', state.modalZoomed);
      el.modalZoomBtn.textContent = state.modalZoomed ? t('zoomOut') : t('zoomIn');
    });

    el.modalLiveBtn.addEventListener('click', function () {
      state.modalLiveMotion = !state.modalLiveMotion;
      el.modalPlateBox.classList.toggle('is-live-motion', state.modalLiveMotion);
      el.modalLiveBtn.textContent = state.modalLiveMotion ? t('liveOn') : t('liveOff');
      el.modalLiveBtn.classList.toggle('is-active', state.modalLiveMotion);
      el.modalLiveBtn.setAttribute('aria-pressed', String(state.modalLiveMotion));
    });

    [el.heroMotionToggle, el.toolbarMotionToggle].forEach(function (btn) {
      if (!btn) {
        return;
      }
      btn.addEventListener('click', function () {
        state.motionEnabled = !state.motionEnabled;
        applyMotionMode();
      });
    });

    document.querySelectorAll('.js-lang-btn').forEach(function (btn) {
      btn.addEventListener('click', function () {
        applyLanguage(btn.dataset.lang || 'zh');
      });
    });

    // Interactive 3D perspective tilt on specimen cards when Dynamic Mode is enabled
    el.catalogGrid.addEventListener('pointermove', function (e) {
      if (!state.motionEnabled || e.pointerType === 'touch') {
        return;
      }
      const card = e.target.closest('.specimen-card');
      if (!card) {
        return;
      }
      const rect = card.getBoundingClientRect();
      const x = (e.clientX - rect.left) / rect.width - 0.5;
      const y = (e.clientY - rect.top) / rect.height - 0.5;
      card.style.transform =
        'perspective(900px) rotateX(' +
        (-y * 4.5).toFixed(2) +
        'deg) rotateY(' +
        (x * 4.5).toFixed(2) +
        'deg) translate3d(0, -3px, 0)';
    });

    el.catalogGrid.addEventListener('pointerout', function (e) {
      const card = e.target.closest('.specimen-card');
      if (card && (!e.relatedTarget || !card.contains(e.relatedTarget))) {
        card.style.transform = '';
      }
    });

    if (el.modal3dBtn) {
      el.modal3dBtn.addEventListener('click', function () {
        if (state.activeModalId) {
          const id = state.activeModalId;
          closeSpecimenModal(true);
          window.dispatchEvent(
            new CustomEvent('dragon:select3d', {
              detail: { id: id, scrollIntoView: true }
            })
          );
        }
      });
    }

    el.modalRideBtn.addEventListener('click', function () {
      if (state.activeModalId) {
        const id = state.activeModalId;
        closeSpecimenModal(true);
        selectArenaMount(id, true);
      }
    });

    el.modalPrevBtn.addEventListener('click', function () {
      stepModalSpecimen(-1);
    });

    el.modalNextBtn.addEventListener('click', function () {
      stepModalSpecimen(1);
    });

    document.addEventListener('keydown', function (e) {
      if (!el.modal.hidden) {
        if (e.key === 'Escape') {
          closeSpecimenModal(true);
        } else if (e.key === 'ArrowLeft') {
          stepModalSpecimen(-1);
        } else if (e.key === 'ArrowRight') {
          stepModalSpecimen(1);
        }
        return;
      }

      const inside3d = document.activeElement && document.activeElement.closest('#dragon-3d-studio');
      if (!inside3d && (state.arena.isRiding || document.activeElement === el.arenaStage)) {
        const key = e.key.toLowerCase();
        if (key === 'w' || e.key === 'ArrowUp') {
          e.preventDefault();
          handleFlightCommand('up');
        } else if (key === 's' || e.key === 'ArrowDown') {
          e.preventDefault();
          handleFlightCommand('down');
        } else if (key === 'a' || e.key === 'ArrowLeft') {
          e.preventDefault();
          handleFlightCommand('left');
        } else if (key === 'd' || e.key === 'ArrowRight') {
          e.preventDefault();
          handleFlightCommand('right');
        } else if (e.key === 'Shift') {
          handleFlightCommand('boost');
        } else if (e.code === 'Space') {
          e.preventDefault();
          triggerDragonBreath();
        }
      }
    });

    // Arena controls
    el.arenaMountSelect.addEventListener('change', function (e) {
      selectArenaMount(e.target.value, false);
    });

    el.preyButtons.forEach(function (btn) {
      btn.addEventListener('click', function () {
        state.arena.selectedPrey = btn.dataset.prey || 'beef';
        el.preyButtons.forEach(function (b) {
          const active = b === btn;
          b.classList.toggle('is-active', active);
          b.setAttribute('aria-checked', String(active));
        });
      });
    });

    el.arenaFeedBtn.addEventListener('click', function () {
      throwPreyToMount(state.arena.selectedPrey);
    });

    el.arenaHuntToggle.addEventListener('click', function () {
      state.arena.autoHunt = !state.arena.autoHunt;
      el.arenaHuntToggle.textContent = state.arena.autoHunt ? t('arenaHuntOn') : t('arenaHuntOff');
      el.arenaHuntToggle.classList.toggle('is-active', state.arena.autoHunt);
      el.arenaHuntToggle.setAttribute('aria-pressed', String(state.arena.autoHunt));
      const isVi = state.lang === 'vi';
      setArenaLog(
        state.arena.autoHunt
          ? (isVi ? 'Đã bật tự động săn mồi: thú cưỡi sẽ tự khóa mục tiêu và nuốt con mồi xuất hiện.' : '已啟動自動獵食巡航：座騎將主動鎖定並俯衝吞食出現的肉食獵物。')
          : (isVi ? 'Đã tắt chế độ tự động săn mồi.' : '已關閉自動獵食巡航。')
      );
    });

    el.arenaRideToggle.addEventListener('click', function () {
      toggleRidingMode();
    });

    el.arenaBreathBtn.addEventListener('click', function () {
      triggerDragonBreath();
    });

    el.flightKeys.forEach(function (btn) {
      btn.addEventListener('click', function () {
        handleFlightCommand(btn.dataset.cmd);
      });
    });

    window.addEventListener('hashchange', handleHashRoute);
  }

  // ==========================================================================
  // Interactive Dragon Riding & Carnivore Feeding Engine
  // ==========================================================================
  function getActiveMount() {
    const raw =
      speciesList.find(function (s) {
        return s.id === state.arena.mountId;
      }) || speciesList[0];
    return getLocalizedSpecies(raw);
  }

  function setArenaLog(msg) {
    if (el.arenaEventLog) {
      el.arenaEventLog.textContent = msg;
    }
  }

  function populateMountSelect() {
    if (!el.arenaMountSelect) {
      return;
    }
    const isVi = state.lang === 'vi';
    el.arenaMountSelect.innerHTML = speciesList
      .map(function (rawSp) {
        const sp = getLocalizedSpecies(rawSp);
        return `<option value="${escapeHtml(sp.id)}" ${sp.id === state.arena.mountId ? 'selected' : ''}>${escapeHtml(sp.id)} · ${escapeHtml(sp.name)}（${isVi ? 'Tối đa ' : '極速 '}${sp.maxSpeedKmh} km/h）</option>`;
      })
      .join('');
  }

  function selectArenaMount(id, scrollIntoView) {
    const rawMount = speciesList.find(function (s) {
      return s.id === id;
    });
    if (!rawMount) {
      return;
    }
    const mount = getLocalizedSpecies(rawMount);
    const isVi = state.lang === 'vi';
    state.arena.mountId = mount.id;
    state.arena.pitch = 0;
    state.arena.roll = 0;
    if (el.arenaMountSelect) {
      el.arenaMountSelect.value = mount.id;
    }
    if (el.arenaDragonImg) {
      el.arenaDragonImg.src = mount.image;
      el.arenaDragonImg.alt = mount.name;
      el.arenaDragonImg.className = 'arena-dragon-img' + (mount.photoVariant ? ' ' + mount.photoVariant : '');
    }
    if (el.arenaMountName) {
      el.arenaMountName.textContent = mount.name;
    }
    if (el.arenaDietInfo) {
      const favLabel = getPreyLabel(mount.favoritePrey || 'beef');
      el.arenaDietInfo.textContent = mount.diet + (isVi ? ' (Khoái khẩu: ' : '（最愛投餵：') + favLabel + (isVi ? ')' : '）');
    }
    if (state.arena.isRiding) {
      state.arena.speed = Math.round(mount.maxSpeedKmh * 0.6);
    }
    updateArenaHud();
    setArenaLog(
      isVi
        ? 'Đã chọn thú cưỡi "' + mount.name + '". Hãy ném thịt cho ăn hoặc nhấn "Cất cánh cưỡi rồng" (hỗ trợ W A S D & Space).'
        : '已切換座騎為「' + mount.name + '」。可投餵肉食或點擊「跨騎起飛」開始操控。'
    );
    if (scrollIntoView) {
      document.getElementById('dragon-arena').scrollIntoView({ behavior: 'smooth' });
    }
  }

  function toggleRidingMode() {
    const mount = getActiveMount();
    const stats = getMountStats(mount.id);
    const isVi = state.lang === 'vi';
    if (!state.arena.isRiding && stats.stamina < 10) {
      setArenaLog(
        isVi
          ? mount.name + ' quá đói và kiệt sức, hãy ném thịt cho ăn trước khi cất cánh!'
          : mount.name + ' 飽食體力過低，請先投餵肉食恢復體力後再跨騎起飛！'
      );
      return;
    }
    state.arena.isRiding = !state.arena.isRiding;
    if (state.arena.isRiding) {
      state.arena.altitude = mount.category === 'sea-serpent' ? -45 : 320;
      state.arena.speed = Math.round(mount.maxSpeedKmh * 0.62);
      el.arenaRideToggle.textContent = t('arenaRideStop');
      el.arenaRideToggle.setAttribute('aria-pressed', 'true');
      setArenaLog(
        isVi
          ? 'Đã cưỡi "' + mount.name + '" cất cánh! Dùng W A S D / phím mũi tên để điều hướng, Space để phun hơi thở.'
          : '已跨騎「' + mount.name + '」升空巡航！可使用方向鍵或 W A S D 調整姿態，空白鍵施放龍息。'
      );
      el.arenaStage.focus();
    } else {
      state.arena.altitude = 0;
      state.arena.speed = 0;
      state.arena.pitch = 0;
      state.arena.roll = 0;
      el.arenaRideToggle.textContent = t('arenaRideStart');
      el.arenaRideToggle.setAttribute('aria-pressed', 'false');
      setArenaLog(isVi ? 'Thú cưỡi đã hạ cánh nghỉ ngơi.' : '座騎已降落休憩。');
    }
    updateArenaHud();
  }

  function handleFlightCommand(cmd) {
    const mount = getActiveMount();
    const stats = getMountStats(mount.id);
    const isVi = state.lang === 'vi';
    if (!state.arena.isRiding) {
      toggleRidingMode();
      if (!state.arena.isRiding) {
        return;
      }
    }
    if (cmd === 'up') {
      state.arena.altitude = Math.min(2400, state.arena.altitude + 120);
      state.arena.pitch = -6;
    } else if (cmd === 'down') {
      state.arena.altitude = Math.max(mount.category === 'sea-serpent' ? -300 : 40, state.arena.altitude - 120);
      state.arena.pitch = 6;
    } else if (cmd === 'left') {
      state.arena.roll = -7;
    } else if (cmd === 'right') {
      state.arena.roll = 7;
    } else if (cmd === 'boost') {
      if (stats.stamina < 8) {
        setArenaLog(
          isVi
            ? mount.name + ' không đủ thể lực để tăng tốc! Hãy ném thêm thịt ngay.'
            : mount.name + ' 體力不足，無法展翼衝刺！請立刻投餵肉類補給。'
        );
        return;
      }
      stats.stamina = Math.max(0, stats.stamina - 8);
      saveRiderStats();
      state.arena.boostTimer = 1.6;
      state.arena.speed = mount.maxSpeedKmh;
      spawnBreathParticles(mount.elementType, 18);
      setArenaLog(
        isVi
          ? mount.name + ' tăng tốc tối đa đạt ' + mount.maxSpeedKmh + ' km/h!'
          : mount.name + ' 全力展翼衝刺！時速突破 ' + mount.maxSpeedKmh + ' km/h。'
      );
    }
    updateArenaHud();
  }

  function throwPreyToMount(preyKey) {
    const mount = getActiveMount();
    const prey = PREY_DATA[preyKey] || PREY_DATA.beef;
    const label = getPreyLabel(preyKey);
    const width = el.arenaCanvas.width || 640;
    const height = el.arenaCanvas.height || 400;

    state.arena.flyingPrey.push({
      key: preyKey,
      label: label,
      color: prey.color,
      x: width * 0.88,
      y: height * 0.85,
      vx: -width * 0.55,
      vy: -height * 0.65,
      targetX: width * 0.48,
      targetY: height * 0.44
    });

    setArenaLog(
      state.lang === 'vi'
        ? 'Đã ném ' + label + ' cho "' + mount.name + '"!'
        : '已向「' + mount.name + '」投擲 ' + label + '！'
    );
  }

  function consumePrey(preyKey) {
    const mount = getActiveMount();
    const stats = getMountStats(mount.id);
    const prey = PREY_DATA[preyKey] || PREY_DATA.beef;
    const label = getPreyLabel(preyKey);
    const isVi = state.lang === 'vi';
    const isFavorite = mount.favoritePrey === preyKey;
    const staminaBonus = isFavorite ? prey.staminaGain + 12 : prey.staminaGain;
    const bondBonus = isFavorite ? prey.bondGain + 5 : prey.bondGain;

    stats.stamina = Math.min(100, stats.stamina + staminaBonus);
    stats.bond = Math.min(100, stats.bond + bondBonus);
    stats.fedCount += 1;
    saveRiderStats();

    el.arenaStage.classList.remove('is-lunging');
    void el.arenaStage.offsetWidth;
    el.arenaStage.classList.add('is-lunging');

    spawnMeatSplash(prey.color);
    updateArenaHud();
    setArenaLog(
      isVi
        ? mount.name + ' đớp gọn ' + label + (isFavorite ? ' (Món khoái khẩu!)' : '') + ', Thể lực +' + staminaBonus + '%, Thân mật +' + bondBonus + '%.'
        : mount.name + ' 一口咬碎吞下 ' + label + (isFavorite ? '（極為合胃口！）' : '') + '，體力 +' + staminaBonus + '%，騎乘親密度 +' + bondBonus + '%。'
    );
  }

  function triggerDragonBreath() {
    const mount = getActiveMount();
    const stats = getMountStats(mount.id);
    const isVi = state.lang === 'vi';
    if (stats.stamina < 6) {
      setArenaLog(
        isVi
          ? mount.name + ' đã cạn thể lực để phun hơi thở rồng! Hãy cho ăn thịt.'
          : mount.name + ' 體力耗盡，無法施放龍息！請先餵食鮮肉。'
      );
      return;
    }
    stats.stamina = Math.max(0, stats.stamina - 6);
    saveRiderStats();
    spawnBreathParticles(mount.elementType, 42);
    el.arenaStage.classList.remove('is-lunging');
    void el.arenaStage.offsetWidth;
    el.arenaStage.classList.add('is-lunging');
    updateArenaHud();
    setArenaLog(
      isVi
        ? mount.name + ' gầm vang và giải phóng "' + mount.breathAbility + '"!'
        : mount.name + ' 咆哮並釋放「' + mount.breathAbility + '」！'
    );
  }

  function spawnMeatSplash(color) {
    const width = el.arenaCanvas.width || 640;
    const height = el.arenaCanvas.height || 400;
    for (let i = 0; i < 20; i++) {
      const angle = Math.random() * Math.PI * 2;
      const spd = 60 + Math.random() * 140;
      state.arena.particles.push({
        x: width * 0.48,
        y: height * 0.44,
        vx: Math.cos(angle) * spd,
        vy: Math.sin(angle) * spd - 30,
        radius: 3 + Math.random() * 4,
        life: 0.7 + Math.random() * 0.3,
        maxLife: 1,
        color: i % 3 === 0 ? '#f59e0b' : color
      });
    }
  }

  function spawnBreathParticles(elementType, count) {
    const width = el.arenaCanvas.width || 640;
    const height = el.arenaCanvas.height || 400;
    const paletteMap = {
      fire: ['#ef4444', '#f97316', '#facc15'],
      storm: ['#38bdf8', '#e0f2fe', '#60a5fa'],
      water: ['#0ea5e9', '#bae6fd', '#0284c7'],
      venom: ['#84cc16', '#22c55e', '#4d7c0f'],
      wind: ['#34d399', '#fde047', '#a7f3d0']
    };
    const colors = paletteMap[elementType] || paletteMap.fire;
    for (let i = 0; i < count; i++) {
      const spread = (Math.random() - 0.5) * 0.65;
      const spd = 220 + Math.random() * 240;
      state.arena.particles.push({
        x: width * 0.42,
        y: height * 0.45,
        vx: Math.cos(spread) * spd,
        vy: Math.sin(spread) * spd - 20,
        radius: 5 + Math.random() * 10,
        life: 0.9 + Math.random() * 0.5,
        maxLife: 1.4,
        color: colors[i % colors.length]
      });
    }
  }

  function updateArenaHud() {
    const mount = getActiveMount();
    const stats = getMountStats(mount.id);
    const st = Math.round(stats.stamina);
    const bd = Math.round(stats.bond);
    const isVi = state.lang === 'vi';

    el.arenaStatusText.textContent = state.arena.isRiding
      ? state.arena.boostTimer > 0
        ? (isVi ? 'Đang tăng tốc hết cỡ' : '展翼全速衝刺中')
        : mount.category === 'sea-serpent'
        ? (isVi ? 'Đang lặn & cưỡi dưới biển sâu' : '深海潛航騎乘中')
        : (isVi ? 'Đang bay tuần tra trên không' : '高空御龍巡航中')
      : state.arena.autoHunt
      ? (isVi ? 'Đang tự động săn mồi' : '自動獵食巡航中')
      : (isVi ? 'Đang nghỉ chờ lệnh' : '休憩待機中');

    el.arenaSpeedVal.textContent = Math.round(state.arena.speed) + ' km/h';
    el.arenaAltVal.textContent = state.arena.altitude + ' m';
    el.arenaStaminaVal.textContent = st + '%';
    el.arenaBondVal.textContent = bd + '%';
    el.arenaStaminaBarText.textContent = st + '%';
    el.arenaBondBarText.textContent = bd + '%';
    el.arenaStaminaBar.style.width = st + '%';
    el.arenaBondBar.style.width = bd + '%';
  }

  function stepArenaLoop(timestamp) {
    if (!el.arenaCanvas) {
      return;
    }
    if (!state.arena.lastTick) {
      state.arena.lastTick = timestamp;
    }
    const dt = Math.min(0.05, (timestamp - state.arena.lastTick) / 1000);
    state.arena.lastTick = timestamp;

    const rect = el.arenaStage.getBoundingClientRect();
    if (rect.width > 0 && (el.arenaCanvas.width !== Math.round(rect.width) || el.arenaCanvas.height !== Math.round(rect.height))) {
      el.arenaCanvas.width = Math.round(rect.width);
      el.arenaCanvas.height = Math.round(rect.height);
    }

    const ctx = el.arenaCanvas.getContext('2d');
    const w = el.arenaCanvas.width;
    const h = el.arenaCanvas.height;
    ctx.clearRect(0, 0, w, h);

    const mount = getActiveMount();
    const stats = getMountStats(mount.id);

    // Riding physics & stamina drain
    if (state.arena.isRiding) {
      if (state.arena.boostTimer > 0) {
        state.arena.boostTimer = Math.max(0, state.arena.boostTimer - dt);
        if (state.arena.boostTimer === 0) {
          state.arena.speed = Math.round(mount.maxSpeedKmh * 0.62);
        }
      }
      stats.stamina = Math.max(0, stats.stamina - dt * 1.4);
      if (stats.stamina <= 0) {
        state.arena.isRiding = false;
        state.arena.speed = 0;
        state.arena.altitude = 0;
        saveRiderStats();
        el.arenaRideToggle.textContent = t('arenaRideStart');
        el.arenaRideToggle.setAttribute('aria-pressed', 'false');
        setArenaLog(
          state.lang === 'vi'
            ? mount.name + ' đã hết thể lực và hạ cánh, hãy ném thịt để hồi sức!'
            : mount.name + ' 體力耗盡並降落，請投餵肉食補充能量！'
        );
      }

      // Smoothly decay pitch/roll back toward neutral flight bob
      state.arena.pitch *= Math.pow(0.18, dt);
      state.arena.roll *= Math.pow(0.18, dt);
      const bobY = Math.sin(timestamp * 0.004) * 1.4;
      const scale = state.arena.boostTimer > 0 ? 1.12 : 1.07;
      el.arenaDragonImg.style.transform =
        'perspective(900px) scale(' +
        scale +
        ') rotateX(' +
        state.arena.pitch.toFixed(2) +
        'deg) rotateY(' +
        state.arena.roll.toFixed(2) +
        'deg) translate3d(' +
        (-state.arena.roll * 0.6).toFixed(2) +
        '%, ' +
        bobY.toFixed(2) +
        '%, 0)';

      // Draw atmospheric speed wind streaks
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.24)';
      ctx.lineWidth = 1.5;
      const streakCount = state.arena.boostTimer > 0 ? 14 : 6;
      for (let i = 0; i < streakCount; i++) {
        const sx = ((timestamp * (state.arena.boostTimer > 0 ? 0.9 : 0.45) + i * 193) % (w + 120)) - 60;
        const sy = ((i * 79 + 40) % (h - 60)) + 20;
        ctx.beginPath();
        ctx.moveTo(w - sx, sy);
        ctx.lineTo(w - sx - (state.arena.boostTimer > 0 ? 64 : 32), sy);
        ctx.stroke();
      }
    } else if (state.motionEnabled) {
      const idleBob = Math.sin(timestamp * 0.002) * 0.7;
      el.arenaDragonImg.style.transform = 'scale(1.03) translate3d(0, ' + idleBob.toFixed(2) + '%, 0)';
    } else {
      el.arenaDragonImg.style.transform = 'scale(1)';
    }

    // Auto-hunt prey spawner
    if (state.arena.autoHunt && state.arena.flyingPrey.length === 0 && Math.random() < dt * 0.65) {
      const keys = Object.keys(PREY_DATA);
      const randomPrey = keys[Math.floor(Math.random() * keys.length)];
      throwPreyToMount(randomPrey);
    }

    // Animate thrown meat/prey
    for (let i = state.arena.flyingPrey.length - 1; i >= 0; i--) {
      const p = state.arena.flyingPrey[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += h * 0.55 * dt;

      ctx.save();
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.ellipse(p.x, p.y, 16, 11, -0.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#fef3c7';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.font = '600 12px "Noto Sans TC", sans-serif';
      ctx.fillText(p.label, p.x - 24, p.y - 16);
      ctx.restore();

      const dx = p.x - p.targetX;
      const dy = p.y - p.targetY;
      if (dx * dx + dy * dy < 1600 || p.x < p.targetX) {
        state.arena.flyingPrey.splice(i, 1);
        consumePrey(p.key);
      }
    }

    // Animate FX particles
    for (let j = state.arena.particles.length - 1; j >= 0; j--) {
      const pt = state.arena.particles[j];
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.life -= dt;
      if (pt.life <= 0) {
        state.arena.particles.splice(j, 1);
        continue;
      }
      ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife);
      ctx.fillStyle = pt.color;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, pt.radius, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    updateArenaHud();
    window.requestAnimationFrame(stepArenaLoop);
  }

  function init() {
    applyLanguage(state.lang);
    bindEvents();
    handleHashRoute();
    window.requestAnimationFrame(stepArenaLoop);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
