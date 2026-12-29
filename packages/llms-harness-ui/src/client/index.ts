/**
 * LLMs harness UI — Browser client plugin entry (Phase 2A + 2B).
 *
 * Registers:
 * - Dynamic Purple (Qwen/default) / Blue (Gemma) app-wide accent theme
 * - 35:65 LLMs harness SVG banner (hero & top-left sidebar) + active model vector icon
 * - SSE host bridge connection (`startBridgeConnection`) for live engine/config/telemetry sync
 * - Mode Selector (Lite/Build/Batch + Gemma auto-Lite) + LM-Studio-style Unload button (2-step confirm)
 *   + Pixelated Model Selector (live Not loaded / Loading / Ready / Error badges) + Effort slider
 * - LM-Studio-exact Config Modal (host synced, Load / Save & Reload)
 * - No-Model Guard (`conversation.input.overlay`) blocking send while preserving typed prompt
 * - Mid-chat Model Switch Dialog, 2-step Unload Confirm, and Mutating-tool Retry Confirm (`shell.overlay`)
 * - Latest-turn-only Retry action (`conversation.chat.assistant-actions` & `conversation.chat.turnTail`)
 * - Vault & Schedule sidebar panel
 */
import type { DshModelId, HarnessModeId } from '../shared/types.ts'
import { isGemmaModel, resolveModelEntry } from '../shared/model-registry.ts'
import { LLMsHarnessHeroMark, LLMsHarnessMark, LLMsHarnessWordmark } from './Brand.tsx'
import { ModelConfigModalHost } from './ModelConfigModal.tsx'
import { CompactModelSelector } from './ModelSelector.tsx'
import {
  DeleteSessionConfirmDialogHost,
  DistillSessionDialogHost,
  ModelSwitchDialogHost,
  RetryConfirmDialogHost,
  UnloadConfirmDialogHost,
} from './ModelSwitchDialog.tsx'
import { NoModelGuard } from './NoModelGuard.tsx'
import { AssistantRetryAction, FailedTurnRetryAction } from './RetryAction.tsx'
import { TurnMemoryBadge } from './TurnMemoryBadge.tsx'
import { setActiveModelTheme } from './model-config-store.ts'
import {
  distillDialogStore,
  engineStateStore,
  fetchHarnessJson,
  harnessBridge,
  openDeleteSessionConfirm,
  openRetryConfirm,
  pulseNoModelNotice,
  startBridgeConnection,
  type DistillResultSummary,
} from './engine-client.ts'
import { mountDynamicFavicon, type DynamicFaviconController } from './favicon.ts'
import { mountDocumentBranding, mountStyles } from './styles.ts'
import { VaultScheduleMainPanel, VaultSidebarIcon } from './VaultSchedulePanel.tsx'
import { VaultToolRow } from './VaultToolRow.tsx'
import { HeaderDiscordToggle, SidebarDiscordToggle } from './DiscordToggle.tsx'
import {
  DiscordSettingsTab,
  DiscordTabIcon,
  PromptTabIcon,
  SystemPromptsSettingsTab,
  ToolDefinitionsSettingsTab,
  ToolsTabIcon,
} from './SettingsTabs.tsx'

export const name = 'llms-harness-ui'
export const inject = ['slots']

const BRAND_PRIORITY = -10
const MODEL_SEAT_PRIORITY = -10
const HERO_PRESET_HIDE_PRIORITY = -10
const VAULT_PANEL_ID = 'llms-vault'
const SAVED_MODE_KEY = 'llms-harness:active-mode:v1'
const SAVED_NON_GEMMA_MODE_KEY = 'llms-harness:non-gemma-mode:v1'
const NO_WORKSPACE_TITLE = 'No Workspace'

/** Module-level guard so HMR doesn't yank the user back to No Workspace mid-session */
let didSelectNoWorkspaceOnStartup = false

function normalizePath(p: string | undefined | null): string {
  if (!p) return ''
  return p.replace(/[\\/]+$/, '')
}

