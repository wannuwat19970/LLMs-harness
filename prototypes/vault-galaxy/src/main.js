/**
 * Vault Galaxy entrypoint.
 * Boots scene, layout, HUD, camera controls, URL test params (?src, ?select, ?screensaver, ?idle),
 * and 10-second live data polling (JSON fetch via ?src= or file://-compatible vault-data.js reload).
 */

import { buildGalaxyLayout } from './layout.js';
import { GalaxyScene } from './galaxyScene.js';
import { GalaxyInteraction } from './interaction.js';
import { GalaxyHUD } from './hud.js';

const POLL_INTERVAL_MS = 10_000;
const IDLE_STORAGE_KEY = 'vault_galaxy_idle_minutes';

function safeReadIdleMinutes() {
  try {
    const raw = window.localStorage.getItem(IDLE_STORAGE_KEY);
    if (raw !== null) {
      const val = Number(raw);
      if (Number.isFinite(val) && val >= 0) return val;
    }
  } catch {
    // localStorage may be blocked on some file:// origins
  }
  return 5;
}

function safeWriteIdleMinutes(minutes) {
  try {
    window.localStorage.setItem(IDLE_STORAGE_KEY, String(minutes));
  } catch {
    // Ignore
  }
}

function computeDataSignature(data) {
  if (!data || !Array.isArray(data.nodes)) return '';
  const nodesSig = data.nodes
    .map((n) => `${n.id}|${n.modified || ''}|${n.title || ''}|${(n.tags || []).join(',')}|${(n.excerpt || '').length}`)
    .join(';');
  const linksSig = (data.links || [])
    .map((l) => `${typeof l.source === 'string' ? l.source : l.source?.id}->${typeof l.target === 'string' ? l.target : l.target?.id}`)
    .join(';');
  return `${data.generated || ''}#${nodesSig}#${linksSig}`;
}

function resolveSelectParam(selectParam, layout) {
  if (!selectParam || !layout?.nodeById) return null;
  if (layout.nodeById.has(selectParam)) return selectParam;
  const withMd = selectParam.endsWith('.md') ? selectParam : `${selectParam}.md`;
  if (layout.nodeById.has(withMd)) return withMd;
  const q = selectParam.toLowerCase();
  for (const node of layout.nodes) {
    if (node.title.toLowerCase() === q || node.id.toLowerCase().includes(q)) {
      return node.id;
    }
  }
  return null;
}

