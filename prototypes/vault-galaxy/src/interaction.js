/**
 * Camera controls, star picking, smooth fly-to flight, idle tracking,
 * and burn-in-safe screensaver tour controller.
 */

import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';

export class GalaxyInteraction {
  constructor(galaxyScene, callbacks = {}) {
    this.scene = galaxyScene;
    this.camera = galaxyScene.camera;
    this.domElement = galaxyScene.renderer.domElement;
    this.callbacks = callbacks;

    this.controls = new OrbitControls(this.camera, this.domElement);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.055;
    this.controls.rotateSpeed = 0.65;
    this.controls.zoomSpeed = 0.9;
    this.controls.panSpeed = 0.75;
    this.controls.minDistance = 8;
    this.controls.maxDistance = 680;
    this.controls.target.set(0, 0, 0);

    // Default overview camera pose
    this.defaultCamPos = new THREE.Vector3(14, 174, 272);
    this.defaultTarget = new THREE.Vector3(0, 0, 0);

    // Camera flight state
    this.flight = null;

    // Screensaver state
    this.screensaverActive = false;
    this.screensaverArmedAt = 0;
    this.screensaverTime = 0;
    this.tourTimer = 0;
    this.tourPhase = 'orbit'; // 'orbit' | 'star'
    this.tourNode = null;
    this.tourStartPos = new THREE.Vector3();
    this.tourStartTarget = new THREE.Vector3();
    this.tourGoalPos = new THREE.Vector3();
    this.tourGoalTarget = new THREE.Vector3();
    this.tourProgress = 0;
    this.tourDuration = 6.5;

    // Idle tracking
    this.lastActivityAt = performance.now();
    this.idleMinutes = 5;
    this.hudIdleSeconds = 9.0;
    this.hudFaded = false;

    // Pointer drag detection
    this._downPos = null;
    this._lastHoverCheck = 0;
    this._lastMoveClient = null;

    this._bindEvents();
  }

  _bindEvents() {
    this.controls.addEventListener('start', () => {
      // Cancel scripted flight immediately if user grabs camera
      this.flight = null;
      this.recordActivity();
    });

    this.domElement.addEventListener('pointerdown', (e) => {
      if (this.screensaverActive) {
        this._handleScreensaverExitInput();
        return;
      }
      this._downPos = { x: e.clientX, y: e.clientY };
      this.recordActivity();
    });

    this.domElement.addEventListener('pointermove', (e) => {
      if (this.screensaverActive) {
        if (this._lastMoveClient) {
          const d = Math.hypot(e.clientX - this._lastMoveClient.x, e.clientY - this._lastMoveClient.y);
          if (d > 16) this._handleScreensaverExitInput();
        }
        this._lastMoveClient = { x: e.clientX, y: e.clientY };
        return;
      }

      this.recordActivity();

      const now = performance.now();
      if (now - this._lastHoverCheck < 28) return;
      this._lastHoverCheck = now;

      const hit = this.scene.pickStarAtClientPos(e.clientX, e.clientY);
      const hitId = hit ? hit.id : null;
      if (hitId !== this.scene.hoveredId) {
        this.scene.setHoveredId(hitId);
        this.domElement.style.cursor = hit ? 'pointer' : 'grab';
      }
      this.callbacks.onHover?.(hit, e.clientX, e.clientY);
    });

    this.domElement.addEventListener('pointerleave', () => {
      if (this.scene.hoveredId) {
        this.scene.setHoveredId(null);
        this.callbacks.onHover?.(null, 0, 0);
      }
    });

    this.domElement.addEventListener('pointerup', (e) => {
      if (this.screensaverActive || !this._downPos) return;
      const dist = Math.hypot(e.clientX - this._downPos.x, e.clientY - this._downPos.y);
      this._downPos = null;
      if (dist > 5) return; // Was a drag, not a click

      const hit = this.scene.pickStarAtClientPos(e.clientX, e.clientY);
      if (hit) {
        this.callbacks.onSelect?.(hit.id, { fly: true });
      } else {
        this.callbacks.onSelect?.(null, { fly: false });
      }
    });

    this.domElement.addEventListener(
      'wheel',
      () => {
        if (this.screensaverActive) {
          this._handleScreensaverExitInput();
          return;
        }
        this.flight = null;
        this.recordActivity();
      },
      { passive: true }
    );

    window.addEventListener('keydown', (e) => {
      if (this.screensaverActive) {
        this._handleScreensaverExitInput();
        return;
      }
      this.recordActivity();
      this.callbacks.onKeyDown?.(e);
    });

    window.addEventListener('touchstart', () => {
      if (this.screensaverActive) {
        this._handleScreensaverExitInput();
      } else {
        this.recordActivity();
      }
    }, { passive: true });

    document.addEventListener('fullscreenchange', () => {
      if (!document.fullscreenElement && this.screensaverActive && !this._lockScreensaverOnParam) {
        this.exitScreensaver({ skipFullscreenExit: true });
      }
    });
  }

