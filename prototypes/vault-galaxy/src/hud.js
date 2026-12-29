/**
 * DeepSeek-harness themed HUD, fuzzy search, folder legend toggles,
 * collision-avoiding LOD region/note labels, hover tooltip, side preview panel,
 * and burn-in-safe screensaver caption.
 */

import { FOLDERS, FOLDER_META } from './layout.js';

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function formatShortDate(iso) {
  if (!iso) return '—';
  const m = String(iso).match(/^(\d{4}-\d{2}-\d{2})/);
  return m ? m[1] : iso.slice(0, 10);
}

function fuzzyScore(query, node) {
  const q = query.trim().toLowerCase();
  if (!q) return 0;

  const title = (node.title || '').toLowerCase();
  const id = (node.id || '').toLowerCase();
  const tags = (node.tags || []).join(' ').toLowerCase();

  if (title === q) return 1000;
  if (title.startsWith(q)) return 820 - title.length * 0.2;
  const titleIdx = title.indexOf(q);
  if (titleIdx !== -1) return 650 - titleIdx * 2 - title.length * 0.1;

  if (tags.includes(q)) return 520;
  const idIdx = id.indexOf(q);
  if (idIdx !== -1) return 440 - idIdx * 0.5;

  const hay = `${title} ${tags} ${id}`;
  let qi = 0;
  let streak = 0;
  let score = 0;
  for (let i = 0; i < hay.length && qi < q.length; i++) {
    if (hay[i] === q[qi]) {
      streak++;
      score += 8 + streak * 4;
      qi++;
    } else {
      streak = 0;
    }
  }
  return qi === q.length ? score : -1;
}

function boxesOverlap(a, b) {
  return !(a.x2 < b.x1 || a.x1 > b.x2 || a.y2 < b.y1 || a.y1 > b.y2);
}

export class GalaxyHUD {
  constructor(root, callbacks = {}) {
    this.root = root;
    this.callbacks = callbacks;
    this.nodes = [];
    this.nodeById = new Map();
    this.selectedId = null;
    this.searchResults = [];
    this.activeResultIdx = -1;
    this.searchOpen = false;
    this.visibleFolders = {
      Core: true,
      Atlas: true,
      Notes: true,
      Projects: true,
      Daily: true
    };
    this.showTagLinks = false;

    // Cached LOD label DOM elements for smooth opacity transitions
    this.regionLabelEls = new Map();
    this.noteLabelEls = new Map();

    this._renderScaffold();
    this._bindEvents();
  }

