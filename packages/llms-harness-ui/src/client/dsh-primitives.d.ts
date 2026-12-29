declare module '@deepseek-ai/dsh-client-ui-primitives' {
  import type { ComponentType, CSSProperties, ReactNode, Ref } from 'react'

  export const IconAgentPresetOutlineRegular: ComponentType<{ size?: number; className?: string }>
  export const IconCheckOutlineRegular: ComponentType<{ size?: number; className?: string }>
  export const IconChevronDownOutlineRegular: ComponentType<{ size?: number; className?: string }>
  export const IconChevronLeftOutlineRegular: ComponentType<{ size?: number; className?: string }>
  export const IconChevronRightOutlineRegular: ComponentType<{ size?: number; className?: string }>
  export const IconClockOutlineRegular: ComponentType<{ size?: number; className?: string }>
  export const IconDatabaseOutlineRegular: ComponentType<{ size?: number; className?: string }>
  export const IconEyeOutlineRegular: ComponentType<{ size?: number; className?: string }>
  export const IconInspectOutlineRegular: ComponentType<{ size?: number; className?: string }>
  export const IconQuestionOutlineRegular: ComponentType<{ size?: number; className?: string }>
  export const IconSettingsOutlineRegular: ComponentType<{ size?: number; className?: string }>
  export const IconTrashOutlineRegular: ComponentType<{ size?: number; className?: string }>
  export const IconWarningOutlineRegular: ComponentType<{ size?: number; className?: string }>
  export const StateDot: ComponentType<{ state?: string }>
  export const TextShimmer: ComponentType<{
    active?: boolean
    className?: string
    children?: ReactNode
  }>
  export const DisclosureRow: ComponentType<{
    rowClassName?: string
    leadingClassName?: string
    titleClassName?: string
    icon: ReactNode
    title: string
    running?: boolean
    open: boolean
    expandable: boolean
    expandOnRowClick?: boolean
    keepContentWhenOpen?: boolean
    onToggle: () => void
    collapsedContent?: ReactNode
    children?: ReactNode
  }>
  export const MenuGroup: ComponentType<{ label: string; children?: ReactNode }>
  export const MenuSurface: ComponentType<{
    ref?: Ref<HTMLDivElement>
    id?: string
    className?: string
    style?: CSSProperties
    role?: string
    'aria-label'?: string
    children?: ReactNode
  }>
  export const Toast: ComponentType<{
    text: string
    icon?: ReactNode
    anchor?: HTMLElement | null
    onDone?: () => void
  }>
}