  recordActivity() {
    this.lastActivityAt = performance.now();
    if (this.hudFaded) {
      this.hudFaded = false;
      this.callbacks.onHudFadeChange?.(false);
    }
  }

  setIdleMinutes(minutes) {
    this.idleMinutes = minutes;
  }

  resetView(instant = false) {
    this.flight = null;
    if (instant) {
      this.camera.position.copy(this.defaultCamPos);
      this.controls.target.copy(this.defaultTarget);
      this.controls.update();
      return;
    }
    this.flight = {
      startTime: performance.now(),
      duration: 1350,
      fromPos: this.camera.position.clone(),
      fromTarget: this.controls.target.clone(),
      toPos: this.defaultCamPos.clone(),
      toTarget: this.defaultTarget.clone(),
      followId: null,
      offset: null
    };
  }

  flyToNode(nodeId, { instant = false, distance = null } = {}) {
    const worldPos = this.scene.getNodeWorldPosition(nodeId);
    if (!worldPos) return;

    const rec = this.scene.starRecords.get(nodeId);
    const starSize = rec ? rec.currentSize : 3;
    const dist = distance || Math.max(22, Math.min(44, 18 + starSize * 3.5));

    // Approach from current viewing direction with subtle elevation so framing stays intuitive
    const dir = this.camera.position.clone().sub(this.controls.target);
    if (dir.lengthSq() < 0.01) dir.set(0.3, 0.45, 0.85);
    dir.normalize();
    dir.y = Math.max(0.18, Math.min(0.62, dir.y * 0.7 + 0.16));
    dir.normalize();

    const offset = dir.multiplyScalar(dist);
    const goalPos = worldPos.clone().add(offset);

    if (instant) {
      this.flight = null;
      this.controls.target.copy(worldPos);
      this.camera.position.copy(goalPos);
      this.controls.update();
      return;
    }

    this.flight = {
      startTime: performance.now(),
      duration: 1200,
      fromPos: this.camera.position.clone(),
      fromTarget: this.controls.target.clone(),
      toPos: goalPos,
      toTarget: worldPos.clone(),
      followId: nodeId,
      offset
    };
  }

  enterScreensaver({ requestFullscreen = true, fromParam = false } = {}) {
    if (this.screensaverActive) return;
    this.screensaverActive = true;
    this._lockScreensaverOnParam = fromParam;
    this.screensaverArmedAt = performance.now() + 650;
    this._lastMoveClient = null;
    this.flight = null;
    this.controls.enabled = false;
    this.scene.setHoveredId(null);

    this.screensaverTime = 0;
    this.tourPhase = 'orbit';
    this.tourTimer = fromParam ? 1.0 : 4.5; // Tour a first star fairly soon
    this.tourNode = null;

    if (requestFullscreen && document.documentElement.requestFullscreen && !document.fullscreenElement) {
      try {
        const res = document.documentElement.requestFullscreen();
        if (res && typeof res.catch === 'function') res.catch(() => {});
      } catch {
        // Ignore fullscreen rejection (e.g. headless or non-gesture)
      }
    }

    this.callbacks.onScreensaverChange?.(true);
    if (fromParam) {
      // Immediately start first scenic star tour for screensaver preview/screenshot
      this._startNextTourStop(true);
    }
  }

