/**
 * Three.js OrbitControls, raycasting hover/click/double-click, smooth camera flyTo,
 * and screensaver orbit tour controller with clean event disposal.
 */
import * as THREE from 'three'
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js'
import type { LaidOutGalaxyNode } from './galaxy-layout.ts'
import type { GalaxyScene } from './galaxy-scene.ts'

export interface GalaxyInteractionCallbacks {
  onHover?: (node: LaidOutGalaxyNode | null, clientX: number, clientY: number) => void
  onSelect?: (node: LaidOutGalaxyNode | null) => void
  onDoubleClick?: (node: LaidOutGalaxyNode) => void
}

interface CameraFlight {
  startTime: number
  duration: number
  fromPos: THREE.Vector3
  fromTarget: THREE.Vector3
  toPos: THREE.Vector3
  toTarget: THREE.Vector3
  followId: string | null
  offset: THREE.Vector3 | null
}

interface ScreensaverProfile {
  startYaw: number
  startPitch: number
  startDist: number
  startTarget: THREE.Vector3
  yawDir: number
  yawSpeed: number
  yawWaveAmp: number
  yawWaveFreq: number
  yawWavePhase: number
  pitchFreq1: number
  pitchFreq2: number
  pitchPhase1: number
  pitchPhase2: number
  rollDir: number
  rollSpeed: number
  rollWaveAmp: number
  rollWaveFreq: number
  rollPhase1: number
  rollPhase2: number
  distFreq: number
  distPhase: number
  targetPhaseX: number
  targetPhaseY: number
  targetPhaseZ: number
}

function easeInOutCubic(t: number): number {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2
}

export class GalaxyInteraction {
  scene: GalaxyScene
  camera: THREE.PerspectiveCamera
  domElement: HTMLCanvasElement
  callbacks: GalaxyInteractionCallbacks
  controls: OrbitControls

  defaultCamPos = new THREE.Vector3(10, 128, 198)
  defaultTarget = new THREE.Vector3(0, 0, 0)

  flight: CameraFlight | null = null
  screensaverActive = false
  screensaverTime = 0
  private _ssProfile: ScreensaverProfile | null = null

  private _downPos: { x: number; y: number } | null = null
  private _lastHoverCheck = 0
  private _lastClickId: string | null = null
  private _lastClickAt = 0
  private _cleanupFns: Array<() => void> = []

  constructor(galaxyScene: GalaxyScene, callbacks: GalaxyInteractionCallbacks = {}) {
    this.scene = galaxyScene
    this.camera = galaxyScene.camera
    this.domElement = galaxyScene.renderer.domElement
    this.callbacks = callbacks

    this.controls = new OrbitControls(this.camera, this.domElement)
    this.controls.enableDamping = true
    this.controls.dampingFactor = 0.055
    this.controls.rotateSpeed = 0.65
    this.controls.zoomSpeed = 0.9
    this.controls.panSpeed = 0.75
    this.controls.minDistance = 8
    this.controls.maxDistance = 640
    this.controls.target.set(0, 0, 0)
    this.domElement.style.cursor = 'grab'

    this._bindEvents()
  }

  private _bindEvents(): void {
    const onControlStart = () => {
      this.flight = null
    }
    this.controls.addEventListener('start', onControlStart)
    this._cleanupFns.push(() => this.controls.removeEventListener('start', onControlStart))

    const onPointerDown = (e: PointerEvent) => {
      if (this.screensaverActive) return
      this._downPos = { x: e.clientX, y: e.clientY }
    }

    const onPointerMove = (e: PointerEvent) => {
      if (this.screensaverActive) return
      const now = performance.now()
      if (now - this._lastHoverCheck < 28) return
      this._lastHoverCheck = now

      const hit = this.scene.pickStarAtClientPos(e.clientX, e.clientY)
      const hitId = hit ? hit.id : null
      if (hitId !== this.scene.hoveredId) {
        this.scene.setHoveredId(hitId)
        this.domElement.style.cursor = hit ? 'pointer' : 'grab'
      }
      this.callbacks.onHover?.(hit, e.clientX, e.clientY)
    }

    const onPointerLeave = () => {
      if (this.scene.hoveredId) {
        this.scene.setHoveredId(null)
        this.callbacks.onHover?.(null, 0, 0)
      }
    }

    const onPointerUp = (e: PointerEvent) => {
      if (this.screensaverActive || !this._downPos) return
      const dist = Math.hypot(e.clientX - this._downPos.x, e.clientY - this._downPos.y)
      this._downPos = null
      if (dist > 5) return

      const hit = this.scene.pickStarAtClientPos(e.clientX, e.clientY)
      if (hit) {
        const now = performance.now()
        const isDbl = this._lastClickId === hit.id && now - this._lastClickAt < 380
        this._lastClickId = hit.id
        this._lastClickAt = now
        this.scene.setSelectedId(hit.id)
        this.callbacks.onSelect?.(hit)
        this.flyToNode(hit.id)
        if (isDbl) {
          this.callbacks.onDoubleClick?.(hit)
        }
      } else {
        this.scene.setSelectedId(null)
        this.callbacks.onSelect?.(null)
      }
    }

    const onWheel = () => {
      this.flight = null
    }

    this.domElement.addEventListener('pointerdown', onPointerDown)
    this.domElement.addEventListener('pointermove', onPointerMove)
    this.domElement.addEventListener('pointerleave', onPointerLeave)
    this.domElement.addEventListener('pointerup', onPointerUp)
    this.domElement.addEventListener('wheel', onWheel, { passive: true })

    this._cleanupFns.push(() => {
      this.domElement.removeEventListener('pointerdown', onPointerDown)
      this.domElement.removeEventListener('pointermove', onPointerMove)
      this.domElement.removeEventListener('pointerleave', onPointerLeave)
      this.domElement.removeEventListener('pointerup', onPointerUp)
      this.domElement.removeEventListener('wheel', onWheel)
    })
  }