function inferCasualPathFallback(items: readonly WorkspaceItemLike[]): string | undefined {
  for (const w of items) {
    const p = normalizePath(w.path ?? w.cwd)
    const m = p.match(/^(\/(?:home|Users)\/[^/]+)\//)
    if (m?.[1]) {
      return `${m[1]}/.dsh/llms-harness/${NO_WORKSPACE_TITLE}`
    }
  }
  return undefined
}

interface SessionSummaryLike {
  id?: string
  sessionId?: string
  blank?: boolean
  running?: boolean
  cwd?: string
  title?: string
  projectionValues?: {
    agentPreset?: unknown
    contextPressure?: {
      pressureTokens?: number
      projectedTokens?: number
    }
  }
}

interface WorkspaceItemLike {
  workspaceId?: string
  id?: string
  path?: string
  cwd?: string
  title?: string
  displayTitle?: string
  sessionIds?: readonly string[]
  sessions?: readonly { sessionId?: string; id?: string }[]
}

interface SessionFaceLike {
  prompt?: (
    content: unknown[],
    mode: 'queue' | 'steer',
    signal?: AbortSignal,
    requestId?: string,
  ) => Promise<{ ok: boolean; error?: { message?: string } }>
  cancel?: () => Promise<unknown>
  rename?: (title: string) => Promise<unknown>
  readAttachment?: (attachment: unknown) => Promise<{
    ok: boolean
    value?: { attachment: Record<string, unknown>; data: Uint8Array }
  }>
}

interface SessionRefLike {
  sessionId: string
  ready: Promise<{ session: SessionFaceLike }>
  release: () => void
}

interface AnyClientContext {
  effect: (fn: () => (() => void) | void, label?: string) => void
  inject: (deps: string[], fn: (scope: AnyClientContext) => void) => void
  slots: {
    inject: (slot: string, fn: () => unknown) => () => void
    register: (options: Record<string, unknown>, component: unknown) => () => void
  }
  modelDirectories?: {
    directoryFor: (sessionId: string) => {
      store: {
        subscribe: (fn: () => void) => () => void
        getSnapshot: () => {
          current: { provider: string; model: string; reasoningEffort?: string } | null
        }
      }
      load: () => Promise<unknown>
      select: (selection: unknown) => Promise<{ ok: boolean; error?: { code?: string; message?: string } } | undefined>
    }
  }
  sessions?: {
    subagentAddress: (sessionId: string) => unknown
    list?: {
      subscribe: (fn: () => void) => () => void
      getSnapshot: () => { phase?: string; byId: Record<string, SessionSummaryLike | undefined> }
    }
    projectionValues?: (sessionId: string) => {
      contextPressure?: {
        pressureTokens?: number
        projectedTokens?: number
      }
      agentPreset?: unknown
    } | undefined
    binding?: (sessionId: string) => { session: SessionFaceLike } | undefined
    using?: <T>(
      target: string,
      options: { source: string },
      operation: (ref: SessionRefLike) => T | Promise<T>,
    ) => Promise<T>
    selectModel?: (req: {
      sessionId: string
      provider: string
      model: string
      reasoningEffort?: string
    }) => Promise<{ ok: boolean; error?: { message?: string } }>
    create?: (opts?: {
      workspaceId?: string
      cwd?: string
      sessionId?: string
      agentPreset?: string
    }) => Promise<string | { ok: boolean; value?: { sessionId: string }; error?: { message?: string } }>
    fork?: (opts: {
      sessionId: string
      atSeq?: number
      increaseTitle?: boolean
      allowMigration?: boolean
    }) => Promise<string | { ok: boolean; value?: { sessionId: string }; error?: { message?: string } }>
    rename?: (sessionId: string, title: string) => Promise<unknown>
  }
  workspaces?: {
    list?: {
      subscribe?: (fn: () => void) => () => void
      getSnapshot: () => {
        phase?: string
        items?: readonly WorkspaceItemLike[]
        archivedSessionIds?: readonly string[]
      }
    }
    create?: (input: { path: string }) => Promise<WorkspaceItemLike>
    rename?: (workspaceId: string, title: string) => Promise<WorkspaceItemLike>
    insertBefore?: (workspaceId: string, beforeWorkspaceId?: string) => Promise<void>
    getSnapshot?: () => {
      items?: readonly WorkspaceItemLike[]
      byId?: Record<string, WorkspaceItemLike | undefined>
    }
    store?: {
      getSnapshot?: () => {
        items?: readonly WorkspaceItemLike[]
        byId?: Record<string, WorkspaceItemLike | undefined>
      }
    }
  }
  uiWorkspace?: {
    openSession: (sessionId: string) => void
    openWorkspace?: (
      workspaceId: string,
      beforeOpen?: (sessionId: string) => void,
      options?: { agentPreset?: string },
    ) => Promise<void>
    archiveSession: (sessionId: string, opts?: { stopActivity?: boolean }) => Promise<void>
    connectWorkspace?: (workspaceId: string, opts?: { agentPreset?: string }) => Promise<string>
    startSession?: (workspaceId?: string, options?: Record<string, unknown>) => void
    createDirectory?: (path: string, name: string) => Promise<string>
  }
  layout?: {
    toggleSidebar?: () => void
  }
  contextMenus?: {
    register: (contribution: {
      id: string
      target: string
      order: number
      observe?: (target: { sessionId: string; displayTitle?: string }) => ReadonlyArray<unknown>
      resolve: (target: { sessionId: string; displayTitle?: string }) => ReadonlyArray<{
        id: string
        label: string
        disabled?: boolean
        icon?: { key: string }
        danger?: boolean
        separatorBefore?: boolean
        afterContent?: boolean
        run?: () => void | Promise<void>
      }>
    }) => () => void
  }
  remote?: {
    agentPresets?: {
      select: (sessionId: string, presetId: string) => Promise<{
        ok: boolean
        value?: string
        error?: { message?: string; details?: { reason?: string } }
      }>
    }
    session?: {
      prompt: (req: {
        requestId: string
        sessionId: string
        mode: 'queue' | 'steer'
        content: readonly unknown[]
        clientTimeZone?: string
      }) => Promise<{ ok: boolean; error?: { message?: string } }>
      cancel: (req: { sessionId: string }) => Promise<unknown>
      rename?: (req: { sessionId: string; title: string }) => Promise<unknown>
    }
  }
}

function EmptyHeroAgentPreset() {
  return null
}

function normalizeModeId(val: unknown, fallback: HarnessModeId): HarnessModeId {
  if (val === 'minimal' || val === 'standard' || val === 'ptc') return val
  return fallback
}

function loadSavedMode(key: string, fallback: HarnessModeId): HarnessModeId {
  try {
    const raw = typeof localStorage !== 'undefined' ? localStorage.getItem(key) : null
    return normalizeModeId(raw, fallback)
  } catch {
    return fallback
  }
}

function saveMode(key: string, mode: HarnessModeId): void {
  try {
    if (typeof localStorage !== 'undefined') localStorage.setItem(key, mode)
  } catch {
    // Ignore storage errors
  }
}

function extractSessionId(res: unknown): string | undefined {
  if (typeof res === 'string' && res.length > 0) return res
  if (typeof res === 'object' && res !== null) {
    const obj = res as { ok?: boolean; value?: { sessionId?: string }; sessionId?: string }
    if (obj.ok && typeof obj.value?.sessionId === 'string') return obj.value.sessionId
    if (typeof obj.sessionId === 'string') return obj.sessionId
  }
  return undefined
}

function findWorkspaceIdForSession(
  workspaces: AnyClientContext['workspaces'],
  sessionId: string,
  cwd?: string,
): string | undefined {
  const snap =
    workspaces?.list?.getSnapshot?.() ??
    workspaces?.getSnapshot?.() ??
    workspaces?.store?.getSnapshot?.()
  if (!snap) return undefined
  const items = 'items' in snap && snap.items ? [...snap.items] : []
  const byId = 'byId' in snap && snap.byId
    ? Object.values(snap.byId).filter((w): w is WorkspaceItemLike => Boolean(w))
    : []
  const list = items.length > 0 ? items : byId

  const wsIdOf = (ws: WorkspaceItemLike): string | undefined => ws.workspaceId ?? ws.id
  const wsPathOf = (ws: WorkspaceItemLike): string | undefined => ws.path ?? ws.cwd

  for (const ws of list) {
    if (ws.sessionIds?.includes(sessionId)) return wsIdOf(ws)
    if (ws.sessions?.some(s => (s.sessionId ?? s.id) === sessionId)) return wsIdOf(ws)
  }
  if (cwd) {
    const byCwd = list.find(ws => wsPathOf(ws) === cwd)
    if (byCwd) return wsIdOf(byCwd)
  }
  return list[0] ? wsIdOf(list[0]) : undefined
}

function focusComposerInput(): void {
  setTimeout(() => {
    const editor = document.querySelector<HTMLElement>('[data-composer-card] [contenteditable="true"]')
    editor?.focus()
  }, 150)
}

function uint8ToBase64(bytes: Uint8Array): string {
  let binary = ''
  const chunk = 0x8000
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk))
  }
  return btoa(binary)
}

