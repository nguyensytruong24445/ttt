/* ==========================================================================
   全球龍族博物圖鑑 · 靜態單頁應用程式核心邏輯 (Vanilla JS)
   支援 URL Hash 路由、即時多維篩選、圖版切換、形態對比與 localStorage 書籤
   ========================================================================== */

(function () {
  'use strict';

  const STORAGE_BOOKMARKS_KEY = 'dragon_archive_bookmarks_v1';
  const DEFAULT_COMPARE_IDS = ['SPEC-001', 'SPEC-002', 'SPEC-003'];

  const state = {
    search: '',
    category: 'all',
    anatomy: 'all',
    sort: 'id-asc',
    viewMode: 'grid', // 'grid' | 'table'
    bookmarks: loadBookmarks(),
    compareIds: [...DEFAULT_COMPARE_IDS],
    activeModalId: null,
    modalZoomed: false
  };

  const speciesList = window.DRAGON_SPECIES || [];
  const taxonomyList = window.DRAGON_TAXONOMY || [];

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
    modalZoomBtn: document.getElementById('modal-zoom-btn'),
    modalTitle: document.getElementById('modal-title'),
    modalLatin: document.getElementById('modal-latin'),
    modalAliases: document.getElementById('modal-aliases'),
    modalSpecsDl: document.getElementById('modal-specs-dl'),
    modalEssay: document.getElementById('modal-essay'),
    modalCitation: document.getElementById('modal-citation'),
    modalPrevBtn: document.getElementById('modal-prev-btn'),
    modalNextBtn: document.getElementById('modal-next-btn')
  };

  function loadBookmarks() {
    try {
      const raw = window.localStorage.getItem(STORAGE_BOOKMARKS_KEY);
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch (_err) {
      return [];
    }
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
    return meters + ' 公尺';
  }

  function formatWingspan(meters) {
    return meters > 0 ? meters + ' 公尺' : '無翼構造';
  }

  function formatEraShort(year) {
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
      return `
        <img
          src="${escapeHtml(specimen.image)}"
          alt="${escapeHtml(specimen.name)}（${escapeHtml(specimen.latinName)}）自然史圖版"
          referrerpolicy="no-referrer"
          class="${className}"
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
        const haystack = [
          item.id,
          item.name,
          item.latinName,
          item.aliases,
          item.categoryLabel,
          item.origin,
          item.habitat,
          item.breathAbility,
          item.excerpt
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
      el.statBookmarkCount.textContent = count + ' 筆';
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

    el.resultsCountText.textContent = '顯示 ' + items.length + ' / ' + speciesList.length + ' 筆館藏檔案';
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

  function renderCardHtml(item) {
    const isBookmarked = state.bookmarks.includes(item.id);
    const isCompared = state.compareIds.includes(item.id);

    return `
      <article class="specimen-card" data-id="${escapeHtml(item.id)}">
        <button
          type="button"
          class="card-media-trigger js-open-specimen"
          data-id="${escapeHtml(item.id)}"
          aria-label="開啟 ${escapeHtml(item.name)} 詳細典藏檔案"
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
              <dt>肢體構型</dt>
              <dd>${escapeHtml(item.anatomy)}</dd>
            </div>
            <div class="mini-spec">
              <dt>平均體長</dt>
              <dd class="tabular-nums">${escapeHtml(formatLength(item.lengthMeters))}</dd>
            </div>
          </dl>

          <div class="card-actions">
            <button type="button" class="text-action-btn js-open-specimen" data-id="${escapeHtml(item.id)}">
              檢視完整考據 →
            </button>

            <div class="card-icon-actions">
              <button
                type="button"
                class="icon-action-btn js-toggle-bookmark ${isBookmarked ? 'is-active' : ''}"
                data-id="${escapeHtml(item.id)}"
                aria-pressed="${isBookmarked}"
              >
                ${isBookmarked ? '已收藏' : '收藏'}
              </button>
              <button
                type="button"
                class="icon-action-btn js-toggle-compare ${isCompared ? 'is-active' : ''}"
                data-id="${escapeHtml(item.id)}"
                aria-pressed="${isCompared}"
              >
                ${isCompared ? '對比中' : '對比'}
              </button>
            </div>
          </div>
        </div>
      </article>
    `;
  }

  function renderTableRowHtml(item) {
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
            調閱檔案
          </button>
        </td>
      </tr>
    `;
  }

  function renderTaxonomyFolders() {
    el.taxonomyFolderGrid.innerHTML = taxonomyList
      .map(function (folder) {
        const count = speciesList.filter(function (s) {
          return s.category === folder.id;
        }).length;

        return `
          <button type="button" class="folder-card js-select-folder" data-category="${escapeHtml(folder.id)}">
            <div>
              <div class="folder-path-line">
                <span>${escapeHtml(folder.folderPath)}</span>
                <span class="tabular-nums">${count} 筆物種</span>
              </div>
              <h3 class="folder-title">${escapeHtml(folder.name)}</h3>
              <p class="folder-desc">${escapeHtml(folder.description)}</p>
            </div>
            <div class="folder-footer">
              <span>對應本地圖片資料夾</span>
              <span class="folder-action-label">篩選此分類 →</span>
            </div>
          </button>
        `;
      })
      .join('');
  }

  function renderComparisonSection() {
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
          .map(function (sp) {
            return `<option value="${escapeHtml(sp.id)}" ${sp.id === selectedId ? 'selected' : ''}>${escapeHtml(sp.id)} · ${escapeHtml(sp.name)}</option>`;
          })
          .join('');
        return `
          <div class="select-group">
            <label for="compare-slot-${idx}" class="select-label">對比欄 ${idx + 1}</label>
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
        const item = speciesList.find(function (s) {
          return s.id === id;
        });
        if (!item) {
          return '';
        }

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
                  <span>平均體長</span>
                  <span class="tabular-nums">${escapeHtml(formatLength(item.lengthMeters))}</span>
                </div>
                <div class="bar-track">
                  <div class="bar-fill" style="width: ${lenPct}%"></div>
                </div>
              </div>

              <div>
                <div class="bar-row-label">
                  <span>估計翼展</span>
                  <span class="tabular-nums">${escapeHtml(formatWingspan(item.wingspanMeters))}</span>
                </div>
                <div class="bar-track">
                  <div class="bar-fill bar-fill-lapis" style="width: ${wingPct}%"></div>
                </div>
              </div>
            </div>

            <dl class="compare-dl">
              <div class="compare-dl-row">
                <dt>分類亞門</dt>
                <dd>${escapeHtml(item.categoryLabel)}</dd>
              </div>
              <div class="compare-dl-row">
                <dt>肢體構型</dt>
                <dd>${escapeHtml(item.anatomy)}</dd>
              </div>
              <div class="compare-dl-row">
                <dt>棲息生態</dt>
                <dd>${escapeHtml(item.habitat)}</dd>
              </div>
              <div class="compare-dl-row">
                <dt>核心能力</dt>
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

    el.modalBookmarkBtn.textContent = isBookmarked ? '已收藏書籤' : '收藏書籤';
    el.modalCompareBtn.textContent = isCompared ? '已加入對比' : '加入對比';
  }

  function openSpecimenModal(id, updateHash) {
    const item = speciesList.find(function (s) {
      return s.id === id;
    });
    if (!item) {
      return;
    }

    state.activeModalId = id;
    state.modalZoomed = false;
    el.modalPlateBox.classList.remove('is-zoomed');
    el.modalZoomBtn.textContent = '放大檢視圖版';
    el.modalZoomBtn.hidden = !item.image;

    el.modalAccession.textContent = item.id;
    el.modalCategoryName.textContent = item.categoryLabel;
    el.modalTitle.textContent = item.name;
    el.modalLatin.textContent = item.latinName;
    el.modalAliases.textContent = '別稱：' + item.aliases;
    el.modalFolderPath.textContent = item.folderPath;
    el.modalPlateBox.innerHTML = renderPlateVisual(item, 'modal-plate-img');

    el.modalSpecsDl.innerHTML = `
      <div class="accession-row"><dt>地理與文化起源</dt><dd>${escapeHtml(item.origin)}</dd></div>
      <div class="accession-row"><dt>肢體與翼膜構造</dt><dd>${escapeHtml(item.limbsCount)}</dd></div>
      <div class="accession-row"><dt>平均體長規模</dt><dd class="tabular-nums">${escapeHtml(formatLength(item.lengthMeters))}</dd></div>
      <div class="accession-row"><dt>估計翼展寬度</dt><dd class="tabular-nums">${escapeHtml(formatWingspan(item.wingspanMeters))}</dd></div>
      <div class="accession-row"><dt>主要棲息生態</dt><dd>${escapeHtml(item.habitat)}</dd></div>
      <div class="accession-row"><dt>吐息與特殊能力</dt><dd>${escapeHtml(item.breathAbility)}</dd></div>
      <div class="accession-row"><dt>文獻首見紀年</dt><dd>${escapeHtml(item.eraLabel)}</dd></div>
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
      el.modalZoomBtn.textContent = state.modalZoomed ? '還原圖版比例' : '放大檢視圖版';
    });

    el.modalPrevBtn.addEventListener('click', function () {
      stepModalSpecimen(-1);
    });

    el.modalNextBtn.addEventListener('click', function () {
      stepModalSpecimen(1);
    });

    document.addEventListener('keydown', function (e) {
      if (el.modal.hidden) {
        return;
      }
      if (e.key === 'Escape') {
        closeSpecimenModal(true);
      } else if (e.key === 'ArrowLeft') {
        stepModalSpecimen(-1);
      } else if (e.key === 'ArrowRight') {
        stepModalSpecimen(1);
      }
    });

    window.addEventListener('hashchange', handleHashRoute);
  }

  function init() {
    updateBookmarkCounters();
    renderTaxonomyFolders();
    renderCatalog();
    renderComparisonSection();
    bindEvents();
    handleHashRoute();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
