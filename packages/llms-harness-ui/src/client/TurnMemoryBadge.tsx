/**
 * Minimalist borderless post-response status tags rendered directly BELOW the
 * `Copy · Retry · Branch · Usage` action bar (`conversation.chat.turnTail`):
 * - `[GlobeIcon] Explored N sources, [BrainIcon] Added N memories`
 *
 * Matches the quiet inline typography of DSH's `Searched the web` row:
 * - Persists across browser reloads via `GET /harness/session/turn-memories?sessionId=...`.
 * - Refreshes live when a turn finishes or an SSE `vault` event arrives.
 */
import { useEffect, useSyncExternalStore } from 'react'
import type {
  SessionTurnMemoriesResponse,
  TurnMemoryEntry,
  TurnSourceEntry,
} from '../shared/types.ts'
import { BrainOutlineIcon } from './BrainIcon.tsx'
import { harnessBridge, vaultSyncVersionStore } from './engine-client.ts'
import { SimpleStore } from './model-config-store.ts'

/** Crisp 14×14 outline globe matching BrainOutlineIcon & DSH's Searched-the-web icon weight. */
function GlobeOutlineIcon({ size = 14 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 16 16"
      fill="none"
      aria-hidden="true"
    >
      <circle cx="8" cy="8" r="6.25" stroke="currentColor" strokeWidth="1.15" />
      <ellipse cx="8" cy="8" rx="2.9" ry="6.25" stroke="currentColor" strokeWidth="1.1" />
      <path d="M2.2 6h11.6M2.2 10h11.6" stroke="currentColor" strokeWidth="1.1" />
    </svg>
  )
}

interface TurnActivityCacheEntry {
  turns: Record<string, TurnMemoryEntry[]>
  sourcesByTurn: Record<string, TurnSourceEntry[]>
  inflight: boolean
  lastFetchedAt: number
}

const turnMemoryCacheStore = new SimpleStore<Record<string, TurnActivityCacheEntry>>({})

export function refreshTurnMemories(sessionId: string, force = false): void {
  if (!sessionId) return
  const current = turnMemoryCacheStore.getSnapshot()[sessionId]
  if (current?.inflight) return
  if (!force && current && Date.now() - current.lastFetchedAt < 400) return

  turnMemoryCacheStore.set((prev) => ({
    ...prev,
    [sessionId]: {
      turns: prev[sessionId]?.turns ?? {},
      sourcesByTurn: prev[sessionId]?.sourcesByTurn ?? {},
      inflight: true,
      lastFetchedAt: prev[sessionId]?.lastFetchedAt ?? 0,
    },
  }))

  void harnessBridge
    .inspectTurnMemories(sessionId)
    .then((res: SessionTurnMemoriesResponse) => {
      turnMemoryCacheStore.set((prev) => ({
        ...prev,
        [sessionId]: {
          turns: res?.turns ?? {},
          sourcesByTurn: res?.sourcesByTurn ?? {},
          inflight: false,
          lastFetchedAt: Date.now(),
        },
      }))
    })
    .catch(() => {
      turnMemoryCacheStore.set((prev) => ({
        ...prev,
        [sessionId]: {
          turns: prev[sessionId]?.turns ?? {},
          sourcesByTurn: prev[sessionId]?.sourcesByTurn ?? {},
          inflight: false,
          lastFetchedAt: Date.now(),
        },
      }))
    })
}

function useTurnActivity(
  sessionId: string,
  turn: number | undefined,
  isRunning: boolean,
): { memories: TurnMemoryEntry[]; sources: TurnSourceEntry[] } {
  const cacheMap = useSyncExternalStore(
    turnMemoryCacheStore.subscribe,
    turnMemoryCacheStore.getSnapshot,
  )
  const vaultVersion = useSyncExternalStore(
    vaultSyncVersionStore.subscribe,
    vaultSyncVersionStore.getSnapshot,
  )

  useEffect(() => {
    if (!sessionId) return
    refreshTurnMemories(sessionId, true)
    if (!isRunning) {
      const t = setTimeout(() => refreshTurnMemories(sessionId, true), 450)
      return () => clearTimeout(t)
    }
  }, [sessionId, isRunning, vaultVersion])

  if (turn === undefined) return { memories: [], sources: [] }
  const key = String(turn)
  return {
    memories: cacheMap[sessionId]?.turns?.[key] ?? [],
    sources: cacheMap[sessionId]?.sourcesByTurn?.[key] ?? [],
  }
}

function buildMemoryHeadline(entries: readonly TurnMemoryEntry[]): string {
  if (entries.length === 1) {
    const e = entries[0]!
    if (e.mode === 'create') return 'Added 1 memory'
    if (e.mode === 'replace_section') return 'Fixed 1 memory'
    return 'Updated 1 memory'
  }
  const allCreate = entries.every((e) => e.mode === 'create')
  const allFix = entries.every((e) => e.mode === 'replace_section')
  const allAppend = entries.every((e) => e.mode === 'append')
  if (allCreate) return `Added ${entries.length} memories`
  if (allFix) return `Fixed ${entries.length} memories`
  if (allAppend) return `Updated ${entries.length} memories`
  return `Saved ${entries.length} memories`
}

function buildSourceHeadline(sources: readonly TurnSourceEntry[]): string {
  return sources.length === 1 ? 'Explored 1 source' : `Explored ${sources.length} sources`
}

export type TurnPropLike = number | { turn?: number } | undefined

function resolveTurnNumber(turn: TurnPropLike): number | undefined {
  if (typeof turn === 'number' && Number.isFinite(turn)) return turn
  if (typeof turn === 'object' && turn !== null && typeof turn.turn === 'number' && Number.isFinite(turn.turn)) {
    return turn.turn
  }
  return undefined
}

export interface TurnMemoryBadgeProps {
  turn?: TurnPropLike
  seq?: number
  sessionId: string
  runningState: {
    subscribe: (fn: () => void) => () => void
    getSnapshot: () => boolean
  }
}

export function TurnMemoryBadge({
  turn,
  sessionId,
  runningState,
}: TurnMemoryBadgeProps) {
  const turnNum = resolveTurnNumber(turn)
  const isRunning = useSyncExternalStore(runningState.subscribe, runningState.getSnapshot)
  const { memories, sources } = useTurnActivity(sessionId, turnNum, isRunning)

  if (memories.length === 0 && sources.length === 0) return null

  return (
    <div className="lh-turn-memory-wrap" data-turn-memory={turnNum}>
      <div className="lh-turn-meta-row">
        {sources.length > 0 && (
          <span className="lh-turn-meta-item">
            <span className="lh-turn-meta-icon">
              <GlobeOutlineIcon size={14} />
            </span>
            <span className="lh-turn-meta-label">
              {buildSourceHeadline(sources)}
              {memories.length > 0 ? ',' : ''}
            </span>
          </span>
        )}

        {memories.length > 0 && (
          <span className="lh-turn-meta-item">
            <span className="lh-turn-meta-icon">
              <BrainOutlineIcon size={14} />
            </span>
            <span className="lh-turn-meta-label">{buildMemoryHeadline(memories)}</span>
          </span>
        )}
      </div>
    </div>
  )
}