  _renderScaffold() {
    this.root.innerHTML = `
      <div id="lod-layer" class="lod-layer" aria-hidden="true"></div>

      <div class="hud-chrome" id="hud-chrome">
        <div class="hud-top-left glass-panel">
          <div class="brand-row">
            <span class="brand-star"></span>
            <span class="brand-title">VAULT GALAXY</span>
            <span class="brand-meta" id="hud-stats">0 stars</span>
            <span class="sync-dot" id="hud-sync-dot" title="Live polling active (10s)"></span>
          </div>
          <div class="search-wrap">
            <svg class="search-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <circle cx="11" cy="11" r="7"></circle>
              <line x1="16.5" y1="16.5" x2="21" y2="21"></line>
            </svg>
            <input
              id="galaxy-search"
              type="text"
              placeholder="Search stars, #tags, paths… (/)"
              autocomplete="off"
              spellcheck="false"
            />
            <button id="search-clear" class="icon-btn hidden" title="Clear search">×</button>
          </div>
          <div id="search-results" class="search-results hidden"></div>
        </div>

        <div class="hud-bottom-bar glass-panel">
          <div class="legend-group" id="folder-legend"></div>
          <div class="hud-divider"></div>
          <div class="control-group">
            <button id="btn-tag-links" class="pill-btn" title="Toggle shared-tag constellation lines (T)">
              <span class="tag-dot"></span>Tag links
            </button>
            <button id="btn-reset-view" class="pill-btn" title="Reset camera overview (R)">
              Reset
            </button>
            <button id="btn-screensaver" class="pill-btn" title="Enter screensaver mode (S)">
              Screensaver
            </button>
            <label class="idle-select-wrap" title="Auto screensaver after idle">
              <span>Idle</span>
              <select id="idle-select">
                <option value="1">1m</option>
                <option value="5" selected>5m</option>
                <option value="10">10m</option>
                <option value="0">Off</option>
              </select>
            </label>
          </div>
        </div>
      </div>

      <div id="star-tooltip" class="star-tooltip glass-panel hidden"></div>

      <aside id="preview-panel" class="preview-panel glass-panel hidden" aria-label="Note preview">
        <div class="panel-header">
          <div class="panel-badges" id="panel-badges"></div>
          <button id="panel-close" class="icon-btn" title="Close preview (Esc)">×</button>
        </div>
        <h2 id="panel-title" class="panel-title"></h2>
        <div id="panel-path" class="panel-path"></div>
        <div id="panel-meta" class="panel-meta"></div>
        <div id="panel-tags" class="panel-tags"></div>
        <div id="panel-excerpt" class="panel-excerpt"></div>
        <div class="panel-links-section">
          <div class="section-label" id="panel-links-label">Connected Stars</div>
          <div id="panel-links" class="panel-links"></div>
        </div>
      </aside>

      <div id="screensaver-caption" class="screensaver-caption hidden">
        <div id="ss-title" class="ss-title"></div>
        <div id="ss-sub" class="ss-sub"></div>
      </div>
    `;

    this.lodLayerEl = this.root.querySelector('#lod-layer');
    this.chromeEl = this.root.querySelector('#hud-chrome');
    this.statsEl = this.root.querySelector('#hud-stats');
    this.syncDotEl = this.root.querySelector('#hud-sync-dot');
    this.searchInput = this.root.querySelector('#galaxy-search');
    this.searchClearBtn = this.root.querySelector('#search-clear');
    this.searchResultsEl = this.root.querySelector('#search-results');
    this.legendEl = this.root.querySelector('#folder-legend');
    this.tagLinksBtn = this.root.querySelector('#btn-tag-links');
    this.resetBtn = this.root.querySelector('#btn-reset-view');
    this.screensaverBtn = this.root.querySelector('#btn-screensaver');
    this.idleSelect = this.root.querySelector('#idle-select');
    this.tooltipEl = this.root.querySelector('#star-tooltip');
    this.panelEl = this.root.querySelector('#preview-panel');
    this.panelBadgesEl = this.root.querySelector('#panel-badges');
    this.panelCloseBtn = this.root.querySelector('#panel-close');
    this.panelTitleEl = this.root.querySelector('#panel-title');
    this.panelPathEl = this.root.querySelector('#panel-path');
    this.panelMetaEl = this.root.querySelector('#panel-meta');
    this.panelTagsEl = this.root.querySelector('#panel-tags');
    this.panelExcerptEl = this.root.querySelector('#panel-excerpt');
    this.panelLinksLabelEl = this.root.querySelector('#panel-links-label');
    this.panelLinksEl = this.root.querySelector('#panel-links');
    this.ssCaptionEl = this.root.querySelector('#screensaver-caption');
    this.ssTitleEl = this.root.querySelector('#ss-title');
    this.ssSubEl = this.root.querySelector('#ss-sub');
  }

  _bindEvents() {
    this.chromeEl.addEventListener('pointermove', () => this.callbacks.onUserActivity?.());
    this.panelEl.addEventListener('pointermove', () => this.callbacks.onUserActivity?.());

    this.searchInput.addEventListener('focus', () => {
      this.callbacks.onUserActivity?.();
      this._updateSearchResults();
    });

    this.searchInput.addEventListener('input', () => {
      this.callbacks.onUserActivity?.();
      this._updateSearchResults();
    });

    this.searchInput.addEventListener('keydown', (e) => {
      this.callbacks.onUserActivity?.();
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        if (this.searchResults.length > 0) {
          this.activeResultIdx = (this.activeResultIdx + 1) % this.searchResults.length;
          this._renderSearchDropdown();
        }
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        if (this.searchResults.length > 0) {
          this.activeResultIdx =
            (this.activeResultIdx - 1 + this.searchResults.length) % this.searchResults.length;
          this._renderSearchDropdown();
        }
      } else if (e.key === 'Enter') {
        e.preventDefault();
        const chosen = this.searchResults[Math.max(0, this.activeResultIdx)];
        if (chosen) this._selectFromSearch(chosen.id);
      } else if (e.key === 'Escape') {
        this.closeSearch();
        this.searchInput.blur();
      }
    });