  setScreensaver(active: boolean): void {
    this.screensaverActive = active
    this.controls.enabled = !active
    if (active) {
      this.flight = null
      this.screensaverTime = 0
      this.scene.setHoveredId(null)
      this.callbacks.onHover?.(null, 0, 0)

      // Capture current camera spherical pose and generate fresh randomized slow yaw/pitch/roll drift
      const offset = this.camera.position.clone().sub(this.controls.target)
      const startDist = Math.max(120, Math.min(240, offset.length() || 195))
      const startYaw = Math.atan2(offset.x, offset.z)
      const startPitch = Math.asin(Math.max(-0.92, Math.min(0.92, offset.y / Math.max(1, offset.length()))))

      this._ssProfile = {
        startYaw,
        startPitch,
        startDist,
        startTarget: this.controls.target.clone(),
        yawDir: Math.random() < 0.5 ? 1 : -1,
        yawSpeed: 0.022 + Math.random() * 0.016,
        yawWaveAmp: 0.3 + Math.random() * 0.35,
        yawWaveFreq: 0.013 + Math.random() * 0.011,
        yawWavePhase: Math.random() * Math.PI * 2,
        pitchFreq1: 0.017 + Math.random() * 0.012,
        pitchFreq2: 0.029 + Math.random() * 0.015,
        pitchPhase1: Math.random() * Math.PI * 2,
        pitchPhase2: Math.random() * Math.PI * 2,
        rollDir: Math.random() < 0.5 ? 1 : -1,
        rollSpeed: 0.016 + Math.random() * 0.014,
        rollWaveAmp: 0.35 + Math.random() * 0.4,
        rollWaveFreq: 0.021 + Math.random() * 0.014,
        rollPhase1: Math.random() * Math.PI * 2,
        rollPhase2: Math.random() * Math.PI * 2,
        distFreq: 0.024 + Math.random() * 0.014,
        distPhase: Math.random() * Math.PI * 2,
        targetPhaseX: Math.random() * Math.PI * 2,
        targetPhaseY: Math.random() * Math.PI * 2,
        targetPhaseZ: Math.random() * Math.PI * 2,
      }
    } else {
      this._ssProfile = null
      // Restore upright camera axis when exiting 3-axis screensaver
      this.camera.up.set(0, 1, 0)
      this.camera.lookAt(this.controls.target)
      this.controls.update()
    }
  }

  resetView(instant = false): void {
    this.flight = null
    if (instant) {
      this.camera.position.copy(this.defaultCamPos)
      this.controls.target.copy(this.defaultTarget)
      this.controls.update()
      return
    }
    this.flight = {
      startTime: performance.now(),
      duration: 1150,
      fromPos: this.camera.position.clone(),
      fromTarget: this.controls.target.clone(),
      toPos: this.defaultCamPos.clone(),
      toTarget: this.defaultTarget.clone(),
      followId: null,
      offset: null,
    }
  }

