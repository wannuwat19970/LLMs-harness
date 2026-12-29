/**
 * On-Demand Discord Remote Mode Toggle (Phase 3B-3, §6.5).
 *
 * Mounted in BOTH native DSH slots (Locked D3):
 * 1. `sidebar.footer.action` (`id: 'llms-discord-toggle-sidebar'`, `order: 10`)
 *    - Supports both `wide: true` expanded sidebar row AND `wide: false` 56px icon rail.
 * 2. `conversation.session.header.utilities` (`id: 'llms-discord-toggle-header'`, `order: 10`)
 *    - Compact top-right utility icon button during active chat sessions.
 */
import { useState } from 'react'
import {
  toggleDiscordRemoteMode,
  useDiscordStatus,
} from './engine-client.ts'

/** Crisp 16×16 1px stroke outline Discord icon matching BrainOutlineIcon optical weight. */
export function DiscordOutlineIcon({
  size = 16,
  className,
}: {
  size?: number
  className?: string
}) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 16 16"
      fill="none"
      className={className}
      aria-hidden="true"
    >
      <path
        d="M5.4 3.4C4.2 3.7 3.2 4.2 2.4 4.9C1.6 7 1.3 9.2 1.6 11.4C2.5 12.2 3.6 12.7 4.7 13L5.4 11.8M10.6 3.4C11.8 3.7 12.8 4.2 13.6 4.9C14.4 7 14.7 9.2 14.4 11.4C13.5 12.2 12.4 12.7 11.3 13L10.6 11.8"
        stroke="currentColor"
        strokeWidth="1"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M5.4 3.4C6.2 3.1 7.1 3 8 3C8.9 3 9.8 3.1 10.6 3.4"
        stroke="currentColor"
        strokeWidth="1"
        strokeLinecap="round"
      />
      <path
        d="M4.6 11.2C6.8 11.9 9.2 11.9 11.4 11.2"
        stroke="currentColor"
        strokeWidth="1"
        strokeLinecap="round"
      />
      <circle cx="5.9" cy="8.4" r="1.05" stroke="currentColor" strokeWidth="1" />
      <circle cx="10.1" cy="8.4" r="1.05" stroke="currentColor" strokeWidth="1" />
    </svg>
  )
}

function useDiscordToggleControl() {
  const status = useDiscordStatus()
  const [busy, setBusy] = useState(false)

  const configured = status.configured
  const mode = !configured ? 'not_configured' : status.remoteMode
  const isOn = mode === 'on'
  const isConnecting = mode === 'connecting' || busy

  const tooltip = !configured
    ? 'Discord not configured (missing ~/.dsh/llms-harness/discord.json)'
    : isConnecting
      ? 'Discord Remote: Connecting…'
      : isOn
        ? 'Discord Remote: LIVE — click to disconnect'
        : mode === 'error'
          ? `Discord Remote: Error (${status.error || 'connection failed'}) — click to retry`
          : 'Discord Remote: OFF (Local mode — click to connect)'

  const handleClick = async () => {
    if (!configured || busy) return
    setBusy(true)
    try {
      const targetEnabled = !(status.remoteMode === 'on' || status.remoteMode === 'connecting')
      await toggleDiscordRemoteMode(targetEnabled)
    } catch {
      // Status store reflects host error state via SSE/fallback
    } finally {
      setBusy(false)
    }
  }

  return {
    configured,
    mode,
    isOn,
    isConnecting,
    busy,
    tooltip,
    handleClick,
  }
}

/**
 * Mounted in `sidebar.footer.action` (Hero screen + active chats).
 */
export function SidebarDiscordToggle(props: { wide?: boolean }) {
  const wide = props.wide !== false
  const { configured, mode, isOn, isConnecting, busy, tooltip, handleClick } =
    useDiscordToggleControl()

  const stateClass = !configured
    ? 'lh-discord-unconfigured'
    : isConnecting
      ? 'lh-discord-connecting'
      : isOn
        ? 'lh-discord-on'
        : mode === 'error'
          ? 'lh-discord-error'
          : 'lh-discord-off'

  return (
    <div className={`lh-discord-sidebar-wrap ${wide ? 'lh-discord-wide' : 'lh-discord-rail'}`}>
      <button
        type="button"
        className={`lh-discord-sidebar-btn ${stateClass}`}
        disabled={!configured || busy}
        title={tooltip}
        aria-label={tooltip}
        aria-pressed={isOn}
        data-llms-discord-toggle="sidebar"
        data-discord-mode={mode}
        onClick={() => {
          void handleClick()
        }}
      >
        <span className="lh-discord-icon-wrap">
          <DiscordOutlineIcon size={16} />
          {isOn && <span className="lh-discord-dot" aria-hidden="true" />}
        </span>
        {wide && (
          <>
            <span className="lh-discord-sidebar-label">Discord</span>
            <span className={`lh-discord-sidebar-badge ${stateClass}`}>
              {!configured
                ? 'N/A'
                : isConnecting
                  ? '…'
                  : isOn
                    ? 'LIVE'
                    : mode === 'error'
                      ? 'ERR'
                      : 'OFF'}
            </span>
          </>
        )}
      </button>
    </div>
  )
}

/**
 * Mounted in `conversation.session.header.utilities` (top-right during active chats).
 */
export function HeaderDiscordToggle() {
  const { configured, mode, isOn, isConnecting, busy, tooltip, handleClick } =
    useDiscordToggleControl()

  const stateClass = !configured
    ? 'lh-discord-unconfigured'
    : isConnecting
      ? 'lh-discord-connecting'
      : isOn
        ? 'lh-discord-on'
        : mode === 'error'
          ? 'lh-discord-error'
          : 'lh-discord-off'

  return (
    <button
      type="button"
      className={`lh-discord-header-btn ${stateClass}`}
      disabled={!configured || busy}
      title={tooltip}
      aria-label={tooltip}
      aria-pressed={isOn}
      data-llms-discord-toggle="header"
      data-discord-mode={mode}
      onClick={() => {
        void handleClick()
      }}
    >
      <span className="lh-discord-icon-wrap">
        <DiscordOutlineIcon size={16} />
        {isOn && <span className="lh-discord-dot" aria-hidden="true" />}
      </span>
    </button>
  )
}
