/**
 * Universal `ask_user_question` tool registration for DSH agents whose preset
 * does not mount `@deepseek-ai/dsh-tool-ask-user` (notably `preset-minimal` /
 * Lite mode and `No Workspace` sessions).
 *
 * Uses the exact same schema and `ctx.userQuestions.ask(...)` runtime seam as
 * `@deepseek-ai/dsh-tool-ask-user` so DSH's native QuestionComposer UI,
 * Discord question alerts, and transcript replay all work identically.
 */

export interface DshUserQuestionsServiceLike {
  ask: (req: {
    questions: Array<{
      id: string
      question: string
      header?: string
      options?: Array<{ label: string; description?: string }>
      multiSelect?: boolean
    }>
    agent?: unknown
    signal?: AbortSignal
  }) => Promise<{
    answers: Array<{
      id: string
      selected: string[]
      custom?: string
    }>
  }>
}

interface ScopedToolsRegistryLike {
  definitions?: () => Array<{ name: string }>
  register?: (tool: Record<string, unknown>) => () => void
}

const ASK_USER_DESCRIPTION =
  'Ask the user a concise question when you need confirmation, a choice, or missing information before proceeding. ' +
  'If the user skips a question, an empty selection with no custom text is returned — proceed with your best default or briefly note the assumption.'

export function ensureAskUserToolOnAgent(
  tools: ScopedToolsRegistryLike | undefined,
  userQuestions: DshUserQuestionsServiceLike | undefined,
): { added: boolean; dispose: () => void } {
  if (!tools?.register || !userQuestions?.ask) {
    return { added: false, dispose: () => {} }
  }

  const existing = new Set((tools.definitions?.() ?? []).map((d) => d.name))
  if (existing.has('ask_user_question')) {
    return { added: false, dispose: () => {} }
  }

  const dispose = tools.register({
    name: 'ask_user_question',
    description: ASK_USER_DESCRIPTION,
    parameters: {
      questions: {
        type: 'array',
        required: true,
        description: 'Questions to ask the user before continuing.',
        items: {
          type: 'object',
          additionalProperties: true,
          properties: {
            id: {
              type: 'string',
              required: true,
              description: 'Stable id for this question; echoed in the answer.',
            },
            question: {
              type: 'string',
              required: true,
              description: 'The specific question to ask the user.',
            },
            header: {
              type: 'string',
              description: 'Optional short heading for the question, such as "Confirm" or "Choose Mode".',
            },
            options: {
              type: 'array',
              description:
                'Optional choices to show the user. If you recommend one, put it first and append "(Recommended)" to that label.',
              items: {
                type: 'object',
                additionalProperties: true,
                properties: {
                  label: { type: 'string', required: true, description: 'Short user-facing option label.' },
                  description: { type: 'string', description: 'One sentence explaining the tradeoff or impact.' },
                },
              },
            },
            multi_select: {
              type: 'boolean',
              description: 'Whether the user may select more than one option. Defaults to false.',
            },
          },
        },
      },
    },
    output: {
      schema: {
        type: 'object',
        additionalProperties: false,
        properties: {
          answers: {
            type: 'array',
            required: true,
            items: {
              type: 'object',
              additionalProperties: false,
              properties: {
                id: { type: 'string', required: true },
                selected: { type: 'array', required: true, items: { type: 'string' } },
                custom: { type: 'string' },
              },
            },
          },
        },
      },
      render: (_args: unknown, value: unknown) => [{ type: 'text', text: JSON.stringify(value) }],
    },
    async execute(
      args: {
        questions?: Array<{
          id: string
          question: string
          header?: string
          options?: Array<{ label: string; description?: string }>
          multi_select?: boolean
        }>
      },
      exec: { agent?: unknown; signal?: AbortSignal },
    ) {
      const questions = Array.isArray(args?.questions) ? args.questions : []
      const result = await userQuestions.ask({
        questions: questions.map((q) => ({
          id: q.id,
          question: q.question,
          ...(q.header !== undefined ? { header: q.header } : {}),
          ...(q.options !== undefined ? { options: q.options } : {}),
          ...(q.multi_select !== undefined ? { multiSelect: q.multi_select } : {}),
        })),
        ...(exec?.agent !== undefined ? { agent: exec.agent } : {}),
        signal: exec?.signal,
      })
      return {
        answers: result.answers.map((answer) => ({
          id: answer.id,
          selected: [...answer.selected],
          ...(answer.custom !== undefined ? { custom: answer.custom } : {}),
        })),
      }
    },
  })

  return {
    added: true,
    dispose: typeof dispose === 'function' ? dispose : () => {},
  }
}
