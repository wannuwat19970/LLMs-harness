declare module 'three' {
  export type Vector2 = any
  export type Vector3 = any
  export type Euler = any
  export type Color = any
  export type CanvasTexture = any
  export type WebGLRenderer = any
  export type Scene = any
  export type PerspectiveCamera = any
  export type Group = any
  export type Object3D = any
  export type Points = any
  export type BufferGeometry = any
  export type BufferAttribute = any
  export type ShaderMaterial = any
  export type Sprite = any
  export type SpriteMaterial = any
  export type LineSegments = any
  export type Mesh = any
  export type MeshBasicMaterial = any
  export type Material = any
  export type RingGeometry = any

  export const Vector2: any
  export const Vector3: any
  export const Euler: any
  export const Color: any
  export const CanvasTexture: any
  export const WebGLRenderer: any
  export const Scene: any
  export const PerspectiveCamera: any
  export const Group: any
  export const Object3D: any
  export const Points: any
  export const BufferGeometry: any
  export const BufferAttribute: any
  export const ShaderMaterial: any
  export const Sprite: any
  export const SpriteMaterial: any
  export const LineSegments: any
  export const Mesh: any
  export const MeshBasicMaterial: any
  export const RingGeometry: any
  export const SRGBColorSpace: any
  export const ACESFilmicToneMapping: any
  export const AdditiveBlending: any
  export const DoubleSide: any
}

declare module 'three/examples/jsm/controls/OrbitControls.js' {
  export class OrbitControls {
    constructor(camera: any, domElement: HTMLElement)
    enableDamping: boolean
    dampingFactor: number
    rotateSpeed: number
    zoomSpeed: number
    panSpeed: number
    minDistance: number
    maxDistance: number
    enabled: boolean
    target: any
    update(): void
    dispose(): void
    addEventListener(event: string, listener: (...args: any[]) => void): void
    removeEventListener(event: string, listener: (...args: any[]) => void): void
  }
}

declare module 'three/examples/jsm/postprocessing/EffectComposer.js' {
  export class EffectComposer {
    constructor(renderer: any)
    addPass(pass: any): void
    setPixelRatio(ratio: number): void
    setSize(w: number, h: number): void
    render(): void
    dispose(): void
  }
}

declare module 'three/examples/jsm/postprocessing/RenderPass.js' {
  export class RenderPass {
    constructor(scene: any, camera: any)
  }
}

declare module 'three/examples/jsm/postprocessing/UnrealBloomPass.js' {
  export class UnrealBloomPass {
    constructor(resolution: any, strength: number, radius: number, threshold: number)
    resolution: any
    dispose(): void
  }
}

declare module 'three/examples/jsm/postprocessing/OutputPass.js' {
  export class OutputPass {
    constructor()
  }
}
