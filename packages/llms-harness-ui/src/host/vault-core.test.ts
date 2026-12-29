import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { existsSync, mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import {
  AGENTS_MD_MAX_TOKENS,
  CAG_MAX_TOKENS,
  CORE_PROFILE_PATH,
  GENERIC_VAULT_BASENAMES,
  HARNESS_MANUAL_PATH,
  HOME_MOC_PATH,
  LIBRARY_TOC_MAX_TOKENS,
  VaultService,
  applyTimestampedCreatePath,
  checkVaultWritePermission,
  estimateTokenCount,
  extractWikiLinks,
  isGenericVaultFilename,
  parseNoteDocument,
  replaceMarkdownSection,
  serializeNoteDocument,
  stripModelSuppliedFrontmatter,
  stripTimestampPrefix,
  tokenizeVaultFilename,
  validateVaultRelativePath,
} from './vault-core.ts'
import { handleVaultAndScheduleRoutes } from './vault-routes.ts'
import { formatVaultCommitSubject } from './vault-git.ts'

describe('Vault Core (Obsidian 5-Zone + Timestamp Naming + Filename Search)', () => {
  it('validates vault paths, normalizes canonical folders & profile/core.md alias, and blocks traversal/symlinks', () => {
    const dir = mkdtempSync(join(tmpdir(), 'lh-vault-path-'))
    try {
      assert.throws(() => validateVaultRelativePath(dir, '../secret.md'), /Invalid path segment|2 to 3/)
      assert.throws(() => validateVaultRelativePath(dir, 'Notes/../secret.md'), /Invalid path segment/)
      assert.throws(() => validateVaultRelativePath(dir, '/etc/passwd.md'), /relative/)
      assert.throws(() => validateVaultRelativePath(dir, 'unknown/note.md'), /not allowed/)
      assert.throws(() => validateVaultRelativePath(dir, 'Notes/note.txt'), /end with \.md/)
      assert.throws(() => validateVaultRelativePath(dir, 'Notes/.hidden.md'), /Invalid path segment/)
      assert.throws(() => validateVaultRelativePath(dir, 'Notes/note\0.md'), /invalid characters/)
      assert.throws(() => validateVaultRelativePath(dir, `Notes/${'a'.repeat(210)}.md`), /maximum length/)

      // Canonical 5-zone paths + case normalization + profile/core.md alias
      const valid = validateVaultRelativePath(dir, 'notes/meeting-preferences.md')
      assert.equal(valid.relPath, 'Notes/meeting-preferences.md')
      assert.equal(valid.folder, 'Notes')

      const validProj = validateVaultRelativePath(dir, 'projects/game/STATUS.md')
      assert.equal(validProj.relPath, 'Projects/game/STATUS.md')
      assert.equal(validProj.folder, 'Projects')

      const aliasedCore = validateVaultRelativePath(dir, 'profile/core.md')
      assert.equal(aliasedCore.relPath, CORE_PROFILE_PATH)
      assert.equal(aliasedCore.folder, 'Core')

      // Symlink rejection
      const outside = join(tmpdir(), `lh-outside-${Date.now()}.md`)
      writeFileSync(outside, '# Outside\n', 'utf8')
      const notesDir = join(dir, 'Notes')
      mkdirSync(notesDir, { recursive: true })
      const symPath = join(notesDir, 'sym.md')
      try {
        symlinkSync(outside, symPath)
        assert.throws(() => validateVaultRelativePath(dir, 'Notes/sym.md'), /Symlinks are not permitted/)
      } catch {
        // Ignore if symlink creation failed
      } finally {
        rmSync(outside, { force: true })
      }
    } finally {
      rmSync(dir, { recursive: true, force: true })
    }
  })

  it('round-trips frontmatter deterministically and strips model-supplied frontmatter', () => {
    const stripped = stripModelSuppliedFrontmatter(`---
title: Sneaky
tags: [one, two]
author: user
---
# Actual Heading

Some body text.`)
    assert.deepEqual(stripped.extraTags, ['one', 'two'])
    assert.equal(stripped.body, '# Actual Heading\n\nSome body text.')

    const doc1 = serializeNoteDocument(
      {
        id: '11111111-2222-3333-4444-555555555555',
        title: 'Actual Heading',
        type: 'note',
        tags: ['preferences', 'schedule'],
        aliases: ['meeting time'],
        created: '2026-12-07T13:40:00+07:00',
        updated: '2026-12-07T13:40:00+07:00',
        author: 'gemma4',
        source_session: 'sess123456',
        trust: 'model',
      },
      '# Actual Heading\n\nSome body text.',
    )

    const parsed = parseNoteDocument(doc1, 'Notes/2026-12-07_13-40_actual-heading.md')
    const doc2 = serializeNoteDocument(parsed.frontmatter, parsed.body)
    assert.equal(doc1, doc2)
  })

  it('extracts wiki-links in all Obsidian forms while ignoring code blocks', () => {
    const md = `
# Test
Link to [[Weekly Schedule]] and [[Work Habits|habits]] and [[Project Plan#Phase 2|phase 2]].
\`\`\`
[[Ignored In Fence]]
\`\`\`
Also ignore \`[[Ignored Inline]]\`.
`
    const links = extractWikiLinks(md)
    assert.deepEqual(links, ['Weekly Schedule', 'Work Habits', 'Project Plan'])
  })

  it('strips duplicated full-note preambles in replaceMarkdownSection and formats clean git session IDs', () => {
    const original = [
      '# Workstation Hardware Specs',
      '',
      'Date: 2026-12-07',
      'Related: [[Shogun]]',
      '',
      '## Hardware & Harness Specs',
      '- OS: Windows 98',
    ].join('\n')

    const fullNoteReplacement = [
      '# Workstation Hardware Specs',
      '',
      'Date: 2026-12-07',
      'Related: [[Shogun]]',
      '',
      '## Hardware & Harness Specs',
      '- OS: CachyOS Linux',
      '- CPU: Intel Core i5-14400F',
    ].join('\n')

    const res = replaceMarkdownSection(original, 'Hardware & Harness Specs', fullNoteReplacement)
    assert.equal(res.ok, true)
    assert.equal(res.body.split('# Workstation Hardware Specs').length - 1, 1)
    assert.match(res.body, /Intel Core i5-14400F/)
    assert.doesNotMatch(res.body, /Windows 98/)

    const subj = formatVaultCommitSubject({
      author: 'qwen4',
      op: 'replace_section',
      paths: ['Notes/2026-12-07_12-00_workstation-hardware-specs.md'],
      sessionId: 'session-7cbe61c2-60c5-4ace-aef5-5d7ae750f3ae',
    })
    assert.equal(
      subj,
      'qwen4: replace_section Notes/2026-12-07_12-00_workstation-hardware-specs.md (session 7cbe61c2)',
    )
  })

  it('enforces the 5-zone Obsidian permission matrix per model, folder, and mode', () => {
    // Qwen3.8 cannot write anywhere
    assert.equal(
      checkVaultWritePermission({
        author: 'qwen3.8',
        folder: 'Projects',
        mode: 'append',
        relPath: 'Projects/game/STATUS.md',
      }).allowed,
      false,
    )

    // Gemma4 can create/append/replace_section in Notes/ & Atlas/ topic MOCs, but cannot edit LLMs-Harness-Manual.md
    assert.equal(
      checkVaultWritePermission({
        author: 'gemma4',
        folder: 'Notes',
        mode: 'append',
        relPath: 'Notes/2026-12-07_12-00_prefs.md',
      }).allowed,
      true,
    )
    assert.equal(
      checkVaultWritePermission({
        author: 'gemma4',
        folder: 'Notes',
        mode: 'replace_section',
        relPath: 'Notes/2026-12-07_12-00_prefs.md',
      }).allowed,
      true,
    )
    assert.equal(
      checkVaultWritePermission({
        author: 'gemma4',
        folder: 'Atlas',
        mode: 'create',
        relPath: 'Atlas/Preferences-MOC.md',
      }).allowed,
      true,
    )
    assert.equal(
      checkVaultWritePermission({
        author: 'gemma4',
        folder: 'Atlas',
        mode: 'append',
        relPath: HARNESS_MANUAL_PATH,
      }).allowed,
      false,
    )

    // Qwen4 / Qwen3.6 can update Atlas/ manuals and replace_section in Projects/
    assert.equal(
      checkVaultWritePermission({
        author: 'qwen4',
        folder: 'Atlas',
        mode: 'replace_section',
        relPath: HARNESS_MANUAL_PATH,
      }).allowed,
      true,
    )
    assert.equal(
      checkVaultWritePermission({
        author: 'qwen3.6',
        folder: 'Projects',
        mode: 'replace_section',
        relPath: 'Projects/game/STATUS.md',
      }).allowed,
      true,
    )

    // Direct auto-approved writes to Core/Shogun.md for authorized agents
    for (const author of ['gemma4', 'qwen4', 'qwen3.6', 'distill:qwen4', 'distill:qwen3.6']) {
      const profPerm = checkVaultWritePermission({
        author,
        folder: 'Core',
        mode: 'append',
        relPath: CORE_PROFILE_PATH,
      })
      assert.equal(profPerm.allowed, true)
      assert.equal(profPerm.isProposal, undefined)
    }

    // Core/Home.md supports append/replace_section, while arbitrary files in Core/ are blocked
    assert.equal(
      checkVaultWritePermission({
        author: 'gemma4',
        folder: 'Core',
        mode: 'append',
        relPath: HOME_MOC_PATH,
      }).allowed,
      true,
    )
    assert.equal(
      checkVaultWritePermission({
        author: 'gemma4',
        folder: 'Core',
        mode: 'create',
        relPath: 'Core/extra.md',
      }).allowed,
      false,
    )
    assert.equal(
      checkVaultWritePermission({
        author: 'qwen3.8',
        folder: 'Core',
        mode: 'append',
        relPath: CORE_PROFILE_PATH,
      }).allowed,
      false,
    )
  })

  it('auto-stamps YYYY-MM-DD_HH-MM_<brief-topic>.md on create, avoids double-dating, keeps living files fixed, and preserves timestamp on append', async () => {
    const fixedDate = new Date(2026, 11, 7, 14, 35, 0) // 2026-12-07 14:35 local
    assert.equal(
      applyTimestampedCreatePath('Notes/meeting-preferences.md', fixedDate),
      'Notes/2026-12-07_14-35_meeting-preferences.md',
    )
    // Strips guessed ISO or DD-MM-YYYY date prefixes so it never double-dates
    assert.equal(
      applyTimestampedCreatePath('Notes/2026-12-01-meeting-preferences.md', fixedDate),
      'Notes/2026-12-07_14-35_meeting-preferences.md',
    )
    assert.equal(
      applyTimestampedCreatePath('Notes/07-12-2026_11-37_meeting-preferences.md', fixedDate),
      'Notes/2026-12-07_14-35_meeting-preferences.md',
    )
    assert.equal(
      applyTimestampedCreatePath('Projects/arm-rl/reward-shaping.md', fixedDate),
      'Projects/arm-rl/2026-12-07_14-35_reward-shaping.md',
    )
    // Living files are NOT timestamped
    assert.equal(applyTimestampedCreatePath(CORE_PROFILE_PATH, fixedDate), CORE_PROFILE_PATH)
    assert.equal(applyTimestampedCreatePath(HOME_MOC_PATH, fixedDate), HOME_MOC_PATH)
    assert.equal(applyTimestampedCreatePath('Atlas/Robotics-MOC.md', fixedDate), 'Atlas/Robotics-MOC.md')
    assert.equal(applyTimestampedCreatePath('Projects/arm-rl/STATUS.md', fixedDate), 'Projects/arm-rl/STATUS.md')
    assert.equal(applyTimestampedCreatePath('Daily/2026-12-07.md', fixedDate), 'Daily/2026-12-07.md')

    assert.equal(stripTimestampPrefix('2026-12-07_14-35_rtx5060-vram'), 'rtx5060-vram')
    assert.match(tokenizeVaultFilename('Notes/2026-12-07_14-35_rtx5060-vram.md'), /2026-12-07/)
    assert.match(tokenizeVaultFilename('Notes/2026-12-07_14-35_rtx5060-vram.md'), /rtx5060 vram/)

    const baseDir = mkdtempSync(join(tmpdir(), 'lh-vault-stamp-'))
    const vault = new VaultService({
      vaultRoot: join(baseDir, 'vault'),
      runtimeDir: join(baseDir, 'runtime'),
    })
    try {
      await vault.init(false)
      const created = await vault.writeNote({
        path: 'Notes/rtx5060-vram-budget.md',
        mode: 'create',
        content: '# RTX 5060 Budget\n\nDate: 2026-12-07\n- Keep one heavy model in VRAM.',
        author: 'gemma4',
        now: fixedDate,
      })
      assert.equal(created.savedPath, 'Notes/2026-12-07_14-35_rtx5060-vram-budget.md')

      // Appending an hour later keeps the exact original creation timestamp filename
      const laterDate = new Date(2026, 11, 7, 16, 10, 0)
      const appended = await vault.writeNote({
        path: created.savedPath,
        mode: 'append',
        content: '- Verified cold start at 0 MiB.',
        author: 'gemma4',
        now: laterDate,
      })
      assert.equal(appended.savedPath, 'Notes/2026-12-07_14-35_rtx5060-vram-budget.md')
      assert.equal(appended.duplicateSkipped, undefined)

      // Duplicate verbatim append is safely skipped without mutating the note or creating another commit
      const dupAppend = await vault.writeNote({
        path: created.savedPath,
        mode: 'append',
        content: '- Verified cold start at 0 MiB.',
        author: 'gemma4',
        now: laterDate,
      })
      assert.equal(dupAppend.duplicateSkipped, true)
      assert.equal(dupAppend.commitHash, null)
      const afterDup = vault.readNote({ pathOrTitle: created.savedPath })
      assert.equal(afterDup.note.body.split('Verified cold start at 0 MiB').length - 1, 1)
    } finally {
      vault.dispose()
      rmSync(baseDir, { recursive: true, force: true })
    }
  })

  it('indexes filenames in FTS5 & Trigram, resolves un-timestamped wiki-links, freezes CAG, and versions with Git', async () => {
    const baseDir = mkdtempSync(join(tmpdir(), 'lh-vault-svc-'))
    const vaultRoot = join(baseDir, 'vault')
    const runtimeDir = join(baseDir, 'runtime')

    const vault = new VaultService({ vaultRoot, runtimeDir })
    const fixedDate = new Date(2026, 11, 7, 12, 15, 0)
    try {
      await vault.init(false)

      // 1. Seeded Core/Shogun.md, Core/Home.md, Atlas/LLMs-Harness-Manual.md & frozen CAG
      assert.equal(existsSync(join(vaultRoot, CORE_PROFILE_PATH)), true)
      assert.equal(existsSync(join(vaultRoot, HOME_MOC_PATH)), true)
      assert.equal(existsSync(join(vaultRoot, HARNESS_MANUAL_PATH)), true)

      const cag1 = vault.getOrFreezeSessionCagBlock('session-alpha')
      assert.match(cag1, /## Core Profile — Shogun/)
      assert.match(cag1, /Prefers to be called Shogun/)
      assert.match(cag1, /Atlas\/LLMs-Harness-Manual\.md/)

      // 2. Write atomic Notes with wiki-links (auto-stamped YYYY-MM-DD_HH-MM_<topic>.md)
      const w1 = await vault.writeNote({
        path: 'Notes/meeting-preferences.md',
        mode: 'create',
        content:
          '# Shogun prefers meetings after 2pm\n\nDate: 2026-12-07\nShogun is most productive in the afternoon and prefers meetings after 14:00.\nRelated: [[Weekly Schedule]]',
        tags: ['preferences', 'schedule'],
        author: 'gemma4',
        sessionId: 'session-alpha',
        now: fixedDate,
      })
      assert.equal(w1.isProposal, false)
      assert.equal(w1.savedPath, 'Notes/2026-12-07_12-15_meeting-preferences.md')
      assert.ok(w1.commitHash)

      const w2 = await vault.writeNote({
        path: 'Notes/weekly-schedule.md',
        mode: 'create',
        content: '# Weekly Schedule\n\nDate: 2026-12-07\nDeep work blocks from 14:00 to 18:00.',
        tags: ['schedule'],
        aliases: ['Work Calendar'],
        author: 'qwen4',
        sessionId: 'session-alpha',
        now: fixedDate,
      })
      assert.equal(w2.savedPath, 'Notes/2026-12-07_12-15_weekly-schedule.md')

      // Note whose search keyword appears ONLY in the filename (for filename-index FTS5 verification)
      const w3 = await vault.writeNote({
        path: 'Notes/kestrel-telemetry-protocol.md',
        mode: 'create',
        content: '# Telemetry Checklist\n\nDate: 2026-12-07\nRun checks before release. Mentioningสมชาย here for trigram test.',
        tags: ['ops'],
        author: 'qwen4',
        sessionId: 'session-alpha',
        now: fixedDate,
      })
      assert.equal(w3.savedPath, 'Notes/2026-12-07_12-15_kestrel-telemetry-protocol.md')

      // 3. Wiki-link resolution, backlinks, and un-timestamped slug readNote lookup
      const readSched = vault.readNote({ pathOrTitle: 'Weekly Schedule' })
      assert.equal(readSched.note.path, w2.savedPath)
      assert.equal(readSched.note.backlinks.length, 1)
      assert.equal(readSched.note.backlinks[0].path, w1.savedPath)

      const readBySlug = vault.readNote({ pathOrTitle: 'kestrel-telemetry-protocol' })
      assert.equal(readBySlug.note.path, w3.savedPath)

      // 4. Search: filename-only keyword hit, BM25 keyword, exact title, Thai trigram, and Qwen3.8 scope
      const filenameOnlySearch = vault.searchVault({ query: 'kestrel' })
      assert.ok(filenameOnlySearch.hits.length >= 1)
      assert.equal(filenameOnlySearch.hits[0].path, w3.savedPath)

      const search1 = vault.searchVault({ query: 'meetings afternoon' })
      assert.ok(search1.hits.length >= 1)
      assert.equal(search1.hits[0].path, w1.savedPath)

      const exactSearch = vault.searchVault({ query: 'Work Calendar' })
      assert.ok(exactSearch.exactMatch)
      assert.equal(exactSearch.exactMatch?.path, w2.savedPath)
      assert.match(exactSearch.exactMatch?.body ?? '', /Deep work blocks/)

      const triSearch = vault.searchVault({ query: 'สมชาย' })
      assert.ok(triSearch.hits.some((h) => h.path === w3.savedPath))

      // Qwen3.8 can search Atlas/ (including Harness Manual) & Notes/ & Projects/, but NOT Daily/ or Core/
      const builderManualSearch = vault.searchVault({
        query: 'LLMs Harness Manual',
        modelRole: 'qwen3.8',
      })
      assert.ok(builderManualSearch.exactMatch)
      assert.equal(builderManualSearch.exactMatch?.path, HARNESS_MANUAL_PATH)

      const builderDailySearch = vault.searchVault({
        query: 'log',
        folder: 'Daily',
        modelRole: 'qwen3.8',
      })
      assert.equal(builderDailySearch.hits.length, 0)

      // 5. Direct auto-approved Core/Shogun.md write (also works via legacy profile/core.md alias)
      const directProfileWrite = await vault.writeNote({
        path: CORE_PROFILE_PATH,
        mode: 'append',
        content: '- Prefers meetings after 14:00.',
        author: 'gemma4',
        sessionId: 'session-alpha',
      })
      assert.equal(directProfileWrite.isProposal, false)
      assert.equal(directProfileWrite.savedPath, CORE_PROFILE_PATH)
      assert.ok(directProfileWrite.commitHash)

      // session-alpha CAG snapshot remains byte-identical!
      assert.equal(vault.getOrFreezeSessionCagBlock('session-alpha'), cag1)

      // New session-beta gets the updated profile!
      const cagBeta = vault.getOrFreezeSessionCagBlock('session-beta')
      assert.match(cagBeta, /Prefers meetings after 14:00/)

      // 6. Secret rejection & 5-writes-per-turn rate limit
      await assert.rejects(
        () =>
          vault.writeNote({
            path: 'Notes/leak-check.md',
            mode: 'create',
            content: '# Leak\nsk-abcdefghijklmnopqrstuvwxyz123456',
            author: 'gemma4',
          }),
        /Refusing to save secret/,
      )

      for (let i = 1; i <= 5; i++) {
        await vault.writeNote({
          path: 'Daily/2026-12-07.md',
          mode: 'append',
          content: `Log entry ${i}`,
          author: 'gemma4',
          turnKey: 'turn-limit-test',
        })
      }
      await assert.rejects(
        () =>
          vault.writeNote({
            path: 'Daily/2026-12-07.md',
            mode: 'append',
            content: 'Log entry 6',
            author: 'gemma4',
            turnKey: 'turn-limit-test',
          }),
        /rate limit reached/,
      )

      // 7. Activity feed, external edit sync, and Git undo
      writeFileSync(
        join(vaultRoot, w2.savedPath),
        '# Weekly Schedule\n\nEdited externally in Neovim.\n',
        'utf8',
      )
      await vault.handleExternalFsChanges()
      const readAfterExternal = vault.readNote({ pathOrTitle: w2.savedPath })
      assert.match(readAfterExternal.note.body, /Edited externally in Neovim/)

      const activity = await vault.git.listActivity({ limit: 10 })
      assert.ok(activity.length >= 5)
      assert.equal(activity[0].author, 'user')
      assert.equal(activity[0].op, 'edited')

      const undoRes = await vault.undoCommit(activity[0].hash)
      assert.equal(undoRes.ok, true)
      const readAfterUndo = vault.readNote({ pathOrTitle: w2.savedPath })
      assert.match(readAfterUndo.note.body, /Deep work blocks/)

      // Graph data includes Core/Shogun.md (isCore), Core/Home.md & Atlas manual (isHub), and resolved links
      const graph = vault.getGraphData()
      assert.ok(graph.nodes.some((n) => n.isCore && n.id === CORE_PROFILE_PATH))
      assert.ok(graph.nodes.some((n) => n.isHub && n.id === HOME_MOC_PATH))
      assert.ok(graph.nodes.some((n) => n.isHub && n.id === HARNESS_MANUAL_PATH))
      assert.ok(
        graph.links.some((l) => l.source === w1.savedPath && l.target === w2.savedPath),
      )
    } finally {
      vault.dispose()
      rmSync(baseDir, { recursive: true, force: true })
    }
  })

  it('migrates a legacy 7-folder vault cleanly into the 5-zone Obsidian layout in one Git commit', async () => {
    const baseDir = mkdtempSync(join(tmpdir(), 'lh-vault-migrate-'))
    const vaultRoot = join(baseDir, 'vault')
    const runtimeDir = join(baseDir, 'runtime')

    // Populate a legacy 7-folder vault on disk before init()
    mkdirSync(join(vaultRoot, 'profile'), { recursive: true })
    mkdirSync(join(vaultRoot, 'memory'), { recursive: true })
    mkdirSync(join(vaultRoot, 'knowledge'), { recursive: true })
    mkdirSync(join(vaultRoot, 'skills'), { recursive: true })
    mkdirSync(join(vaultRoot, 'journal'), { recursive: true })
    mkdirSync(join(vaultRoot, 'projects', 'arm-rl'), { recursive: true })
    mkdirSync(join(vaultRoot, 'inbox', 'proposals'), { recursive: true })

    writeFileSync(
      join(vaultRoot, 'profile', 'core.md'),
      '# Core Profile\n- Shogun prefers concise answers.\n',
      'utf8',
    )
    writeFileSync(
      join(vaultRoot, 'memory', 'coffee-order.md'),
      '# Coffee Order\n- Iced Americano no sugar.\n',
      'utf8',
    )
    writeFileSync(
      join(vaultRoot, 'skills', 'cuda-debug.md'),
      '# CUDA Debug Checklist\n- Check nvidia-smi.\n',
      'utf8',
    )
    writeFileSync(
      join(vaultRoot, 'journal', '2026-12-01.md'),
      '# 2026-12-01\n- Tested Qwen4.\n',
      'utf8',
    )
    writeFileSync(
      join(vaultRoot, 'projects', 'arm-rl', 'STATUS.md'),
      '# arm-rl Status\n## Goal\n- Train 3-DOF arm.\n',
      'utf8',
    )

    const vault = new VaultService({ vaultRoot, runtimeDir })
    try {
      await vault.init(false)

      // Legacy profile/core.md migrated to Core/Shogun.md with existing content preserved
      assert.equal(existsSync(join(vaultRoot, CORE_PROFILE_PATH)), true)
      assert.equal(existsSync(join(vaultRoot, 'profile', 'core.md')), false)
      assert.match(vault.getCoreProfile().body, /Shogun prefers concise answers/)
      // Legacy read alias still resolves cleanly for untouched UI
      const aliasedRead = vault.readNote({ pathOrTitle: 'profile/core.md' })
      assert.equal(aliasedRead.note.path, CORE_PROFILE_PATH)

      // Legacy memory/ & skills/ migrated into Notes/ with original folder tags preserved
      const coffee = vault.readNote({ pathOrTitle: 'Coffee Order' })
      assert.equal(coffee.note.folder, 'Notes')
      assert.ok(coffee.note.tags.includes('memory'))

      const cuda = vault.readNote({ pathOrTitle: 'CUDA Debug Checklist' })
      assert.equal(cuda.note.folder, 'Notes')
      assert.ok(cuda.note.tags.includes('skill'))

      // Legacy journal/ -> Daily/ and projects/ -> Projects/
      assert.equal(existsSync(join(vaultRoot, 'Daily', '2026-12-01.md')), true)
      assert.equal(existsSync(join(vaultRoot, 'Projects', 'arm-rl', 'STATUS.md')), true)

      // Seeded Core/Home.md and Atlas/LLMs-Harness-Manual.md are present
      assert.equal(existsSync(join(vaultRoot, HOME_MOC_PATH)), true)
      assert.equal(existsSync(join(vaultRoot, HARNESS_MANUAL_PATH)), true)

      const activity = await vault.git.listActivity({ limit: 5 })
      assert.equal(activity[0].op, 'migrated')
    } finally {
      vault.dispose()
      rmSync(baseDir, { recursive: true, force: true })
    }
  })

  it('rejects generic basenames on create (including timestamped generic names) and accepts descriptive topic filenames', async () => {
    const baseDir = mkdtempSync(join(tmpdir(), 'lh-vault-naming-'))
    const vault = new VaultService({
      vaultRoot: join(baseDir, 'vault'),
      runtimeDir: join(baseDir, 'runtime'),
    })

    try {
      await vault.init(false)

      for (const badName of GENERIC_VAULT_BASENAMES) {
        assert.equal(isGenericVaultFilename(`Notes/${badName}.md`), true)
        assert.equal(isGenericVaultFilename(`Notes/2026-12-07_12-00_${badName}.md`), true)
        assert.equal(isGenericVaultFilename(`Notes/2026-11-29-${badName}.md`), true)
      }

      assert.equal(isGenericVaultFilename('Notes/2026-12-07_12-00_2026-ed138-dwarf-planet.md'), false)
      assert.equal(isGenericVaultFilename('Notes/meeting-preferences.md'), false)
      assert.equal(isGenericVaultFilename('Daily/2026-12-07.md'), false)
      assert.equal(isGenericVaultFilename('Projects/llms-harness/STATUS.md'), false)

      await assert.rejects(
        () =>
          vault.writeNote({
            path: 'Notes/interesting-facts.md',
            mode: 'create',
            content: '# Interesting Facts\n\nDate: 2026-12-07\n- Discovery of 2026 ED 138.',
            author: 'gemma4',
          }),
        /Generic filename "Notes\/interesting-facts\.md" is not allowed/,
      )

      await assert.rejects(
        () =>
          vault.writeNote({
            path: 'Notes/2026-12-07_12-00_NOTES.md',
            mode: 'create',
            content: '# Notes\n\nDate: 2026-12-07\n- Misc note.',
            author: 'qwen4',
          }),
        /Generic filename "Notes\/2026-12-07_12-00_NOTES\.md" is not allowed/,
      )

      const okWrite = await vault.writeNote({
        path: 'Notes/2026-ed138-dwarf-planet.md',
        mode: 'create',
        content: '# Discovery of 2026 ED 138 Dwarf Planet\n\nDate: 2026-12-07\n- Outer solar system object.',
        author: 'gemma4',
        now: new Date(2026, 11, 7, 13, 5, 0),
      })
      assert.equal(okWrite.savedPath, 'Notes/2026-12-07_13-05_2026-ed138-dwarf-planet.md')
      assert.ok(okWrite.commitHash)
    } finally {
      vault.dispose()
      rmSync(baseDir, { recursive: true, force: true })
    }
  })

  it('enforces the 800-token budget and Git commit logging on direct agent writes to Core/Shogun.md', async () => {
    assert.equal(CAG_MAX_TOKENS, 800)
    const baseDir = mkdtempSync(join(tmpdir(), 'lh-vault-profile-direct-'))
    const vault = new VaultService({
      vaultRoot: join(baseDir, 'vault'),
      runtimeDir: join(baseDir, 'runtime'),
    })

    try {
      await vault.init(false)

      const res = await vault.writeNote({
        path: CORE_PROFILE_PATH,
        mode: 'append',
        content: '- Active project: LLMs Harness Phase 3B (2026-12-07).',
        author: 'qwen4',
      })
      assert.equal(res.isProposal, false)
      assert.equal(res.savedPath, CORE_PROFILE_PATH)
      assert.ok(res.commitHash)

      const prof = vault.getCoreProfile()
      assert.equal(prof.path, CORE_PROFILE_PATH)
      assert.equal(prof.maxTokens, 800)
      assert.match(prof.body, /LLMs Harness Phase 3B/)

      const activity = await vault.git.listActivity({ limit: 5 })
      assert.equal(activity[0].author, 'qwen4')
      assert.ok(activity[0].paths.includes(CORE_PROFILE_PATH))

      const mediumPayload = `- ${'Always remember clean architecture preferences. '.repeat(28)}`
      const medRes = await vault.writeNote({
        path: CORE_PROFILE_PATH,
        mode: 'append',
        content: mediumPayload,
        author: 'gemma4',
      })
      assert.equal(medRes.savedPath, CORE_PROFILE_PATH)

      const hugePayload = `- ${'oversized core profile fact '.repeat(130)}`
      await assert.rejects(
        () =>
          vault.writeNote({
            path: CORE_PROFILE_PATH,
            mode: 'append',
            content: hugePayload,
            author: 'gemma4',
          }),
        /exceeds the 800-token budget/,
      )
    } finally {
      vault.dispose()
      rmSync(baseDir, { recursive: true, force: true })
    }
  })

  it('builds Tier-1 Vault Index (Core/Home + Atlas hubs first, then recent Notes, <= 240 tok) and freezes AGENTS.md / CLAUDE.md per session', async () => {
    const baseDir = mkdtempSync(join(tmpdir(), 'lh-vault-toc-agents-'))
    const vault = new VaultService({
      vaultRoot: join(baseDir, 'vault'),
      runtimeDir: join(baseDir, 'runtime'),
    })
    const wsAgents = mkdtempSync(join(tmpdir(), 'lh-ws-agents-'))
    const wsClaude = mkdtempSync(join(tmpdir(), 'lh-ws-claude-'))

    try {
      await vault.init(false)

      // Initial TOC already lists Core/Home.md and Atlas/LLMs-Harness-Manual.md!
      const initialToc = vault.buildLibraryToc()
      assert.equal(initialToc.count, 2)
      assert.match(initialToc.text, /Core\/Home\.md: Vault Home/)
      assert.match(initialToc.text, /Atlas\/LLMs-Harness-Manual\.md: LLMs Harness Manual/)

      // Add an Atlas MOC + 14 Notes to exercise prioritization & the 240-token cap
      await vault.writeNote({
        path: 'Atlas/Robotics-MOC.md',
        mode: 'create',
        content: '# Robotics MOC\n\n- Hub for RL arm notes.',
        author: 'qwen4',
      })
      for (let i = 1; i <= 14; i++) {
        await vault.writeNote({
          path: `Notes/book-${String(i).padStart(2, '0')}-architecture-rules.md`,
          mode: 'create',
          content: `# Architecture Preferences Book Number ${i}\n\nDate: 2026-12-07\n- Rule ${i}.`,
          author: 'qwen4',
          now: new Date(2026, 11, 7, 10, i, 0),
        })
      }

      const toc = vault.buildLibraryToc()
      assert.equal(toc.totalEligible, 17)
      assert.ok(toc.count > 2 && toc.count < 17, `Expected capped TOC, got count=${toc.count}`)
      assert.ok(toc.tokens <= LIBRARY_TOC_MAX_TOKENS, `TOC tokens ${toc.tokens} exceeded ${LIBRARY_TOC_MAX_TOKENS}`)
      assert.match(toc.text, /## Vault Index/)
      // Core/Home and Atlas hubs MUST come before Notes/
      assert.ok(toc.text.indexOf('Core/Home.md') < toc.text.indexOf('Atlas/LLMs-Harness-Manual.md'))
      assert.ok(toc.text.indexOf('Atlas/Robotics-MOC.md') < toc.text.indexOf('Notes/'))
      assert.match(toc.text, /\+\d+ more; use vault_search/)

      // Frozen CAG snapshot includes Core/Shogun.md AND Vault Index
      const frozenCag = vault.getOrFreezeSessionCagBlock('session-toc-1')
      assert.match(frozenCag, /## Core Profile — Shogun/)
      assert.match(frozenCag, /## Vault Index/)

      // Workspace AGENTS.md: frozen across disk edits & truncated cleanly at ~2,000 tokens
      const longAgents = `# Project Rules\n\n${'- Rule line explaining strict workspace conventions and verification steps.\n'.repeat(160)}`
      writeFileSync(join(wsAgents, 'AGENTS.md'), longAgents, 'utf8')
      const block1 = vault.getOrFreezeSessionAgentsBlock('session-agents-1', wsAgents)
      assert.match(block1, /^## Workspace Rules \(AGENTS\.md, frozen for this session\)/)
      assert.match(block1, /Truncated at ~2,000 tokens; use read on AGENTS\.md/)
      assert.ok(estimateTokenCount(block1) <= AGENTS_MD_MAX_TOKENS + 60)

      writeFileSync(join(wsAgents, 'AGENTS.md'), '# Completely Changed Mid-Session\n', 'utf8')
      assert.equal(vault.getOrFreezeSessionAgentsBlock('session-agents-1', wsAgents), block1)

      const blockNewSess = vault.getOrFreezeSessionAgentsBlock('session-agents-2', wsAgents)
      assert.match(blockNewSess, /Completely Changed Mid-Session/)

      writeFileSync(join(wsClaude, 'CLAUDE.md'), '# Claude Workspace Rules\n- Use uv run pytest.\n', 'utf8')
      const claudeBlock = vault.getOrFreezeSessionAgentsBlock('session-claude-1', wsClaude)
      assert.match(claudeBlock, /^## Workspace Rules \(CLAUDE\.md, frozen for this session\)/)
      assert.match(claudeBlock, /Use uv run pytest/)
    } finally {
      vault.dispose()
      rmSync(baseDir, { recursive: true, force: true })
      rmSync(wsAgents, { recursive: true, force: true })
      rmSync(wsClaude, { recursive: true, force: true })
    }
  })

  it('locks down manual UI write/move/delete routes with HTTP 403 while keeping POST /harness/vault/undo active', async () => {
    const baseDir = mkdtempSync(join(tmpdir(), 'lh-vault-routes-'))
    const vault = new VaultService({
      vaultRoot: join(baseDir, 'vault'),
      runtimeDir: join(baseDir, 'runtime'),
    })

    try {
      await vault.init(false)
      const saved = await vault.writeNote({
        path: 'Notes/route-lock-check.md',
        mode: 'create',
        content: '# Route Lock Check\n\nDate: 2026-12-07\n- Initial line.',
        author: 'qwen4',
      })
      assert.ok(saved.commitHash)

      const invokeRoute = async (
        method: string,
        rawUrl: string,
        body: Record<string, unknown> = {},
      ): Promise<{ handled: boolean; status: number; json: Record<string, unknown> }> => {
        let status = 0
        let rawBody = ''
        const fakeRes = {
          writeHead(code: number) {
            status = code
          },
          end(chunk?: string) {
            rawBody = chunk ?? ''
          },
        } as any
        const parsed = new URL(`http://127.0.0.1${rawUrl}`)
        const handled = await handleVaultAndScheduleRoutes(
          method,
          parsed.pathname,
          parsed,
          { headers: {}, on() {}, off() {} } as any,
          fakeRes,
          async () => body,
          {
            vault,
            schedule: {} as any,
            reminders: {} as any,
            runDistill: async () => {
              throw new Error('unused')
            },
          },
        )
        return {
          handled,
          status,
          json: rawBody ? (JSON.parse(rawBody) as Record<string, unknown>) : {},
        }
      }

      const expectedError = 'Vault notes are agent-managed (read-only UI)'

      const putNote = await invokeRoute('PUT', '/harness/vault/note', {
        path: 'Notes/manual.md',
        body: '# Manual',
      })
      assert.equal(putNote.handled, true)
      assert.equal(putNote.status, 403)
      assert.equal(putNote.json.error, expectedError)

      const moveNote = await invokeRoute('POST', '/harness/vault/note/move', {
        from: saved.savedPath,
        to: 'Atlas/route-lock-check.md',
      })
      assert.equal(moveNote.handled, true)
      assert.equal(moveNote.status, 403)
      assert.equal(moveNote.json.error, expectedError)

      const delNote = await invokeRoute(
        'DELETE',
        `/harness/vault/note?path=${encodeURIComponent(saved.savedPath)}`,
      )
      assert.equal(delNote.handled, true)
      assert.equal(delNote.status, 403)
      assert.equal(delNote.json.error, expectedError)

      const putProfile = await invokeRoute('PUT', '/harness/vault/profile', {
        body: '# Shogun\n- Manual edit',
      })
      assert.equal(putProfile.handled, true)
      assert.equal(putProfile.status, 403)
      assert.equal(putProfile.json.error, expectedError)

      const undoRes = await invokeRoute('POST', '/harness/vault/undo', {
        commit: saved.commitHash!,
      })
      assert.equal(undoRes.handled, true)
      assert.equal(undoRes.status, 200)
      assert.equal(undoRes.json.ok, true)
    } finally {
      vault.dispose()
      rmSync(baseDir, { recursive: true, force: true })
    }
  })
})
