/**
 * Host-side single source of truth for model configs (~/.dsh/llms-harness/models.json)
 * and harness runtime config (~/.dsh/llms-harness/harness.json).
 */
import { execFile } from 'node:child_process'
import {
  existsSync,
  mkdirSync,
  readFileSync,
  renameSync,
  unlinkSync,
  writeFileSync,
} from 'node:fs'
import { homedir } from 'node:os'
import { join, resolve } from 'node:path'
import type { LocalModelConfig, MeasuredModelStats } from '../shared/types.ts'
import {
  MODEL_REGISTRY,
  buildDefaultConfigsMap,
  cleanModelName,
  defaultConfigForModel,
  resolveModelEntry,
} from '../shared/model-registry.ts'
import { buildPresetIni, parseAndValidateOverrideArgs } from './preset.ts'
import { DEFAULT_CORDIS_PATCH_PATH, syncModelsToCordisPatch } from './cordis-patch-sync.ts'

export interface HarnessRuntimeConfig {
  routerPort: number
  proxyPort: number
  llamaServerBin: string
  debugBodies: boolean
  autoKeepAwakeOnWork: boolean
}

export const DEFAULT_HARNESS_CONFIG: HarnessRuntimeConfig = {
  routerPort: 8181,
  proxyPort: 1234,
  llamaServerBin: '/home/wannuwat_s/.local/bin/llama-server',
  debugBodies: false,
  autoKeepAwakeOnWork: true,
}

export function expandTilde(filePath: string): string {
  if (!filePath) return ''
  const trimmed = filePath.trim()
  if (trimmed === '~') return homedir()
  if (trimmed.startsWith('~/')) return join(homedir(), trimmed.slice(2))
  return trimmed
}

export function atomicWriteFile(targetPath: string, content: string): void {
  const tmpPath = `${targetPath}.tmp-${process.pid}-${Date.now()}`
  writeFileSync(tmpPath, content, 'utf8')
  renameSync(tmpPath, targetPath)
}

export class ConfigStore {
  readonly runtimeDir: string
  readonly modelsPath: string
  readonly harnessConfigPath: string
  readonly presetPath: string
  readonly templatesDir: string
  readonly logsDir: string

  private persistedConfigs: Record<string, LocalModelConfig> = {}
  /** Non-remembered overrides live in memory only for this DSH run (E6.3) */
  private transientOverrides: Record<string, LocalModelConfig> = {}
  private harnessConfig: HarnessRuntimeConfig = { ...DEFAULT_HARNESS_CONFIG }
  private listeners = new Set<(cfgs: Record<string, LocalModelConfig>) => void>()

  private readonly cordisPatchPath: string | null

  constructor(
    runtimeDir = join(homedir(), '.dsh', 'llms-harness'),
    opts?: { cordisPatchPath?: string | null },
  ) {
    this.runtimeDir = runtimeDir
    this.modelsPath = join(runtimeDir, 'models.json')
    this.harnessConfigPath = join(runtimeDir, 'harness.json')
    this.presetPath = join(runtimeDir, 'router-preset.ini')
    this.templatesDir = join(runtimeDir, 'templates')
    this.logsDir = join(runtimeDir, 'logs')
    const defaultRuntime = join(homedir(), '.dsh', 'llms-harness')
    this.cordisPatchPath =
      opts?.cordisPatchPath !== undefined
        ? opts.cordisPatchPath
        : resolve(runtimeDir) === resolve(defaultRuntime)
          ? DEFAULT_CORDIS_PATCH_PATH
          : null
    this.ensureDirs()
    this.loadHarnessConfig()
    this.loadModels()
  }

  private ensureDirs(): void {
    mkdirSync(this.runtimeDir, { recursive: true })
    mkdirSync(this.templatesDir, { recursive: true })
    mkdirSync(this.logsDir, { recursive: true })
  }

  getHarnessConfig(): HarnessRuntimeConfig {
    // Re-read harness.json if changed on disk (so debugBodies toggle takes effect live!)
    this.loadHarnessConfig()
    return { ...this.harnessConfig }
  }