    this.searchClearBtn.addEventListener('click', () => {
      this.searchInput.value = '';
      this._updateSearchResults();
      this.searchInput.focus();
    });

    document.addEventListener('pointerdown', (e) => {
      if (!this.root.querySelector('.hud-top-left').contains(e.target)) {
        this.closeSearch();
      }
    });

    this.tagLinksBtn.addEventListener('click', () => {
      this.showTagLinks = !this.showTagLinks;
      this.tagLinksBtn.classList.toggle('active', this.showTagLinks);
      this.callbacks.onToggleTagLinks?.(this.showTagLinks);
    });

    this.resetBtn.addEventListener('click', () => {
      this.callbacks.onResetView?.();
    });

    this.screensaverBtn.addEventListener('click', () => {
      this.callbacks.onEnterScreensaver?.();
    });

    this.idleSelect.addEventListener('change', () => {
      const val = Number(this.idleSelect.value);
      this.callbacks.onIdleMinutesChange?.(Number.isFinite(val) ? val : 5);
    });

    this.panelCloseBtn.addEventListener('click', () => {
      this.callbacks.onSelectNode?.(null);
    });
  }

  setIdleMinutesValue(minutes) {
    const str = String(minutes);
    if ([...this.idleSelect.options].some((o) => o.value === str)) {
      this.idleSelect.value = str;
    }
  }

  updateData(layout) {
    this.nodes = layout.nodes || [];
    this.nodeById = layout.nodeById || new Map();

    const linkCount = (layout.links || []).length;
    this.statsEl.textContent = `${this.nodes.length} stars · ${linkCount} links`;

    const counts = { Core: 0, Atlas: 0, Notes: 0, Projects: 0, Daily: 0 };
    for (const n of this.nodes) {
      if (counts[n.folder] !== undefined) counts[n.folder]++;
    }

    this.legendEl.innerHTML = FOLDERS.map((folder) => {
      const meta = FOLDER_META[folder];
      const active = this.visibleFolders[folder] !== false;
      return `
        <button
          class="legend-item ${active ? 'active' : 'muted'}"
          data-folder="${folder}"
          title="${escapeHtml(meta.description)}"
        >
          <span class="legend-dot" style="background:${meta.swatch};box-shadow:0 0 6px ${meta.swatch}"></span>
          <span class="legend-label">${meta.label}</span>
          <span class="legend-count">${counts[folder]}</span>
        </button>
      `;
    }).join('');

    this.legendEl.querySelectorAll('.legend-item').forEach((btn) => {
      btn.addEventListener('click', () => {
        const folder = btn.dataset.folder;
        const next = !this.visibleFolders[folder];
        this.visibleFolders[folder] = next;
        btn.classList.toggle('active', next);
        btn.classList.toggle('muted', !next);
        this.callbacks.onToggleFolder?.(folder, next);
      });
    });

    if (this.selectedId) {
      const updated = this.nodeById.get(this.selectedId);
      if (updated) this.showPreview(updated);
      else this.showPreview(null);
    }
  }

  /**
   * Level-of-Detail (LOD) labels with AABB collision avoidance and smooth opacity fades:
   * - Zoomed out (camOrbitDist >= 150): floating region/folder names
   * - Zoomed in (camOrbitDist <= 200): top-degree nearby note titles without clutter
   * - Screensaver: hidden (only tour caption renders)
   */
  updateLodLabels(projData, dt, { screensaver = false } = {}) {
    if (!projData) return;
    const w = window.innerWidth;
    const h = window.innerHeight;
    const smooth = Math.min(1, Math.max(0.05, dt * 8));

    if (screensaver) {
      for (const entry of this.regionLabelEls.values()) {
        entry.opacity += (0 - entry.opacity) * smooth;
        entry.el.style.opacity = entry.opacity.toFixed(3);
        entry.el.style.display = entry.opacity < 0.01 ? 'none' : '';
      }
      for (const entry of this.noteLabelEls.values()) {
        entry.opacity += (0 - entry.opacity) * smooth;
        entry.el.style.opacity = entry.opacity.toFixed(3);
        entry.el.style.display = entry.opacity < 0.01 ? 'none' : '';
      }
      return;
    }

    const { camOrbitDist, regions, notes } = projData;

    // Cross-fade threshold: regions fade out 215 -> 140; note titles fade in 200 -> 135
    const regionMix = Math.max(0, Math.min(1, (camOrbitDist - 140) / 75));
    const noteMix = Math.max(0, Math.min(1, (200 - camOrbitDist) / 65));

    // Reserved HUD rects so labels never collide with top search, bottom bar, or side panel
    const placedBoxes = [
      { x1: 0, y1: 0, x2: 342, y2: 112 },
      { x1: 0, y1: h - 76, x2: Math.min(w, 720), y2: h }
    ];
    if (this.selectedId) {
      placedBoxes.push({ x1: w - 364, y1: 0, x2: w, y2: h });
    }

    // 1. Region Labels (zoomed out)
    const activeRegionIds = new Set();
    if (regionMix > 0.02) {
      for (const r of regions) {
        const estW = Math.max(66, r.label.length * 8.2 + 30);
        const box = {
          x1: r.sx - estW / 2 - 10,
          y1: r.sy - 18,
          x2: r.sx + estW / 2 + 10,
          y2: r.sy + 18
        };
        if (box.x1 < 12 || box.x2 > w - 12 || box.y1 < 12 || box.y2 > h - 12) continue;
        if (placedBoxes.some((b) => boxesOverlap(box, b))) continue;
        placedBoxes.push(box);
        activeRegionIds.add(r.id);

        let entry = this.regionLabelEls.get(r.id);
        if (!entry) {
          const el = document.createElement('div');
          el.className = `lod-region-label ${r.folder === 'Projects' ? 'lod-project' : ''}`;
          el.innerHTML = `<span class="lod-dot" style="background:${r.swatch}"></span><span>${escapeHtml(r.label)}</span>`;
          this.lodLayerEl.appendChild(el);
          entry = { el, opacity: 0, sx: r.sx, sy: r.sy };
          this.regionLabelEls.set(r.id, entry);
        }
        entry.sx = r.sx;
        entry.sy = r.sy;
        entry.targetOpacity = regionMix * 0.92;
      }
    }

    for (const [id, entry] of this.regionLabelEls.entries()) {
      const target = activeRegionIds.has(id) ? entry.targetOpacity : 0;
      const rate = activeRegionIds.has(id) ? smooth : Math.min(1, dt * 16);
      entry.opacity += (target - entry.opacity) * rate;
      if (entry.opacity < 0.015) {
        entry.el.style.display = 'none';
      } else {
        entry.el.style.display = '';
        entry.el.style.transform = `translate3d(${entry.sx.toFixed(1)}px, ${entry.sy.toFixed(1)}px, 0) translate(-50%, -50%)`;
        entry.el.style.opacity = entry.opacity.toFixed(3);
      }
    }

    // 2. Note Title Labels (zoomed in: higher degree first, near camera, side-offset pill with leader)
    const activeNoteTargets = new Map();
    if (noteMix > 0.02) {
      // Reserve star center clearance so labels never cover prominent stars or the focused reticle
      for (const item of notes) {
        if (item.isSelected || item.isHovered) {
          placedBoxes.push({
            x1: item.sx - 28,
            y1: item.sy - 28,
            x2: item.sx + 28,
            y2: item.sy + 28
          });
        } else if (item.node.degree >= 10 || item.node.folder === 'Core' || item.node.folder === 'Atlas') {
          placedBoxes.push({
            x1: item.sx - 10,
            y1: item.sy - 10,
            x2: item.sx + 10,
            y2: item.sy + 10
          });
        }
      }

      // Sort priority: selected/hovered first, subtle hysteresis for already-visible labels, then degree, then closer
      const sorted = notes.slice().sort((a, b) => {
        const aPin = a.isSelected || a.isHovered ? 1 : 0;
        const bPin = b.isSelected || b.isHovered ? 1 : 0;
        if (aPin !== bPin) return bPin - aPin;
        const aVis = this.noteLabelEls.has(a.node.id) ? 1.5 : 0;
        const bVis = this.noteLabelEls.has(b.node.id) ? 1.5 : 0;
        const aScore = a.node.degree + aVis;
        const bScore = b.node.degree + bVis;
        if (Math.abs(bScore - aScore) > 0.1) return bScore - aScore;
        return a.camDist - b.camDist;
      });

      const MAX_NOTE_LABELS = this.selectedId ? 12 : 14;
      let placed = 0;

      for (const item of sorted) {
        if (placed >= MAX_NOTE_LABELS) break;
        const title = item.node.title || item.node.id;
        const displayTitle = title.length > 26 ? `${title.slice(0, 24)}…` : title;
        const existingEntry = this.noteLabelEls.get(item.node.id);
        const measuredW = existingEntry && existingEntry.el.offsetWidth > 20
          ? existingEntry.el.offsetWidth
          : Math.min(205, displayTitle.length * 7.2 + 22);

        const isFocus = item.isSelected || item.isHovered;
        const gapOffset = isFocus ? 26 : 16;
        const padX = isFocus ? 8 : 10;
        const padY = isFocus ? 12 : 15;
        const ly = item.sy;

        const rightCandidate = {
          side: 'right',
          anchorX: item.sx + gapOffset,
          box: {
            x1: item.sx + gapOffset - 6,
            y1: ly - padY,
            x2: item.sx + gapOffset + measuredW + padX,
            y2: ly + padY
          }
        };
        const leftCandidate = {
          side: 'left',
          anchorX: item.sx - gapOffset,
          box: {
            x1: item.sx - gapOffset - measuredW - padX,
            y1: ly - padY,
            x2: item.sx - gapOffset + 6,
            y2: ly + padY
          }
        };

        const fits = (cand) =>
          cand.box.x1 >= 12 &&
          cand.box.x2 <= w - 12 &&
          cand.box.y1 >= 12 &&
          cand.box.y2 <= h - 12 &&
          (isFocus || !placedBoxes.some((b) => boxesOverlap(cand.box, b)));

        const chosen = fits(rightCandidate) ? rightCandidate : fits(leftCandidate) ? leftCandidate : null;
        if (!chosen) continue;

        placedBoxes.push(chosen.box);
        // Also reserve the label's own star dot so subsequent labels don't cross it
        placedBoxes.push({ x1: item.sx - 9, y1: item.sy - 9, x2: item.sx + 9, y2: item.sy + 9 });
        placed++;

        const distAlpha = isFocus ? 1.0 : Math.max(0.86, Math.min(1.0, (145 - item.camDist) / 55));
        activeNoteTargets.set(item.node.id, {
          sx: chosen.anchorX,
          sy: ly,
          side: chosen.side,
          title: displayTitle,
          isFocus,
          box: chosen.box,
          targetOpacity: Math.min(1, noteMix * distAlpha)
        });
      }
    }

    for (const [id, target] of activeNoteTargets.entries()) {
      let entry = this.noteLabelEls.get(id);
      if (!entry) {
        const el = document.createElement('div');
        el.className = 'lod-note-label';
        el.textContent = target.title;
        this.lodLayerEl.appendChild(el);
        entry = { el, opacity: 0, sx: target.sx, sy: target.sy, side: target.side, box: target.box };
        this.noteLabelEls.set(id, entry);
      }
      entry.sx = target.sx;
      entry.sy = target.sy;
      entry.side = target.side;
      entry.box = target.box;
      entry.el.classList.toggle('is-focus', target.isFocus);
      entry.el.classList.toggle('side-left', target.side === 'left');
    }

    const activeBoxes = Array.from(activeNoteTargets.values()).map((t) => t.box);
    for (const [id, entry] of this.noteLabelEls.entries()) {
      const t = activeNoteTargets.get(id);
      const targetOpacity = t ? t.targetOpacity : 0;
      const collidedWithActive = !t && entry.box && activeBoxes.some((b) => boxesOverlap(entry.box, b));
      if (collidedWithActive) {
        // Immediately clear displaced label so fading ghosts never overlap newly placed labels
        entry.opacity = 0;
      } else {
        const rate = t ? smooth : Math.min(1, dt * 16);
        entry.opacity += (targetOpacity - entry.opacity) * rate;
      }
      if (entry.opacity < 0.02) {
        if (!t) {
          entry.el.remove();
          this.noteLabelEls.delete(id);
        } else {
          entry.el.style.display = 'none';
        }
      } else {
        entry.el.style.display = '';
        const xShift = entry.side === 'left' ? '-100%' : '0%';
        entry.el.style.transform = `translate3d(${entry.sx.toFixed(1)}px, ${entry.sy.toFixed(1)}px, 0) translate(${xShift}, -50%)`;
        entry.el.style.opacity = entry.opacity.toFixed(3);
      }
    }
  }

  pulseSyncIndicator() {
    this.syncDotEl.classList.add('pulsing');
    setTimeout(() => this.syncDotEl.classList.remove('pulsing'), 900);
  }

  setFaded(isFaded) {
    const lockVisible = this.searchOpen || Boolean(this.selectedId) || document.activeElement === this.searchInput;
    this.chromeEl.classList.toggle('hud-faded', Boolean(isFaded) && !lockVisible);
  }

  setScreensaverActive(active) {
    document.body.classList.toggle('screensaver-active', active);
    if (active) {
      this.hideTooltip();
      this.closeSearch();
    } else {
      this.ssCaptionEl.classList.add('hidden');
    }
  }

  focusSearch() {
    this.setFaded(false);
    this.searchInput.focus();
    this.searchInput.select();
  }

  isSearchFocused() {
    return document.activeElement === this.searchInput;
  }

  closeSearch() {
    this.searchOpen = false;
    this.searchResultsEl.classList.add('hidden');
  }

  _updateSearchResults() {
    const raw = this.searchInput.value;
    const q = raw.trim().replace(/^#/, '');
    this.searchClearBtn.classList.toggle('hidden', raw.length === 0);

    if (!q) {
      this.searchResults = [];
      this.activeResultIdx = -1;
      this.searchOpen = false;
      this.searchResultsEl.classList.add('hidden');
      return;
    }

    const scored = [];
    for (const node of this.nodes) {
      const score = fuzzyScore(q, node);
      if (score > 0) scored.push({ node, score });
    }
    scored.sort((a, b) => b.score - a.score || b.node.degree - a.node.degree);
    this.searchResults = scored.slice(0, 8).map((s) => s.node);
    this.activeResultIdx = this.searchResults.length > 0 ? 0 : -1;
    this.searchOpen = true;
    this._renderSearchDropdown();
  }

  _renderSearchDropdown() {
    if (!this.searchResults.length) {
      this.searchResultsEl.innerHTML = `<div class="search-empty">No matching stars</div>`;
      this.searchResultsEl.classList.remove('hidden');
      return;
    }

    this.searchResultsEl.innerHTML = this.searchResults
      .map((node, i) => {
        const meta = FOLDER_META[node.folder] || FOLDER_META.Notes;
        const tagsStr = (node.tags || []).slice(0, 3).map((t) => `#${t}`).join(' ');
        return `
          <button class="search-row ${i === this.activeResultIdx ? 'active' : ''}" data-id="${escapeHtml(node.id)}">
            <span class="legend-dot" style="background:${meta.swatch};box-shadow:0 0 6px ${meta.swatch}"></span>
            <span class="sr-main">
              <span class="sr-title">${escapeHtml(node.title)}</span>
              <span class="sr-sub">${escapeHtml(node.folder)}${node.project ? ` / ${escapeHtml(node.project)}` : ''} · ${escapeHtml(tagsStr)}</span>
            </span>
          </button>
        `;
      })
      .join('');

    this.searchResultsEl.classList.remove('hidden');
    this.searchResultsEl.querySelectorAll('.search-row').forEach((row) => {
      row.addEventListener('click', () => this._selectFromSearch(row.dataset.id));
    });
  }

  _selectFromSearch(id) {
    this.closeSearch();
    this.searchInput.blur();
    this.callbacks.onSelectNode?.(id, { fly: true });
  }

  showTooltip(node, clientX, clientY) {
    if (!node) {
      this.hideTooltip();
      return;
    }

    const meta = FOLDER_META[node.folder] || FOLDER_META.Notes;
    const tagsHtml = (node.tags || [])
      .slice(0, 4)
      .map((t) => `<span class="tt-tag">#${escapeHtml(t)}</span>`)
      .join('');

    this.tooltipEl.innerHTML = `
      <div class="tt-head">
        <span class="legend-dot" style="background:${meta.swatch};box-shadow:0 0 7px ${meta.swatch}"></span>
        <span class="tt-title">${escapeHtml(node.title)}</span>
      </div>
      <div class="tt-meta">
        <span>${escapeHtml(node.folder)}${node.project ? ` / ${escapeHtml(node.project)}` : ''}</span>
        <span>${formatShortDate(node.modified || node.created)}</span>
      </div>
      ${tagsHtml ? `<div class="tt-tags">${tagsHtml}</div>` : ''}
    `;

    this.tooltipEl.classList.remove('hidden');

    const pad = 16;
    const rect = this.tooltipEl.getBoundingClientRect();
    let left = clientX + 16;
    let top = clientY + 14;
    if (left + rect.width + pad > window.innerWidth) {
      left = Math.max(pad, clientX - rect.width - 14);
    }
    if (top + rect.height + pad > window.innerHeight) {
      top = Math.max(pad, clientY - rect.height - 14);
    }
    this.tooltipEl.style.left = `${left}px`;
    this.tooltipEl.style.top = `${top}px`;
  }

  hideTooltip() {
    this.tooltipEl.classList.add('hidden');
  }

  _formatExcerpt(rawExcerpt) {
    const safe = escapeHtml(rawExcerpt || 'No excerpt available.');
    const linked = safe.replace(/\[\[([^\]]+)\]\]/g, (_, ref) => {
      const targetId = this._resolveWikilink(ref);
      const label = ref.split('/').pop();
      if (targetId) {
        return `<button class="inline-wikilink" data-target="${escapeHtml(targetId)}">[[${escapeHtml(label)}]]</button>`;
      }
      return `<span class="inline-wikilink-muted">[[${escapeHtml(label)}]]</span>`;
    });

    return linked
      .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
      .replace(/`([^`]+)`/g, '<code>$1</code>')
      .replace(/^###?\s+(.+)$/gm, '<div class="md-h">$1</div>')
      .replace(/^#\s+(.+)$/gm, '<div class="md-h1">$1</div>')
      .replace(/\n/g, '<br/>');
  }

  _resolveWikilink(ref) {
    const clean = ref.split('|')[0].trim();
    const withExt = clean.endsWith('.md') ? clean : `${clean}.md`;
    if (this.nodeById.has(withExt)) return withExt;
    for (const node of this.nodes) {
      if (node.id === withExt || node.title.toLowerCase() === clean.toLowerCase()) {
        return node.id;
      }
    }
    return null;
  }

  showPreview(node) {
    if (!node) {
      this.selectedId = null;
      this.panelEl.classList.add('hidden');
      return;
    }

    this.selectedId = node.id;
    this.setFaded(false);
    const meta = FOLDER_META[node.folder] || FOLDER_META.Notes;

    this.panelBadgesEl.innerHTML = `
      <span class="folder-badge">
        <span class="legend-dot" style="background:${meta.swatch};box-shadow:0 0 8px ${meta.swatch}"></span>
        ${escapeHtml(node.folder)}
      </span>
      ${node.project ? `<span class="project-badge">${escapeHtml(node.project)}</span>` : ''}
    `;

    this.panelTitleEl.textContent = node.title;
    this.panelPathEl.textContent = node.id;
    this.panelMetaEl.innerHTML = `
      <span>Created ${formatShortDate(node.created)}</span>
      <span>·</span>
      <span>Modified ${formatShortDate(node.modified)}</span>
      <span>·</span>
      <span>${node.degree} links</span>
    `;

    this.panelTagsEl.innerHTML = (node.tags || [])
      .map((t) => `<button class="tag-chip" data-tag="${escapeHtml(t)}">#${escapeHtml(t)}</button>`)
      .join('');

    this.panelTagsEl.querySelectorAll('.tag-chip').forEach((chip) => {
      chip.addEventListener('click', () => {
        this.searchInput.value = `#${chip.dataset.tag}`;
        this.focusSearch();
        this._updateSearchResults();
      });
    });

    this.panelExcerptEl.innerHTML = this._formatExcerpt(node.excerpt);
    this.panelExcerptEl.querySelectorAll('.inline-wikilink').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.callbacks.onSelectNode?.(btn.dataset.target, { fly: true });
      });
    });

    const neighbors = (node.neighbors || [])
      .map((id) => this.nodeById.get(id))
      .filter(Boolean)
      .sort((a, b) => b.degree - a.degree || a.title.localeCompare(b.title));

    this.panelLinksLabelEl.textContent = `Connected Stars (${neighbors.length})`;
    if (neighbors.length === 0) {
      this.panelLinksEl.innerHTML = `<div class="links-empty">Isolated star (no direct wikilinks)</div>`;
    } else {
      this.panelLinksEl.innerHTML = neighbors
        .map((n) => {
          const nMeta = FOLDER_META[n.folder] || FOLDER_META.Notes;
          return `
            <button class="neighbor-link" data-id="${escapeHtml(n.id)}">
              <span class="legend-dot" style="background:${nMeta.swatch};box-shadow:0 0 6px ${nMeta.swatch}"></span>
              <span class="nl-title">${escapeHtml(n.title)}</span>
              <span class="nl-folder">${escapeHtml(n.folder)}${n.project ? `/${escapeHtml(n.project)}` : ''}</span>
            </button>
          `;
        })
        .join('');

      this.panelLinksEl.querySelectorAll('.neighbor-link').forEach((btn) => {
        btn.addEventListener('click', () => {
          this.callbacks.onSelectNode?.(btn.dataset.id, { fly: true });
        });
      });
    }

    this.panelEl.classList.remove('hidden');
  }

  updateScreensaverCaption(node, opacity, screenPos) {
    if (!node || opacity <= 0.01 || !screenPos) {
      this.ssCaptionEl.classList.add('hidden');
      this.ssCaptionEl.style.opacity = '0';
      return;
    }

    this.ssCaptionEl.classList.remove('hidden');
    this.ssTitleEl.textContent = node.title;
    const tagsText = (node.tags || []).slice(0, 3).map((t) => `#${t}`).join('  ');
    this.ssSubEl.textContent = `${node.folder}${node.project ? ` / ${node.project}` : ''}${tagsText ? `  ·  ${tagsText}` : ''}`;

    const x = Math.max(110, Math.min(window.innerWidth - 260, screenPos.x + 26));
    const y = Math.max(70, Math.min(window.innerHeight - 90, screenPos.y - 18));
    this.ssCaptionEl.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0)`;
    this.ssCaptionEl.style.opacity = opacity.toFixed(3);
  }
}