  flyToNode(nodeId: string, { instant = false, distance }: { instant?: boolean; distance?: number } = {}): void {
    const worldPos = this.scene.getNodeWorldPosition(nodeId)
    if (!worldPos) return

    const rec = this.scene.starRecords.get(nodeId)
    const starSize = rec ? rec.currentSize : 3
    const dist = distance ?? Math.max(24, Math.min(46, 20 + starSize * 3.2))

    const dir = this.camera.position.clone().sub(this.controls.target)
    if (dir.lengthSq() < 0.01) dir.set(0.3, 0.45, 0.85)
    dir.normalize()
    dir.y = Math.max(0.18, Math.min(0.62, dir.y * 0.7 + 0.16))
    dir.normalize()

    const offset = dir.multiplyScalar(dist)
    const goalPos = worldPos.clone().add(offset)

    if (instant) {
      this.flight = null
      this.controls.target.copy(worldPos)
      this.camera.position.copy(goalPos)
      this.controls.update()
      return
    }

    this.flight = {
      startTime: performance.now(),
      duration: 1050,
      fromPos: this.camera.position.clone(),
      fromTarget: this.controls.target.clone(),
      toPos: goalPos,
      toTarget: worldPos.clone(),
      followId: nodeId,
      offset,
    }
  }

  update(dt: number): void {
    const clampedDt = Math.min(0.05, Math.max(0.001, dt))

    if (this.screensaverActive && this._ssProfile) {
      this.screensaverTime += clampedDt
      const t = this.screensaverTime
      const p = this._ssProfile
      // Smooth 2.5s ease-in from current pose into randomized 3-axis yaw/pitch/roll drift
      const blend = Math.min(1, t / 2.5)
      const ease = blend * blend * (3 - 2 * blend)

      const yaw =
        p.startYaw +
        t * p.yawSpeed * p.yawDir +
        (Math.sin(t * p.yawWaveFreq + p.yawWavePhase) - Math.sin(p.yawWavePhase)) * p.yawWaveAmp

      const targetPitch =
        Math.sin(t * p.pitchFreq1 + p.pitchPhase1) * 0.72 +
        Math.cos(t * p.pitchFreq2 + p.pitchPhase2) * 0.34
      const pitch = Math.max(-1.12, Math.min(1.12, p.startPitch * (1 - ease) + targetPitch * ease))

      const targetDist = 186 + Math.sin(t * p.distFreq + p.distPhase) * 34
      const dist = p.startDist * (1 - ease) + targetDist * ease

      const tx = Math.sin(t * 0.031 + p.targetPhaseX) * 12 * ease + p.startTarget.x * (1 - ease)
      const ty = Math.cos(t * 0.023 + p.targetPhaseY) * 5 * ease + p.startTarget.y * (1 - ease)
      const tz = Math.cos(t * 0.027 + p.targetPhaseZ) * 12 * ease + p.startTarget.z * (1 - ease)
      this.controls.target.set(tx, ty, tz)

      const cosP = Math.cos(pitch)
      this.camera.position.set(
        tx + Math.sin(yaw) * cosP * dist,
        ty + Math.sin(pitch) * dist,
        tz + Math.cos(yaw) * cosP * dist,
      )

      // Smooth randomized roll around the viewing axis
      const rollAngle =
        (t * p.rollSpeed * p.rollDir +
          (Math.sin(t * p.rollWaveFreq + p.rollPhase1) - Math.sin(p.rollPhase1)) * p.rollWaveAmp +
          (Math.cos(t * p.rollWaveFreq * 0.63 + p.rollPhase2) - Math.cos(p.rollPhase2)) * 0.25) *
        ease

      const forward = this.controls.target.clone().sub(this.camera.position).normalize()
      const refUp = Math.abs(forward.y) > 0.96 ? new THREE.Vector3(0, 0, 1) : new THREE.Vector3(0, 1, 0)
      const right = new THREE.Vector3().crossVectors(forward, refUp).normalize()
      const baseUp = new THREE.Vector3().crossVectors(right, forward).normalize()
      const rolledUp = baseUp
        .multiplyScalar(Math.cos(rollAngle))
        .addScaledVector(right, Math.sin(rollAngle))
        .normalize()

      this.camera.up.copy(rolledUp)
      this.camera.lookAt(this.controls.target)
      return
    }

    if (this.flight) {
      const f = this.flight
      if (f.followId && f.offset) {
        const liveWorld = this.scene.getNodeWorldPosition(f.followId)
        if (liveWorld) {
          f.toTarget.copy(liveWorld)
          f.toPos.copy(liveWorld).add(f.offset)
        }
      }
      const rawT = Math.min(1, (performance.now() - f.startTime) / f.duration)
      const ease = easeInOutCubic(rawT)
      this.camera.position.lerpVectors(f.fromPos, f.toPos, ease)
      this.controls.target.lerpVectors(f.fromTarget, f.toTarget, ease)
      if (rawT >= 1) {
        this.flight = null
      }
    }

    this.controls.update()
  }

  dispose(): void {
    for (const fn of this._cleanupFns) {
      try {
        fn()
      } catch {}
    }
    this._cleanupFns = []
    this.controls.dispose()
  }
}