  updateHarnessConfig(patch: Partial<HarnessRuntimeConfig>): HarnessRuntimeConfig {
    this.loadHarnessConfig()
    const next: HarnessRuntimeConfig = {
      routerPort:
        typeof patch.routerPort === 'number' && patch.routerPort > 0
          ? patch.routerPort
          : this.harnessConfig.routerPort,
      proxyPort:
        typeof patch.proxyPort === 'number' && patch.proxyPort > 0
          ? patch.proxyPort
          : this.harnessConfig.proxyPort,
      llamaServerBin:
        typeof patch.llamaServerBin === 'string' && patch.llamaServerBin.trim()
          ? patch.llamaServerBin.trim()
          : this.harnessConfig.llamaServerBin,
      debugBodies:
        typeof patch.debugBodies === 'boolean'
          ? patch.debugBodies
          : this.harnessConfig.debugBodies,
      autoKeepAwakeOnWork:
        typeof patch.autoKeepAwakeOnWork === 'boolean'
          ? patch.autoKeepAwakeOnWork
          : this.harnessConfig.autoKeepAwakeOnWork,
    }
    this.harnessConfig = next
    atomicWriteFile(this.harnessConfigPath, JSON.stringify(next, null, 2) + '\n')
    return { ...next }
  }

  async verifyLlamaServerBin(rawBinPath?: string): Promise<{
    ok: boolean
    binPath: string
    version: string
    supportsQwen4Lazy: boolean
    error?: string
  }> {
    const binPath = expandTilde((rawBinPath ?? this.getHarnessConfig().llamaServerBin).trim())
    if (!binPath || !existsSync(binPath)) {
      return {
        ok: false,
        binPath,
        version: '',
        supportsQwen4Lazy: false,
        error: `Binary not found: ${binPath || '(empty path)'}`,
      }
    }
    const run = (args: string[]) =>
      new Promise<{ ok: boolean; out: string; err?: string }>((resolvePromise) => {
        execFile(binPath, args, { timeout: 5000, maxBuffer: 512 * 1024 }, (err, stdout, stderr) => {
          const combined = `${stdout ?? ''}\n${stderr ?? ''}`.trim()
          resolvePromise({ ok: !err, out: combined, err: err?.message })
        })
      })

    const verRes = await run(['--version'])
    if (!verRes.ok && !verRes.out) {
      return {
        ok: false,
        binPath,
        version: '',
        supportsQwen4Lazy: false,
        error: verRes.err || 'Failed to execute llama-server --version',
      }
    }
    const versionLine =
      verRes.out
        .split(/\r?\n/)
        .map((l) => l.trim())
        .find((l) => /version/i.test(l) || /\d+\.\d+/.test(l)) ??
      verRes.out.split(/\r?\n/)[0] ??
      'unknown'

    const helpRes = await run(['--help'])
    const supportsQwen4Lazy = helpRes.out.includes('--lazy-mode')
    return {
      ok: true,
      binPath,
      version: versionLine.slice(0, 140),
      supportsQwen4Lazy,
    }
  }

  private loadHarnessConfig(): void {
    if (!existsSync(this.harnessConfigPath)) {
      this.harnessConfig = { ...DEFAULT_HARNESS_CONFIG }
      try {
        atomicWriteFile(this.harnessConfigPath, JSON.stringify(this.harnessConfig, null, 2) + '\n')
      } catch {
        // Ignore write error on read-only test dirs
      }
      return
    }
    try {
      const parsed = JSON.parse(readFileSync(this.harnessConfigPath, 'utf8')) as Partial<HarnessRuntimeConfig>
      this.harnessConfig = {
        routerPort: typeof parsed.routerPort === 'number' && parsed.routerPort > 0 ? parsed.routerPort : DEFAULT_HARNESS_CONFIG.routerPort,
        proxyPort: typeof parsed.proxyPort === 'number' && parsed.proxyPort > 0 ? parsed.proxyPort : DEFAULT_HARNESS_CONFIG.proxyPort,
        llamaServerBin: typeof parsed.llamaServerBin === 'string' && parsed.llamaServerBin.trim() ? parsed.llamaServerBin.trim() : DEFAULT_HARNESS_CONFIG.llamaServerBin,
        debugBodies: Boolean(parsed.debugBodies),
        autoKeepAwakeOnWork: typeof parsed.autoKeepAwakeOnWork === 'boolean' ? parsed.autoKeepAwakeOnWork : true,
      }
    } catch {
      this.harnessConfig = { ...DEFAULT_HARNESS_CONFIG }
    }
  }