async function resolvePromptParts(
  parts: readonly unknown[],
  sourceSession?: SessionFaceLike,
): Promise<unknown[]> {
  const out: unknown[] = []
  for (const part of parts) {
    if (typeof part !== 'object' || part === null) continue
    const p = part as Record<string, unknown>
    if (p.type === 'text' && typeof p.text === 'string') {
      out.push({ type: 'text', text: p.text })
    } else if (p.type === 'image') {
      if (typeof p.data === 'string' && typeof p.mediaType === 'string') {
        out.push({
          type: 'image',
          mediaType: p.mediaType,
          data: p.data,
          ...(typeof p.name === 'string' ? { name: p.name } : {}),
        })
      } else if (sourceSession?.readAttachment) {
        try {
          const res = await sourceSession.readAttachment(p)
          if (res.ok && res.value?.data) {
            const att = res.value.attachment
            const mediaType =
              typeof att.mediaType === 'string'
                ? att.mediaType
                : typeof p.mediaType === 'string'
                  ? p.mediaType
                  : 'image/png'
            const name =
              typeof att.name === 'string'
                ? att.name
                : typeof p.name === 'string'
                  ? p.name
                  : undefined
            out.push({
              type: 'image',
              mediaType,
              data: uint8ToBase64(res.value.data),
              ...(name ? { name } : {}),
            })
          }
        } catch {
          // Skip unreadable image attachment
        }
      }
    } else if (p.type === 'file' && typeof p.receiptId === 'string') {
      out.push({ type: 'file', receiptId: p.receiptId })
    } else if (typeof p.text === 'string') {
      out.push({ type: 'text', text: p.text })
    }
  }
  return out
}

function resolveTimeZone(): string | undefined {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone
  } catch {
    return undefined
  }
}

function makeUuid(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID()
  }
  return `req-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`
}