function boot() {
  const params = new URLSearchParams(window.location.search);
  const srcUrl = params.get('src');
  const selectParam = params.get('select');
  const screensaverParam = params.get('screensaver') === '1' || params.get('screensaver') === 'true';
  const idleParam = params.get('idle');
  const themeParam = params.get('theme');
  const accentParam = params.get('accent');
  const distParam = params.get('dist');

  if (themeParam === 'purple' || themeParam === 'blue') {
    document.documentElement.setAttribute('data-lh-theme', themeParam);
  }
  if (accentParam && /^#[0-9a-f]{3,8}$/i.test(accentParam)) {
    document.documentElement.style.setProperty('--lh-accent', accentParam);
  }

  const stageEl = document.getElementById('galaxy-stage');
  const hudRootEl = document.getElementById('hud-root');

  const galaxyScene = new GalaxyScene(stageEl);

  let currentLayout = null;
  let currentSig = '';
  let interaction = null;
  let hud = null;

  function selectNode(nodeId, { fly = true, instant = false } = {}) {
    if (!nodeId || !currentLayout?.nodeById.has(nodeId)) {
      galaxyScene.setSelectedId(null);
      hud.showPreview(null);
      return;
    }
    const node = currentLayout.nodeById.get(nodeId);
    galaxyScene.setSelectedId(node.id);
    hud.showPreview(node);
    if (fly) {
      interaction.flyToNode(node.id, { instant });
    }
  }

  hud = new GalaxyHUD(hudRootEl, {
    onUserActivity: () => interaction?.recordActivity(),
    onSelectNode: (id, opts) => selectNode(id, opts || { fly: true }),
    onToggleFolder: (folder, visible) => {
      galaxyScene.setFolderVisible(folder, visible);
      interaction?.recordActivity();
    },
    onToggleTagLinks: (show) => {
      galaxyScene.setShowTagLinks(show);
      interaction?.recordActivity();
    },
    onResetView: () => {
      selectNode(null, { fly: false });
      interaction?.resetView(false);
    },
    onEnterScreensaver: () => {
      interaction?.enterScreensaver({ requestFullscreen: true });
    },
    onIdleMinutesChange: (minutes) => {
      safeWriteIdleMinutes(minutes);
      interaction?.setIdleMinutes(minutes);
    }
  });

  interaction = new GalaxyInteraction(galaxyScene, {
    onHover: (node, x, y) => {
      if (node) hud.showTooltip(node, x, y);
      else hud.hideTooltip();
    },
    onSelect: (id, opts) => selectNode(id, opts),
    onHudFadeChange: (faded) => hud.setFaded(faded),
    onScreensaverChange: (active) => hud.setScreensaverActive(active),
    onScreensaverTitle: (node, opacity, screenPos) => {
      hud.updateScreensaverCaption(node, opacity, screenPos);
    },
    onKeyDown: (e) => {
      const searchFocused = hud.isSearchFocused();
      if (e.key === '/' && !searchFocused) {
        e.preventDefault();
        hud.focusSearch();
        return;
      }
      if (e.key === 'Escape') {
        if (hud.searchOpen || searchFocused) {
          hud.closeSearch();
          hud.searchInput.blur();
        } else if (hud.selectedId) {
          selectNode(null, { fly: false });
        }
        return;
      }
      if (searchFocused) return;

      if (e.key === 's' || e.key === 'S') {
        e.preventDefault();
        interaction.enterScreensaver({ requestFullscreen: true });
      } else if (e.key === 'r' || e.key === 'R') {
        e.preventDefault();
        selectNode(null, { fly: false });
        interaction.resetView(false);
      } else if (e.key === 't' || e.key === 'T') {
        e.preventDefault();
        hud.tagLinksBtn.click();
      }
    }
  });

  const initialIdle =
    idleParam !== null && Number.isFinite(Number(idleParam))
      ? Number(idleParam)
      : safeReadIdleMinutes();
  interaction.setIdleMinutes(initialIdle);
  hud.setIdleMinutesValue(initialIdle);

  function applyVaultData(data, { animateDiff = true } = {}) {
    if (!data || !Array.isArray(data.nodes)) return false;
    const nextSig = computeDataSignature(data);
    if (nextSig === currentSig) return false;

    currentSig = nextSig;
    currentLayout = buildGalaxyLayout(data);
    galaxyScene.setLayout(currentLayout, { animateDiff });
    hud.updateData(currentLayout);
    if (animateDiff) hud.pulseSyncIndicator();
    return true;
  }

  // Initial data load
  if (window.VAULT_DATA) {
    applyVaultData(window.VAULT_DATA, { animateDiff: false });
  }

  // Handle ?select=<id>, ?dist=<n>, or ?screensaver=1 on boot
  function applyStartupParams() {
    if (distParam !== null) {
      const d = Number(distParam);
      if (Number.isFinite(d) && d > 10) {
        const dir = galaxyScene.camera.position.clone().sub(interaction.controls.target).normalize();
        // Slight offset toward a dense spiral arm when zooming into mid-zoom without selection
        if (!selectParam) {
          interaction.controls.target.set(22, 0, 16);
        }
        galaxyScene.camera.position.copy(interaction.controls.target).addScaledVector(dir, d);
        interaction.controls.update();
      }
    }
    if (selectParam && currentLayout) {
      const targetId = resolveSelectParam(selectParam, currentLayout);
      if (targetId) {
        selectNode(targetId, { fly: true, instant: true });
      }
    }
    if (screensaverParam) {
      interaction.enterScreensaver({ requestFullscreen: false, fromParam: true });
    }
  }

  if (srcUrl) {
    // Immediate fetch from ?src= endpoint, then poll every 10s
    const fetchRemote = async (isInitial = false) => {
      try {
        const sep = srcUrl.includes('?') ? '&' : '?';
        const res = await fetch(`${srcUrl}${sep}_t=${Date.now()}`, { cache: 'no-store' });
        if (!res.ok) return;
        const json = await res.json();
        const changed = applyVaultData(json, { animateDiff: !isInitial || Boolean(currentLayout) });
        if (isInitial && changed) applyStartupParams();
      } catch {
        // Keep existing galaxy intact on transient network failure
      }
    };
    fetchRemote(true);
    if (currentLayout) applyStartupParams();
    window.setInterval(() => fetchRemote(false), POLL_INTERVAL_MS);
  } else {
    applyStartupParams();

    // Poll local vault-data.js via cache-busted classic <script> re-injection (works on file://)
    let activePollScript = null;
    window.setInterval(() => {
      if (activePollScript && activePollScript.parentNode) {
        activePollScript.parentNode.removeChild(activePollScript);
      }
      const script = document.createElement('script');
      script.src = `vault-data.js?t=${Date.now()}`;
      script.async = true;
      script.onload = () => {
        if (window.VAULT_DATA) {
          applyVaultData(window.VAULT_DATA, { animateDiff: true });
        }
        if (script.parentNode) script.parentNode.removeChild(script);
        if (activePollScript === script) activePollScript = null;
      };
      script.onerror = () => {
        if (script.parentNode) script.parentNode.removeChild(script);
        if (activePollScript === script) activePollScript = null;
      };
      activePollScript = script;
      document.head.appendChild(script);
    }, POLL_INTERVAL_MS);
  }

  // Resize handling
  window.addEventListener('resize', () => {
    galaxyScene.resize(window.innerWidth, window.innerHeight);
  });

  // Main render loop
  let prevMs = performance.now();
  function frame(nowMs) {
    const dt = (nowMs - prevMs) / 1000;
    prevMs = nowMs;

    const lockHud = hud.searchOpen || hud.isSearchFocused() || Boolean(hud.selectedId);
    interaction.update(dt, { preventHudFade: lockHud });
    galaxyScene.update(dt, {
      screensaver: interaction.screensaverActive,
      cameraTarget: interaction.controls.target
    });
    const lodData = galaxyScene.getLodProjectionData(interaction.controls.target);
    hud.updateLodLabels(lodData, dt, { screensaver: interaction.screensaverActive });
    galaxyScene.render();
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', boot);
} else {
  boot();
}