  private loadModels(): void {
    const defaults = buildDefaultConfigsMap()
    if (!existsSync(this.modelsPath)) {
      this.persistedConfigs = defaults
      this.persistModels()
      return
    }

    try {
      const raw = JSON.parse(readFileSync(this.modelsPath, 'utf8')) as {
        version?: number
        models?: Record<string, Partial<LocalModelConfig>>
      } | Record<string, Partial<LocalModelConfig>>

      const map = (raw && typeof raw === 'object' && 'models' in raw && raw.models && typeof raw.models === 'object')
        ? (raw.models as Record<string, Partial<LocalModelConfig>>)
        : (raw as Record<string, Partial<LocalModelConfig>>)

      const merged: Record<string, LocalModelConfig> = {}
      for (const entry of MODEL_REGISTRY) {
        const base = defaults[entry.modelKey]
        const saved = map[entry.modelKey] ?? map[entry.dshModelId] ?? map[entry.routerName]
        merged[entry.modelKey] = saved ? this.normalizeConfig({ ...base, ...saved }, base) : base
      }
      this.persistedConfigs = merged
    } catch {
      this.persistedConfigs = defaults
      this.persistModels()
    }
  }

  private normalizeConfig(cfg: LocalModelConfig, base: LocalModelConfig): LocalModelConfig {
    const maxLayers =
      typeof cfg.maxLayers === 'number' && cfg.maxLayers > 0 ? Math.round(cfg.maxLayers) : base.maxLayers
    const maxContextLength =
      typeof cfg.maxContextLength === 'number' && cfg.maxContextLength >= 4096
        ? Math.round(cfg.maxContextLength)
        : base.maxContextLength
    const displayName = cleanModelName(cfg.displayName || base.displayName) || base.displayName
    const shortName =
      typeof cfg.shortName === 'string' && cfg.shortName.trim()
        ? cfg.shortName.trim()
        : base.shortName
    const isMoe = typeof cfg.isMoe === 'boolean' ? cfg.isMoe : base.isMoe
    const maxExperts =
      typeof cfg.maxExperts === 'number' && cfg.maxExperts >= 0
        ? Math.round(cfg.maxExperts)
        : base.maxExperts
    const defaultUsedExperts =
      typeof cfg.defaultUsedExperts === 'number' && cfg.defaultUsedExperts >= 0
        ? Math.round(cfg.defaultUsedExperts)
        : base.defaultUsedExperts
    const baseWeightsGb =
      typeof cfg.baseWeightsGb === 'number' && cfg.baseWeightsGb > 0
        ? Math.round(cfg.baseWeightsGb * 100) / 100
        : base.baseWeightsGb

    return {
      ...base,
      ...cfg,
      modelKey: base.modelKey,
      dshModelId: base.dshModelId,
      routerName: base.routerName,
      slug: base.slug,
      displayName,
      shortName,
      architecture:
        typeof cfg.architecture === 'string' && cfg.architecture.trim()
          ? cfg.architecture.trim()
          : base.architecture,
      quantLabel:
        typeof cfg.quantLabel === 'string' && cfg.quantLabel.trim()
          ? cfg.quantLabel.trim()
          : base.quantLabel,
      sizeLabel:
        typeof cfg.sizeLabel === 'string' && cfg.sizeLabel.trim()
          ? cfg.sizeLabel.trim()
          : base.sizeLabel,
      baseWeightsGb,
      maxLayers,
      autoFit: typeof cfg.autoFit === 'boolean' ? cfg.autoFit : base.autoFit,
      gpuOffloadLayers: typeof cfg.gpuOffloadLayers === 'number'
        ? Math.max(0, Math.min(maxLayers, cfg.gpuOffloadLayers))
        : base.gpuOffloadLayers,
      maxContextLength,
      defaultUsedExperts,
      maxExperts,
      isMoe,
      role: base.role,
      ggufPath: expandTilde(cfg.ggufPath || base.ggufPath),
      mmprojPath: cfg.mmprojPath !== undefined ? expandTilde(cfg.mmprojPath) : base.mmprojPath,
      cpuThreadsBatch: typeof cfg.cpuThreadsBatch === 'number' && cfg.cpuThreadsBatch > 0
        ? cfg.cpuThreadsBatch
        : base.cpuThreadsBatch,
    }
  }

  private persistModels(): void {
    const payload = {
      version: 4,
      updatedAt: new Date().toISOString(),
      models: this.persistedConfigs,
    }
    atomicWriteFile(this.modelsPath, JSON.stringify(payload, null, 2) + '\n')
  }

  getAll(): Record<string, LocalModelConfig> {
    const result: Record<string, LocalModelConfig> = {}
    for (const [k, v] of Object.entries(this.persistedConfigs)) {
      result[k] = this.transientOverrides[k] ?? v
    }
    return result
  }

  getOrderedList(): LocalModelConfig[] {
    const all = this.getAll()
    return MODEL_REGISTRY.map(entry => all[entry.modelKey] ?? defaultConfigForModel(entry.modelKey, entry.displayName))
  }