export function apply(ctx: AnyClientContext): void {
  // 0. Start Host <-> Client SSE bridge connection
  ctx.effect(() => startBridgeConnection(), 'llms-harness-ui: host bridge SSE')

  // 1. Mount dynamic Purple/Blue styles, "LLMs harness" document title & `</>` favicon
  ctx.effect(() => mountStyles(), 'llms-harness-ui: styles')
  ctx.effect(() => mountDocumentBranding(), 'llms-harness-ui: document branding')
  let faviconCtrl: DynamicFaviconController | null = null
  ctx.effect(() => {
    faviconCtrl = mountDynamicFavicon()
    return () => {
      faviconCtrl?.dispose()
      faviconCtrl = null
    }
  }, 'llms-harness-ui: dynamic favicon')

  // 2. SVG Banner & Sidebar Brand
  ctx.slots.inject('sidebar.brand.mark', () =>
    ctx.slots.register({ name: 'sidebar.brand.mark', priority: BRAND_PRIORITY }, LLMsHarnessMark))

  ctx.slots.inject('sidebar.brand.name', () =>
    ctx.slots.register({ name: 'sidebar.brand.name', priority: BRAND_PRIORITY }, LLMsHarnessWordmark))

  ctx.slots.inject('conversation.hero.brand.mark', () =>
    ctx.slots.register({ name: 'conversation.hero.brand.mark', priority: BRAND_PRIORITY }, LLMsHarnessHeroMark))

  // Hide old Mode Selector from the hero row next to workspace picker
  ctx.slots.inject('conversation.hero.agentPreset', () =>
    ctx.slots.register({
      name: 'conversation.hero.agentPreset',
      priority: HERO_PRESET_HIDE_PRIORITY,
    }, EmptyHeroAgentPreset))

  // 3. Global modal / dialog hosts in `shell.overlay`
  ctx.slots.inject('shell.overlay', () =>
    ctx.slots.register({ name: 'shell.overlay', id: 'llms-model-config-modal' }, ModelConfigModalHost))
  ctx.slots.inject('shell.overlay', () =>
    ctx.slots.register({ name: 'shell.overlay', id: 'llms-model-switch-dialog' }, ModelSwitchDialogHost))
  ctx.slots.inject('shell.overlay', () =>
    ctx.slots.register({ name: 'shell.overlay', id: 'llms-unload-confirm-dialog' }, UnloadConfirmDialogHost))
  ctx.slots.inject('shell.overlay', () =>
    ctx.slots.register({ name: 'shell.overlay', id: 'llms-retry-confirm-dialog' }, RetryConfirmDialogHost))
  ctx.slots.inject('shell.overlay', () =>
    ctx.slots.register({ name: 'shell.overlay', id: 'llms-delete-session-confirm-dialog' }, DeleteSessionConfirmDialogHost))
  ctx.slots.inject('shell.overlay', () =>
    ctx.slots.register({ name: 'shell.overlay', id: 'llms-distill-session-dialog' }, DistillSessionDialogHost))

  const startDistillAndArchiveFlow = (sessionId: string, displayTitle: string) => {
    const eng = engineStateStore.getSnapshot()
    if (eng.status !== 'ready' || !eng.routerName) {
      return
    }
    const isSlowQwen38 =
      eng.modelId === '3' || eng.routerName.toLowerCase().includes('qwen3.8')

    const executeDistill = () => {
      const abortCtrl = new AbortController()
      distillDialogStore.set({
        phase: 'running',
        sessionId,
        displayTitle,
        stage: 'reading-transcript',
        onCancel: () => {
          abortCtrl.abort()
        },
      })

      void (async () => {
        try {
          const res = await fetchHarnessJson<DistillResultSummary>('/vault/distill', {
            method: 'POST',
            body: JSON.stringify({ sessionId }),
            signal: abortCtrl.signal,
          })
          // Archive session ONLY after vault writes succeed (§8.2 step 7)
          await uiWorkspaceRef?.archiveSession(sessionId, { stopActivity: true }).catch(() => {})
          distillDialogStore.set({
            phase: 'done',
            sessionId,
            displayTitle,
            result: res,
          })
        } catch (err) {
          if (abortCtrl.signal.aborted) return
          distillDialogStore.set({
            phase: 'error',
            sessionId,
            displayTitle,
            error: err instanceof Error ? err.message : String(err),
            onArchiveAnyway: async () => {
              await uiWorkspaceRef?.archiveSession(sessionId, { stopActivity: true }).catch(() => {})
            },
          })
        }
      })()
    }

    if (isSlowQwen38) {
      distillDialogStore.set({
        phase: 'confirm-slow',
        sessionId,
        displayTitle,
        onProceedSlow: () => {
          executeDistill()
        },
      })
    } else {
      executeDistill()
    }
  }

  // 3b. Native "Distill & Archive" and "Delete session" items in every session's right-click / `...` menu
  ctx.inject(['contextMenus'], (s) => {
    const cm = s.contextMenus
    if (!cm?.register) return

    const disposeDistill = cm.register({
      id: 'llms-harness.session.distill-archive',
      target: 'session',
      order: 650,
      observe: () => [engineStateStore],
      resolve: (target) => {
        const archivedIds = workspacesRef?.list?.getSnapshot()?.archivedSessionIds ?? []
        if (archivedIds.includes(target.sessionId)) return []
        const eng = engineStateStore.getSnapshot()
        const isModelReady = eng.status === 'ready' && Boolean(eng.routerName)
        return [
          {
            id: 'distill-archive',
            label: isModelReady ? 'Distill & Archive' : 'Distill & Archive (Load a model to distill)',
            disabled: !isModelReady,
            icon: { key: 'workspace.archive' },
            afterContent: true,
            run: () => {
              if (!isModelReady) return
              startDistillAndArchiveFlow(target.sessionId, target.displayTitle ?? '')
            },
          },
        ]
      },
    })

    const disposeDelete = cm.register({
      id: 'llms-harness.session.delete',
      target: 'session',
      order: 700,
      resolve: (target) => [
        {
          id: 'delete-session',
          label: 'Delete session',
          icon: { key: 'workspace.delete' },
          danger: true,
          afterContent: true,
          run: () => {
            openDeleteSessionConfirm({
              sessionId: target.sessionId,
              displayTitle: target.displayTitle ?? '',
              onConfirm: async (confirmOpts) => {
                if (confirmOpts?.distillFirst) {
                  await fetchHarnessJson<DistillResultSummary>('/vault/distill', {
                    method: 'POST',
                    body: JSON.stringify({ sessionId: target.sessionId }),
                  })
                }
                // 1. Archive & stop activity first so DSH removes it from sidebar and releases file locks
                await uiWorkspaceRef?.archiveSession(target.sessionId, { stopActivity: true }).catch(() => {})
                // 2. Give DSH a moment to flush/close the file handle, then remove ONLY this session's folder
                await new Promise((r) => setTimeout(r, 150))
                const res = await harnessBridge.deleteSession(target.sessionId)
                if (!res.ok) {
                  throw new Error(res.error ?? 'Failed to delete session files')
                }
              },
            })
          },
        },
      ],
    })
    s.effect(() => () => {
      disposeDistill()
      disposeDelete()
    }, 'llms-harness-ui: session distill & delete context menus')
  })

  // Capture optional workspace/navigation/remote services safely via Cordis nested inject keys
  let uiWorkspaceRef: AnyClientContext['uiWorkspace']
  let workspacesRef: AnyClientContext['workspaces']
  let remoteAgentPresetsRef: NonNullable<AnyClientContext['remote']>['agentPresets']
  let remoteSessionRef: NonNullable<AnyClientContext['remote']>['session']

  // Reactive No Workspace (Casual Chat) state
  let casualWorkspaceId: string | undefined
  let casualWorkspacePath: string | undefined
  const casualListeners = new Set<() => void>()
  const notifyCasual = () => {
    for (const fn of casualListeners) fn()
  }

  // Blink the bottom-right grey status dot on the `</>` favicon while any session is running.
  ctx.inject(['sessions'], (s) => {
    const list = s.sessions?.list
    if (!list) return
    const syncFavicon = () => {
      const byId = list.getSnapshot().byId
      const anyRunning = Object.values(byId).some(row => Boolean(row?.running))
      faviconCtrl?.setWorking(anyRunning)
    }
    syncFavicon()
    const unsub = list.subscribe(syncFavicon)
    s.effect(() => () => {
      unsub()
      faviconCtrl?.setWorking(false)
    }, 'llms-harness-ui: favicon running status')
  })

  // Keep sidebar EXPANDED on startup; auto-collapse it only when the user sends a message
  // (detected cleanly via rising edge of `session.running: false -> true`).
  ctx.inject(['layout', 'sessions'], (s) => {
    const layout = s.layout
    const list = s.sessions?.list
    if (!layout?.toggleSidebar || !list) return

    const prevRunning = new Map<string, boolean>()
    const seed = list.getSnapshot().byId
    for (const [sid, row] of Object.entries(seed)) {
      if (row) prevRunning.set(sid, Boolean(row.running))
    }

    const collapseSidebarIfExpanded = () => {
      if (typeof window === 'undefined') return
      const sidebarEl = document.querySelector<HTMLElement>('aside, [class*="sidebarCol"]')
      const width = sidebarEl?.getBoundingClientRect().width ?? 0
      if (window.innerWidth >= 1024) {
        if (width > 120) layout.toggleSidebar?.()
      } else {
        const mask = document.querySelector<HTMLElement>('[data-sidebar-mask]')
        if (mask && width > 120) layout.toggleSidebar?.()
      }
    }

    const unsub = list.subscribe(() => {
      const byId = list.getSnapshot().byId
      let justStartedRunning = false
      for (const [sid, row] of Object.entries(byId)) {
        const nowRunning = Boolean(row?.running)
        const wasRunning = prevRunning.get(sid) ?? false
        if (nowRunning && !wasRunning) {
          justStartedRunning = true
        }
        prevRunning.set(sid, nowRunning)
      }
      if (justStartedRunning) {
        collapseSidebarIfExpanded()
      }
    })

    s.effect(() => unsub, 'llms-harness-ui: collapse sidebar on message send')
  })

  // Ensure the hidden `~/.dsh/llms-harness/No Workspace` directory is registered as "No Workspace",
  // pinned at the top of the folder selector & sidebar, selected automatically on every startup,
  // and used as the default when clicking "+ New Session".
  ctx.inject(['workspaces', 'uiWorkspace', 'sessions'], (s) => {
    workspacesRef = s.workspaces
    uiWorkspaceRef = s.uiWorkspace
    const wsSvc = s.workspaces
    const uiWs = s.uiWorkspace
    const sessList = s.sessions?.list
    if (!wsSvc || !uiWs) return

    // 1. Default "+ New Session" (when no explicit workspaceId is passed) to "No Workspace"
    const origStartSession = uiWs.startSession?.bind(uiWs)
    if (origStartSession) {
      uiWs.startSession = (workspaceId?: string, options?: Record<string, unknown>) => {
        if (workspaceId === undefined && casualWorkspaceId) {
          return origStartSession(casualWorkspaceId, {
            agentPreset: 'minimal',
            ...(options ?? {}),
          })
        }
        return origStartSession(workspaceId, options)
      }
    }

    // 2. Register & pin "No Workspace", and switch to it once on startup
    let ensureInFlight = false
    let startupTimer: ReturnType<typeof setTimeout> | null = null

    const selectNoWorkspaceOnStartup = (wsId: string) => {
      if (didSelectNoWorkspaceOnStartup) return
      const sessPhase = sessList?.getSnapshot().phase
      if (sessPhase && sessPhase !== 'ready') return
      didSelectNoWorkspaceOnStartup = true
      // Defer 60ms so DSH's own startup restoration begins first and `openWorkspace`
      // cleanly supersedes it via `layout.beginNavigation()`.
      startupTimer = setTimeout(() => {
        startupTimer = null
        if (uiWs.openWorkspace) {
          void uiWs.openWorkspace(wsId, undefined, { agentPreset: 'minimal' }).catch(() => {})
        } else {
          origStartSession?.(wsId, { agentPreset: 'minimal' })
        }
      }, 60)
    }

    const syncNoWorkspace = async () => {
      const snap = wsSvc.list?.getSnapshot()
      if (!snap || (snap.phase && snap.phase !== 'ready')) return
      const items = snap.items ?? []

      const targetPath =
        engineStateStore.getSnapshot().casualWorkspacePath ??
        inferCasualPathFallback(items)
      if (!targetPath) return
      const normTarget = normalizePath(targetPath)
      if (casualWorkspacePath !== normTarget) {
        casualWorkspacePath = normTarget
        notifyCasual()
      }

      const existing = items.find(w => normalizePath(w.path ?? w.cwd) === normTarget)
      if (existing) {
        const id = existing.workspaceId ?? existing.id
        if (id) {
          if (casualWorkspaceId !== id) {
            casualWorkspaceId = id
            notifyCasual()
          }
          selectNoWorkspaceOnStartup(id)
        }
        if (ensureInFlight || !id) return
        ensureInFlight = true
        try {
          const title = existing.displayTitle ?? existing.title
          if (title !== NO_WORKSPACE_TITLE && wsSvc.rename) {
            await wsSvc.rename(id, NO_WORKSPACE_TITLE).catch(() => {})
          }
          const firstId = items[0]?.workspaceId ?? items[0]?.id
          if (firstId && firstId !== id && wsSvc.insertBefore) {
            await wsSvc.insertBefore(id, firstId).catch(() => {})
          }
        } finally {
          ensureInFlight = false
        }
        return
      }

      if (ensureInFlight || !wsSvc.create) return
      ensureInFlight = true
      try {
        const parentDir = normTarget.slice(0, normTarget.lastIndexOf('/'))
        if (parentDir && uiWs.createDirectory) {
          await uiWs.createDirectory(parentDir, NO_WORKSPACE_TITLE).catch(() => {})
        }
        const created = await wsSvc.create({ path: targetPath })
        const id = created.workspaceId ?? created.id
        if (id) {
          casualWorkspaceId = id
          notifyCasual()
          if ((created.displayTitle ?? created.title) !== NO_WORKSPACE_TITLE && wsSvc.rename) {
            await wsSvc.rename(id, NO_WORKSPACE_TITLE).catch(() => {})
          }
          const firstId = wsSvc.list?.getSnapshot().items?.[0]?.workspaceId
          if (firstId && firstId !== id && wsSvc.insertBefore) {
            await wsSvc.insertBefore(id, firstId).catch(() => {})
          }
          selectNoWorkspaceOnStartup(id)
        }
      } catch (err) {
        console.warn('[llms-harness] Failed to register No Workspace:', err)
      } finally {
        ensureInFlight = false
      }
    }

    const unsubEng = engineStateStore.subscribe(() => { void syncNoWorkspace() })
    const unsubWs = wsSvc.list?.subscribe?.(() => { void syncNoWorkspace() })
    const unsubSess = sessList?.subscribe?.(() => {
      if (casualWorkspaceId) selectNoWorkspaceOnStartup(casualWorkspaceId)
    })
    void syncNoWorkspace()

    s.effect(() => () => {
      if (startupTimer) clearTimeout(startupTimer)
      unsubEng()
      unsubWs?.()
      unsubSess?.()
      if (origStartSession) {
        uiWs.startSession = origStartSession
      }
    }, 'llms-harness-ui: No Workspace registration & startup default')
  })

  ctx.inject(['remote', 'remote.agentPresets'], (s) => {
    remoteAgentPresetsRef = s.remote?.agentPresets
  })
  ctx.inject(['remote', 'remote.session'], (s) => {
    remoteSessionRef = s.remote?.session
  })

  // 4. Mode Selector + Unload button + Model Selector + No-Model Guard + Retry
  let preferredMode: HarnessModeId = loadSavedMode(SAVED_MODE_KEY, 'standard')
  let lastNonGemmaMode: HarnessModeId = loadSavedMode(SAVED_NON_GEMMA_MODE_KEY, 'standard')
  const sessionModeOverrides = new Map<string, HarnessModeId>()
  const modeListeners = new Set<() => void>()
  const notifyMode = () => {
    for (const fn of modeListeners) fn()
  }

  ctx.inject(['slots', 'modelDirectories', 'sessions'], (scope) => {
    const models = scope.modelDirectories!
    const sessions = scope.sessions!

    // Helper: create a brand-new blank session with target model & mode (Option A) and load model (B5.5)
    const startNewChatWithModel = async (
      currentSessionId: string,
      opts: {
        provider: string
        modelId: DshModelId
        defaultEffort?: string
        currentMode: HarnessModeId
        leavingGemma: boolean
      },
    ): Promise<void> => {
      try {
        const summary = sessions.list?.getSnapshot().byId[currentSessionId]
        const targetIsGemma = isGemmaModel(opts.modelId)

        // Option A (confirmed by user):
        // - Target Gemma -> Lite
        // - Leaving Gemma for Qwen -> restore lastNonGemmaMode
        // - Otherwise -> keep currentMode
        const targetMode: HarnessModeId = targetIsGemma
          ? 'minimal'
          : opts.leavingGemma
            ? lastNonGemmaMode
            : opts.currentMode

        preferredMode = targetMode
        saveMode(SAVED_MODE_KEY, targetMode)
        if (!targetIsGemma) {
          lastNonGemmaMode = targetMode
          saveMode(SAVED_NON_GEMMA_MODE_KEY, targetMode)
        }
        notifyMode()

        const wsId = findWorkspaceIdForSession(
          workspacesRef,
          currentSessionId,
          summary?.cwd,
        )

        let newSessionId: string | undefined
        if (sessions.create) {
          const created = await sessions.create({
            ...(wsId ? { workspaceId: wsId } : summary?.cwd ? { cwd: summary.cwd } : {}),
            agentPreset: targetMode,
          })
          newSessionId = extractSessionId(created)
        }
        if (!newSessionId && wsId && uiWorkspaceRef?.connectWorkspace) {
          newSessionId = await uiWorkspaceRef.connectWorkspace(wsId, { agentPreset: targetMode })
        }
        if (!newSessionId) {
          console.error('[llms-harness] Failed to create new session for model switch')
          return
        }

        // Navigate immediately and start loading the target model right away
        setActiveModelTheme(opts.modelId)
        uiWorkspaceRef?.openSession(newSessionId)
        void harnessBridge.load(opts.modelId)

        // Apply target preset & model selection cleanly once the new session is retained/open
        const selectionPayload = {
          provider: opts.provider,
          model: opts.modelId,
          ...(opts.defaultEffort !== undefined ? { reasoningEffort: opts.defaultEffort } : {}),
        }

        const applySessionSetup = async () => {
          if (remoteAgentPresetsRef) {
            await remoteAgentPresetsRef.select(newSessionId!, targetMode).catch(() => {})
          }
          const targetDir = models.directoryFor(newSessionId!)
          await targetDir.load().catch(() => {})
          const selRes = await targetDir.select(selectionPayload)
          if (selRes && !selRes.ok) {
            throw new Error(selRes.error?.message ?? 'Model selection failed')
          }
        }

        try {
          if (sessions.using) {
            await sessions.using(newSessionId, { source: 'llmsSwitch' }, async (ref) => {
              await ref.ready
              await applySessionSetup()
            })
          } else {
            await applySessionSetup()
          }
        } catch {
          // Retry once after view mounts
          setTimeout(() => {
            void applySessionSetup().catch(() => {})
          }, 250)
        }

        notifyMode()
        focusComposerInput()
      } catch (err) {
        console.error('[llms-harness] startNewChatWithModel failed:', err)
      }
    }

    // Helper: execute latest-turn Retry (B6)
    const executeRetryForSession = async (sessionId: string): Promise<void> => {
      try {
        const dir = models.directoryFor(sessionId)
        const currentSel = dir.store.getSnapshot().current
        const activeEntry = resolveModelEntry(currentSel?.model)
        const eng = engineStateStore.getSnapshot()

        // E8 guard applies on Retry too
        const engineReady =
          !eng.port1234Error &&
          eng.status === 'ready' &&
          Boolean(eng.routerName) &&
          (!activeEntry || eng.routerName === activeEntry.routerName)
        if (!engineReady) {
          pulseNoModelNotice(sessionId)
          return
        }

        const inspection = await harnessBridge.inspectRetry(sessionId)
        if (!inspection.canRetry || inspection.userContent.length === 0) return

        const runRetry = async () => {
          const remoteSession = remoteSessionRef
          const oldBinding = sessions.binding?.(sessionId)

          // 1. Resolve prompt parts (including any stored image attachments) BEFORE archiving old session
          const parts = await resolvePromptParts(inspection.userContent, oldBinding?.session)
          if (parts.length === 0) return

          // 2. Abort any in-flight work first
          await oldBinding?.session.cancel?.().catch(() => {})
          await remoteSession?.cancel({ sessionId }).catch(() => {})

          // 3. Build replacement session with ZERO trace of attempt 1
          let nextSessionId: string | undefined
          if (inspection.prevTurnEndSeq >= 0 && sessions.fork) {
            const forked = await sessions.fork({
              sessionId,
              atSeq: inspection.prevTurnEndSeq,
              allowMigration: true,
            })
            nextSessionId = extractSessionId(forked)
          } else if (sessions.create) {
            const summary = sessions.list?.getSnapshot().byId[sessionId]
            const wsId = findWorkspaceIdForSession(
              workspacesRef,
              sessionId,
              inspection.cwd ?? summary?.cwd,
            )
            const preset =
              inspection.agentPreset ??
              (typeof summary?.projectionValues?.agentPreset === 'string'
                ? summary.projectionValues.agentPreset
                : undefined)
            const created = await sessions.create({
              ...(wsId
                ? { workspaceId: wsId }
                : (inspection.cwd ?? summary?.cwd)
                  ? { cwd: inspection.cwd ?? summary?.cwd }
                  : {}),
              ...(preset ? { agentPreset: preset } : {}),
            })
            nextSessionId = extractSessionId(created)
          }

          if (!nextSessionId) {
            console.error('[llms-harness] Retry could not create replacement session')
            return
          }

          // 4. Switch UI to replacement session, configure model+effort, archive attempt-1 session, and re-send prompt
          uiWorkspaceRef?.openSession(nextSessionId)

          const finalizeAndPrompt = async (sessionFace?: SessionFaceLike) => {
            // Preserve custom title on Turn 1 retries (forks already inherit title)
            if (inspection.prevTurnEndSeq < 0 && inspection.title) {
              if (sessionFace?.rename) {
                await sessionFace.rename(inspection.title).catch(() => {})
              } else if (remoteSession?.rename) {
                await remoteSession.rename({ sessionId: nextSessionId!, title: inspection.title }).catch(() => {})
              }
            }

            if (currentSel) {
              try {
                const nextDir = models.directoryFor(nextSessionId!)
                await nextDir.load().catch(() => {})
                await nextDir.select(currentSel)
              } catch {}
            }

            // Archive old attempt session so attempt 1 never survives in sidebar/reload
            await uiWorkspaceRef?.archiveSession(sessionId, { stopActivity: true }).catch(() => {})

            // Re-send exact original user message unchanged
            if (sessionFace?.prompt) {
              const res = await sessionFace.prompt(parts, 'queue')
              if (!res.ok) {
                console.error('[llms-harness] Retry prompt rejected:', res.error)
              }
            } else if (remoteSession) {
              const res = await remoteSession.prompt({
                requestId: makeUuid(),
                sessionId: nextSessionId!,
                mode: 'queue',
                content: parts,
                clientTimeZone: resolveTimeZone(),
              })
              if (!res.ok) {
                console.error('[llms-harness] Retry remote prompt rejected:', res.error)
              }
            }
          }

          if (sessions.using) {
            await sessions.using(nextSessionId, { source: 'llmsRetry' }, async (ref) => {
              const binding = await ref.ready
              await finalizeAndPrompt(binding?.session)
            })
          } else {
            await finalizeAndPrompt(sessions.binding?.(nextSessionId)?.session)
          }
        }

        // B6.4: Confirm dialog if previous attempt ran mutating tools
        if (inspection.mutatingToolCalls.length > 0) {
          openRetryConfirm({
            sessionId,
            inspection,
            onConfirm: runRetry,
          })
          return
        }

        await runRetry()
      } catch (err) {
        console.error('[llms-harness] Retry failed:', err)
      }
    }

    // 4a. No-Model Guard (`conversation.input.overlay`, E8)
    scope.slots.inject('conversation.input.overlay', () => scope.slots.register({
      name: 'conversation.input.overlay',
      id: 'llms-no-model-guard',
      inject: (sessionId: string) => ({
        sessionId,
        directory: models.directoryFor(sessionId).store,
      }),
    }, NoModelGuard))

    // 4b. Mode Selector + Unload button + Model Selector (`conversation.input.model`)
    scope.slots.inject('conversation.input.model', () => scope.slots.register({
      name: 'conversation.input.model',
      priority: MODEL_SEAT_PRIORITY,
      inject: (sessionId: string) => {
        const directory = models.directoryFor(sessionId)
        const available = sessions.subagentAddress(sessionId) === undefined

        let cachedSnap: { current: HarnessModeId; locked: boolean } = {
          current: preferredMode,
          locked: false,
        }

        const computeModeSnapshot = () => {
          const summary = sessions.list?.getSnapshot().byId[sessionId]
          const sessionPreset = summary?.projectionValues?.agentPreset
          const isBlank = summary?.blank !== false
          const override = isBlank ? sessionModeOverrides.get(sessionId) : undefined
          const current = override ?? normalizeModeId(sessionPreset, preferredMode)
          const locked = !isBlank
          if (cachedSnap.current !== current || cachedSnap.locked !== locked) {
            cachedSnap = { current, locked }
          }
          return cachedSnap
        }

        const presetState = {
          subscribe: (fn: () => void) => {
            modeListeners.add(fn)
            const unsubList = sessions.list ? sessions.list.subscribe(fn) : () => {}
            return () => {
              modeListeners.delete(fn)
              unsubList()
            }
          },
          getSnapshot: computeModeSnapshot,
        }

        const selectPreset = async (
          presetId: HarnessModeId,
          opts?: { rememberNonGemma?: boolean },
        ): Promise<{ ok: boolean; error?: string }> => {
          preferredMode = presetId
          sessionModeOverrides.set(sessionId, presetId)
          saveMode(SAVED_MODE_KEY, presetId)
          if (opts?.rememberNonGemma !== false) {
            lastNonGemmaMode = presetId
            saveMode(SAVED_NON_GEMMA_MODE_KEY, presetId)
          }
          notifyMode()

          const remotePresets = remoteAgentPresetsRef ?? scope.remote?.agentPresets ?? ctx.remote?.agentPresets
          const summary = sessions.list?.getSnapshot().byId[sessionId]
          if (remotePresets && (!summary || summary.blank !== false)) {
            try {
              const res = await remotePresets.select(sessionId, presetId)
              if (!res.ok) {
                sessionModeOverrides.delete(sessionId)
                notifyMode()
                const reason = res.error?.details?.reason ?? res.error?.message ?? 'Could not switch mode'
                return { ok: false, error: reason }
              }
            } catch (err) {
              sessionModeOverrides.delete(sessionId)
              notifyMode()
              return { ok: false, error: err instanceof Error ? err.message : String(err) }
            }
          }
          notifyMode()
          return { ok: true }
        }

        const computeIsCasual = (): boolean => {
          const summary = sessions.list?.getSnapshot().byId[sessionId]
          if (casualWorkspacePath && summary?.cwd && normalizePath(summary.cwd) === casualWorkspacePath) {
            return true
          }
          if (casualWorkspaceId) {
            const wsItems = workspacesRef?.list?.getSnapshot().items ?? []
            const casualWs = wsItems.find(w => (w.workspaceId ?? w.id) === casualWorkspaceId)
            if (casualWs?.sessionIds?.includes(sessionId)) return true
            if (casualWs?.sessions?.some(s => (s.sessionId ?? s.id) === sessionId)) return true
          }
          return false
        }

        const casualState = {
          subscribe: (fn: () => void) => {
            casualListeners.add(fn)
            const unsubList = sessions.list ? sessions.list.subscribe(fn) : () => {}
            const unsubWs = workspacesRef?.list?.subscribe ? workspacesRef.list.subscribe(fn) : () => {}
            return () => {
              casualListeners.delete(fn)
              unsubList()
              unsubWs()
            }
          },
          getSnapshot: computeIsCasual,
        }

        const getSessionTokens = (): number => {
          const proj = sessions.projectionValues?.(sessionId)
          const summary = sessions.list?.getSnapshot().byId[sessionId]
          const pressure = proj?.contextPressure ?? summary?.projectionValues?.contextPressure
          return pressure?.projectedTokens ?? pressure?.pressureTokens ?? 0
        }

        return {
          sessionId,
          available,
          directory: directory.store,
          load: () => {
            if (available) directory.load().catch(() => {})
          },
          select: (selection: unknown) => available
            ? directory.select(selection)
            : Promise.resolve(undefined),
          presetState,
          casualState,
          selectPreset,
          getLastNonGemmaMode: () => lastNonGemmaMode,
          getSessionTokens,
          startNewChatWithModel: (opts: {
            provider: string
            modelId: DshModelId
            defaultEffort?: string
            currentMode: HarnessModeId
            leavingGemma: boolean
          }) => startNewChatWithModel(sessionId, opts),
        }
      },
    }, CompactModelSelector))

    // 4c. Latest-turn Retry actions (`conversation.chat.assistant-actions` & `conversation.chat.turnTail`, B6)
    const makeRunningStore = (sessionId: string) => ({
      subscribe: (fn: () => void) => (sessions.list ? sessions.list.subscribe(fn) : () => {}),
      getSnapshot: () => Boolean(sessions.list?.getSnapshot().byId[sessionId]?.running),
    })

    scope.slots.inject('conversation.chat.assistant-actions', () => scope.slots.register({
      name: 'conversation.chat.assistant-actions',
      id: 'llms-retry-assistant-action',
      inject: (sessionId: string) => ({
        sessionId,
        runningState: makeRunningStore(sessionId),
        onRetry: () => executeRetryForSession(sessionId),
      }),
    }, AssistantRetryAction))

    scope.slots.inject('conversation.chat.turnTail', () => scope.slots.register({
      name: 'conversation.chat.turnTail',
      id: 'llms-retry-failed-turn-action',
      inject: (sessionId: string) => ({
        sessionId,
        runningState: makeRunningStore(sessionId),
        onRetry: () => executeRetryForSession(sessionId),
      }),
    }, FailedTurnRetryAction))

    scope.slots.inject('conversation.chat.turnTail', () => scope.slots.register({
      name: 'conversation.chat.turnTail',
      id: 'llms-turn-memory-badge',
      inject: (sessionId: string) => ({
        sessionId,
        runningState: makeRunningStore(sessionId),
      }),
    }, TurnMemoryBadge))
  })

  // 5. Vault, Schedule, Discord, GPU Job & Visual Self-Check chat tool rows (`tool.call.toolview`, ALL 9 tools)
  for (const toolKey of [
    'vault_search',
    'vault_read',
    'vault_write',
    'schedule',
    'discord_send',
    'run_gpu_job',
    'visual_check',
    'record_rollout',
    'render_plot_preview',
  ] as const) {
    ctx.slots.inject('tool.call.toolview', () =>
      ctx.slots.register({
        name: 'tool.call.toolview',
        key: toolKey,
      }, VaultToolRow))
  }

  // 5b. Discord Remote Mode Toggle in BOTH `sidebar.footer.action` AND `conversation.session.header.utilities` (Locked D3)
  ctx.slots.inject('sidebar.footer.action', () =>
    ctx.slots.register({
      name: 'sidebar.footer.action',
      id: 'llms-discord-toggle-sidebar',
      order: 10,
      label: () => 'Discord',
    }, SidebarDiscordToggle))

  ctx.slots.inject('conversation.session.header.utilities', () =>
    ctx.slots.register({
      name: 'conversation.session.header.utilities',
      id: 'llms-discord-toggle-header',
      order: 10,
      label: () => 'Discord',
    }, HeaderDiscordToggle))

  ctx.slots.inject('main', () =>
    ctx.slots.register({
      name: 'main',
      key: VAULT_PANEL_ID,
    }, VaultScheduleMainPanel))

  ctx.slots.inject('sidebar.panellist', () =>
    ctx.slots.register({
      name: 'sidebar.panellist',
      id: VAULT_PANEL_ID,
      order: 5,
      label: () => 'Vault & Schedule',
    }, VaultSidebarIcon))

  // 6. Native `⚙` Settings tabs directly beneath `Agent presets` (order: 25, 26, 27, Phase 3B-2)
  ctx.slots.inject('settings.section', () => {
    const d1 = ctx.slots.register({
      name: 'settings.section',
      id: 'llms-system-prompts',
      order: 25,
      label: () => 'System Prompts',
    }, SystemPromptsSettingsTab)
    const d2 = ctx.slots.register({
      name: 'settings.section',
      id: 'llms-tool-definitions',
      order: 26,
      label: () => 'Tool Definitions',
    }, ToolDefinitionsSettingsTab)
    const d3 = ctx.slots.register({
      name: 'settings.section',
      id: 'llms-discord',
      order: 27,
      label: () => 'Discord',
    }, DiscordSettingsTab)
    return () => { d1(); d2(); d3() }
  })

  ctx.slots.inject('settings.section.icon', () => {
    const i1 = ctx.slots.register({ name: 'settings.section.icon', id: 'llms-system-prompts' }, PromptTabIcon)
    const i2 = ctx.slots.register({ name: 'settings.section.icon', id: 'llms-tool-definitions' }, ToolsTabIcon)
    const i3 = ctx.slots.register({ name: 'settings.section.icon', id: 'llms-discord' }, DiscordTabIcon)
    return () => { i1(); i2(); i3() }
  })
}