  exitScreensaver({ skipFullscreenExit = false } = {}) {
    if (!this.screensaverActive) return;
    this.screensaverActive = false;
    this._lockScreensaverOnParam = false;
    this.controls.enabled = true;
    this.tourNode = null;
    this.recordActivity();
    this.callbacks.onScreensaverTitle?.(null, 0, null);
    this.callbacks.onScreensaverChange?.(false);

    if (!skipFullscreenExit && document.fullscreenElement && document.exitFullscreen) {
      try {
        const res = document.exitFullscreen();
        if (res && typeof res.catch === 'function') res.catch(() => {});
      } catch {
        // Ignore
      }
    }
  }

  _handleScreensaverExitInput() {
    if (performance.now() < this.screensaverArmedAt) return;
    this.exitScreensaver();
  }

  _pickTourStar() {
    const candidates = [];
    for (const rec of this.scene.starRecords.values()) {
      if (rec.removing || rec.life < 0.8) continue;
      if (this.scene.visibleFolders[rec.node.folder] === false) continue;
      // Weight slightly toward prominent stars (Core/Atlas/STATUS/high-degree) plus diverse notes
      const w = rec.node.degree >= 5 || rec.node.folder !== 'Notes' ? 2 : 1;
      for (let i = 0; i < w; i++) candidates.push(rec.node);
    }
    if (!candidates.length) return null;
    let chosen = candidates[Math.floor(Math.random() * candidates.length)];
    if (this.tourNode && candidates.length > 1 && chosen.id === this.tourNode.id) {
      chosen = candidates[(candidates.indexOf(chosen) + 1) % candidates.length];
    }
    return chosen;
  }

  _startNextTourStop(instantBlend = false) {
    const node = this._pickTourStar();
    if (!node) return;
    this.tourNode = node;
    this.tourPhase = 'star';
    this.tourProgress = instantBlend ? 0.55 : 0;
    this.tourDuration = 10.5;
    this.tourStartPos.copy(this.camera.position);
    this.tourStartTarget.copy(this.controls.target);

    const worldPos = this.scene.getNodeWorldPosition(node.id) || new THREE.Vector3();
    const angle = this.screensaverTime * 0.25 + Math.random() * Math.PI * 0.5;
    const dist = 28 + Math.random() * 14;
    const offset = new THREE.Vector3(
      Math.cos(angle) * dist,
      10 + Math.random() * 12,
      Math.sin(angle) * dist
    );
    this.tourGoalTarget.copy(worldPos);
    this.tourGoalPos.copy(worldPos).add(offset);

    if (instantBlend) {
      this.camera.position.copy(this.tourGoalPos);
      this.controls.target.copy(this.tourGoalTarget);
      this.camera.lookAt(this.controls.target);
    }
  }

  _easeInOutCubic(t) {
    return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
  }