  getByIdOrName(idOrName: string): LocalModelConfig | undefined {
    const entry = resolveModelEntry(idOrName)
    if (!entry) return undefined
    const all = this.getAll()
    return all[entry.modelKey]
  }

  /**
   * Save a model config. Validates override args before applying.
   * When `remember: false`, stores in memory only (not written to models.json).
   */
  save(cfg: LocalModelConfig, opts: { remember: boolean }): LocalModelConfig {
    if (cfg.llamaArgsOverrideEnabled && cfg.llamaArgsOverride.trim()) {
      parseAndValidateOverrideArgs(cfg.llamaArgsOverride)
    }

    const entry = resolveModelEntry(cfg.modelKey) ?? resolveModelEntry(cfg.dshModelId) ?? resolveModelEntry(cfg.displayName)
    if (!entry) {
      throw new Error(`Unknown model: ${cfg.modelKey || cfg.displayName}`)
    }

    const base = defaultConfigForModel(entry.modelKey, entry.displayName)
    const existing = this.persistedConfigs[entry.modelKey] ?? base
    const normalized = this.normalizeConfig(
      {
        ...cfg,
        rememberSettings: opts.remember,
        measured: cfg.measured ?? existing.measured,
      },
      base,
    )

    const prevDisplayName = existing.displayName
    const prevContextLength = existing.contextLength

    if (opts.remember) {
      delete this.transientOverrides[entry.modelKey]
      this.persistedConfigs[entry.modelKey] = normalized
      this.persistModels()
    } else {
      this.transientOverrides[entry.modelKey] = normalized
    }

    if (
      this.cordisPatchPath &&
      opts.remember &&
      (normalized.displayName !== prevDisplayName || normalized.contextLength !== prevContextLength)
    ) {
      syncModelsToCordisPatch(this.getOrderedList(), this.cordisPatchPath)
    }

    this.writePresetFile()
    this.notify()
    return normalized
  }

  reset(modelIdOrKey: string): LocalModelConfig {
    const entry = resolveModelEntry(modelIdOrKey)
    if (!entry) throw new Error(`Unknown model: ${modelIdOrKey}`)
    const existing = this.persistedConfigs[entry.modelKey]
    const fresh = defaultConfigForModel(entry.modelKey, entry.displayName)
    if (existing?.measured) {
      fresh.measured = existing.measured
    }
    delete this.transientOverrides[entry.modelKey]
    this.persistedConfigs[entry.modelKey] = fresh
    this.persistModels()
    this.writePresetFile()
    this.notify()
    return fresh
  }

  updateMeasured(idOrName: string, patch: Partial<MeasuredModelStats>): void {
    const entry = resolveModelEntry(idOrName)
    if (!entry) return
    const cur = this.persistedConfigs[entry.modelKey]
    if (!cur) return
    const prev: MeasuredModelStats = cur.measured ?? {
      vramPeakGb: 0,
      ramPeakGb: 0,
      loadSeconds: 0,
      prefillTps: 0,
      decodeTps: 0,
      at: new Date().toISOString(),
    }
    const next: MeasuredModelStats = {
      ...prev,
      ...patch,
      at: new Date().toISOString(),
    }
    this.persistedConfigs[entry.modelKey] = { ...cur, measured: next }
    if (this.transientOverrides[entry.modelKey]) {
      this.transientOverrides[entry.modelKey] = {
        ...this.transientOverrides[entry.modelKey],
        measured: next,
      }
    }
    try {
      this.persistModels()
    } catch {
      // Ignore write failures
    }
    this.notify()
  }

  /**
   * Synchronize any custom chat templates to disk and atomically regenerate `router-preset.ini`.
   */
  writePresetFile(): string {
    this.ensureDirs()
    const list = this.getOrderedList()
    const resolveTemplateFile = (cfg: LocalModelConfig): string | undefined => {
      const tplPath = resolve(this.templatesDir, `${cfg.routerName}.jinja`)
      if (cfg.chatTemplate.trim()) {
        atomicWriteFile(tplPath, cfg.chatTemplate)
        return tplPath
      }
      if (existsSync(tplPath)) {
        try { unlinkSync(tplPath) } catch {}
      }
      return undefined
    }

    const ini = buildPresetIni(list, resolveTemplateFile)
    atomicWriteFile(this.presetPath, ini)
    return this.presetPath
  }

  subscribe(fn: (cfgs: Record<string, LocalModelConfig>) => void): () => void {
    this.listeners.add(fn)
    return () => { this.listeners.delete(fn) }
  }

  private notify(): void {
    const snap = this.getAll()
    for (const fn of this.listeners) {
      try { fn(snap) } catch {}
    }
  }
}