  update(dt, { preventHudFade = false } = {}) {
    const now = performance.now();

    if (!this.screensaverActive) {
      // Idle checks: HUD fade + screensaver auto-trigger
      const idleSec = (now - this.lastActivityAt) / 1000;
      if (!preventHudFade && !this.hudFaded && idleSec > this.hudIdleSeconds) {
        this.hudFaded = true;
        this.callbacks.onHudFadeChange?.(true);
      }
      if (this.idleMinutes > 0 && idleSec >= this.idleMinutes * 60) {
        this.enterScreensaver({ requestFullscreen: true });
        return;
      }

      // Smooth camera flight
      if (this.flight) {
        const elapsed = now - this.flight.startTime;
        const rawT = Math.min(1, elapsed / this.flight.duration);
        const t = this._easeInOutCubic(rawT);

        if (this.flight.followId) {
          const liveTarget = this.scene.getNodeWorldPosition(this.flight.followId);
          if (liveTarget) {
            this.flight.toTarget.copy(liveTarget);
            this.flight.toPos.copy(liveTarget).add(this.flight.offset);
          }
        }

        this.controls.target.lerpVectors(this.flight.fromTarget, this.flight.toTarget, t);
        this.camera.position.lerpVectors(this.flight.fromPos, this.flight.toPos, t);

        if (rawT >= 1) {
          this.flight = null;
        }
      }

      this.controls.update();
      return;
    }

    // Screensaver camera drift + random star tour
    this.screensaverTime += dt;

    if (this.tourPhase === 'orbit') {
      const t = this.screensaverTime;
      const radius = 195 + Math.sin(t * 0.08) * 38;
      const angle = t * 0.075;
      const goalPos = new THREE.Vector3(
        Math.cos(angle) * radius,
        75 + Math.sin(t * 0.11) * 48,
        Math.sin(angle) * radius
      );
      const goalTarget = new THREE.Vector3(
        Math.sin(t * 0.09) * 14,
        Math.cos(t * 0.07) * 6,
        Math.cos(t * 0.08) * 14
      );
      this.camera.position.lerp(goalPos, Math.min(1, dt * 0.5));
      this.controls.target.lerp(goalTarget, Math.min(1, dt * 0.6));
      this.camera.lookAt(this.controls.target);

      this.callbacks.onScreensaverTitle?.(null, 0, null);
      this.tourTimer -= dt;
      if (this.tourTimer <= 0) {
        this._startNextTourStop(false);
      }
    } else if (this.tourPhase === 'star') {
      this.tourProgress += dt / this.tourDuration;
      const liveWorld = this.tourNode
        ? this.scene.getNodeWorldPosition(this.tourNode.id)
        : null;

      if (liveWorld) {
        // Gentle orbital sweep around the toured star while visiting
        const driftAngle = this.tourProgress * 0.55;
        const rel = this.tourGoalPos.clone().sub(this.tourGoalTarget);
        const swept = rel.clone().applyAxisAngle(new THREE.Vector3(0, 1, 0), driftAngle * 0.35);
        const dynamicGoalTarget = liveWorld;
        const dynamicGoalPos = liveWorld.clone().add(swept);

        const moveT = this._easeInOutCubic(Math.min(1, this.tourProgress * 2.2));
        this.controls.target.lerpVectors(this.tourStartTarget, dynamicGoalTarget, moveT);
        this.camera.position.lerpVectors(this.tourStartPos, dynamicGoalPos, moveT);
        this.camera.lookAt(this.controls.target);

        // Title fade in/out envelope between progress 0.22..0.88
        let titleOpacity = 0;
        if (this.tourProgress > 0.2 && this.tourProgress < 0.88) {
          if (this.tourProgress < 0.38) {
            titleOpacity = (this.tourProgress - 0.2) / 0.18;
          } else if (this.tourProgress > 0.7) {
            titleOpacity = (0.88 - this.tourProgress) / 0.18;
          } else {
            titleOpacity = 1;
          }
        }
        // Project star into screen space so label drifts naturally (burn-in safe!)
        const proj = liveWorld.clone().project(this.camera);
        const screenPos = {
          x: (proj.x * 0.5 + 0.5) * this.scene.width,
          y: (-proj.y * 0.5 + 0.5) * this.scene.height
        };
        this.callbacks.onScreensaverTitle?.(this.tourNode, Math.max(0, Math.min(1, titleOpacity)), screenPos);
      }

      if (this.tourProgress >= 1) {
        this.tourPhase = 'orbit';
        this.tourTimer = 7.5;
        this.callbacks.onScreensaverTitle?.(null, 0, null);
      }
    }
  }
}
