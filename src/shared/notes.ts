export const PLUGIN_ID = 'dsh-sticky-notes'
export const DECK_FORMAT = 'dsh-sticky-notes'
export const DECK_VERSION = 1
export const DECK_STORAGE_KEY = 'dsh-sticky-notes:deck:v1'
export const STATE_STORAGE_KEY = 'dsh-sticky-notes:state:v1'
export const POSITION_STORAGE_KEY = 'dsh-sticky-notes:position:v1'
export const DECK_FILENAME = 'dsh-sticky-notes.json'
export const DECK_ROUTE = '/dsh-sticky-notes/api/deck'

export type NoteCategory = 'git' | 'github' | 'other'

export const CATEGORIES: readonly NoteCategory[] = ['git', 'github', 'other']

export interface HostDeck {
  stored: boolean
  notes: Note[]
}

export interface Note {
  id: string
  category: NoteCategory
  title: string
  body: string
  code?: string
}

export type DeckParseError = 'invalid-json' | 'invalid-format' | 'invalid-note'

export type DeckParseResult =
  | { ok: true; notes: Note[] }
  | { ok: false; error: DeckParseError }

export const DECK_LOCALES = ['zh', 'en'] as const

export type DefaultDeckLocale = (typeof DECK_LOCALES)[number]

const ZH_NOTES: readonly Note[] = [
  {
    id: 'small-commits',
    category: 'git',
    title: '一件事一次提交',
    body: '让 AI 每完成一个能运行的小改动就 commit 一次, 提交说明写清楚做了什么; 别把好几天的改动堆在一个提交里。',
    code: '每完成一个小功能就 commit 一次, 提交信息写清楚改了什么。',
  },
  {
    id: 'check-diff',
    category: 'git',
    title: '提交前先看改了哪些文件',
    body: '让 AI 用 git status / git diff 汇报这次的改动, 确认没有混进无关文件或它自己顺手加的东西, 再提交。',
    code: '提交前先 git status 和 git diff 给我看, 确认只改了本次需要的文件。',
  },
  {
    id: 'no-secrets',
    category: 'git',
    title: '别把密码和 key 交给仓库',
    body: '提醒 AI 不要提交 .env、API key、token 或私钥; 需要配置时放到本地 .env 并加进 .gitignore。已经提交过就尽快作废重发。',
    code: '不要把 .env 或任何 API key 写进代码或提交, 需要配置请提示我放到本地。',
  },
  {
    id: 'gitignore',
    category: 'git',
    title: '让 AI 管好 .gitignore',
    body: '让 AI 把 node_modules/、构建产物、本地配置和系统临时文件写进 .gitignore, 仓库里只留真正的代码和文档。',
    code: '请检查 .gitignore, 让 node_modules、dist 和本地配置文件不被提交。',
  },
  {
    id: 'conflicts',
    category: 'git',
    title: '冲突让 AI 先解释再改',
    body: '遇到冲突时让 AI 先说明两边各自改了什么、它准备保留哪边, 你确认后再动手; 拿不准就让 AI 先问你或 @ 朋友。',
    code: '遇到冲突先告诉我两边改了什么、你打算怎么合并, 我同意后再改。',
  },
  {
    id: 'no-force-push',
    category: 'git',
    title: '不要 force push, 被拒绝先拉取',
    body: 'force push 会覆盖已推送的提交; push 被拒绝(rejected / non-fast-forward)说明远端有新提交, 让 AI 先 fetch/pull 合并再 push; AI 若建议强推, 让它先解释再换安全做法。',
    code: '不要用 git push --force; push 被拒绝请先 fetch/pull 合并, 或停下来问我。',
  },
  {
    id: 'safe-undo',
    category: 'git',
    title: '改坏了用 revert 撤销',
    body: '已经推送的提交不要删历史; 让 AI 用 git revert 生成一次反向提交, 再推到你的 fork 更新 PR, 这样同伴拉取时不会乱。',
    code: '请用 git revert 撤销这个提交, 不要改写已经推送的历史。',
  },
  {
    id: 'stash-switch',
    category: 'git',
    title: '换任务前先收尾',
    body: '手头改到一半要换别的事, 让 AI 先提交或 git stash 收起来, 别把两个无关任务混进同一个分支和 PR。',
    code: '这个先停一下, 请帮我 commit 或 git stash, 我再让你做别的。',
  },
  {
    id: 'explain-what-changed',
    category: 'git',
    title: '看不懂就问 AI 改了什么',
    body: '每次让 AI 汇报时, 让它用大白话说明改了哪些文件、为什么这么改; 不确定时让它用 git log / git diff 给你看。',
    code: '请用大白话解释这次改了哪些文件、为什么这么改。',
  },
  {
    id: 'paste-errors',
    category: 'git',
    title: '报错整段贴给 AI',
    body: '遇到 git / gh 报错, 把完整信息贴给 AI, 让它先用大白话解释原因, 再给修复步骤; 不要自己乱点确认。',
    code: '下面是完整报错, 请先解释原因, 再告诉我安全的修复步骤:',
  },
  {
    id: 'fork-and-clone',
    category: 'github',
    title: '先 Fork, 再 Clone 自己的 Fork',
    body: '组织里的仓库是 upstream, 大家都没有直接写权限; 先 fork 到你自己的账号, 再 clone 你的 fork(叫 origin)到本地, 并把组织仓库加为 upstream(可用 git remote -v 检查)。以后 push 只推 origin, 改动通过 PR 回到 upstream。',
    code: '请帮我 clone 我的 fork, 并用 git remote add upstream 添加组织仓库; 我 push 只推 origin。',
  },
  {
    id: 'branch-from-upstream',
    category: 'github',
    title: '新任务从 upstream/main 开分支',
    body: '每次做新功能或修 bug, 先让 AI 拉取 upstream 最新的 main, 从它切一个功能分支; 别在自己的 main 上直接写, 也别直接改 upstream。',
    code: '请先 git fetch upstream, 从 upstream/main 新建分支 feature/xxx, 再开始改。',
  },
  {
    id: 'push-to-fork',
    category: 'github',
    title: 'push 到自己的 fork',
    body: '你的提交只存在本地; 让 AI 把功能分支 push 到 origin(你的 fork)。upstream 是大家的公共仓库, 不要往里直接 push。',
    code: '请把当前分支 push 到 origin, 不要 push 到 upstream。',
  },
  {
    id: 'gh-default-upstream',
    category: 'github',
    title: '让 gh 默认指向 upstream',
    body: '在 fork 里用 gh 时, 明确指向组织仓库更省心: 让 AI 先把默认仓库设为 upstream, 之后 gh pr view / gh pr checks / gh pr create 都会操作组织仓库。',
    code: '请运行 gh repo set-default <组织/仓库>, 让 gh pr 命令默认针对 upstream。',
  },
  {
    id: 'pr-to-upstream',
    category: 'github',
    title: '向 upstream 开 PR',
    body: '推完分支让 AI 用 gh 向 upstream 的 main 开 Pull Request(不是在你自己 fork 里开); 标题和说明写清改了什么、为什么改、怎么验证, 再请朋友 Review。',
    code: '请用 gh pr create 向 upstream 的 main 开一个 PR, 写清改动内容并请朋友 review。',
  },
  {
    id: 'review-comments',
    category: 'github',
    title: '收到 Review 让 AI 逐条处理',
    body: '朋友在 PR 上留了意见, 让 AI 逐条回复或修改; 改完 push 到自己的同一个分支, PR 会自动更新, 不用重新开。',
    code: '请看 gh pr view 的评论, 逐条处理后再 push 到 origin 的同一个分支。',
  },
  {
    id: 'sync-fork-main',
    category: 'github',
    title: '定期同步 fork 的 main',
    body: 'upstream 会不断合并别人的代码; 让 AI 定期把 upstream/main 同步到你的 fork 的 main(或在 GitHub 点 Sync fork), 再从最新 main 开新分支。',
    code: '请同步我的 main: git fetch upstream, 切到 main 合并 upstream/main, 再 git push origin main。',
  },
  {
    id: 'update-pr-branch',
    category: 'github',
    title: 'PR 落后或冲突时合入 upstream/main',
    body: 'PR 页面提示有冲突或落后于 upstream 时, 让 AI 把最新的 upstream/main 合并进你的功能分支; 用 merge 而不是 rebase, 这样不用 force push。',
    code: '请把 upstream/main 合并进当前功能分支, 解决冲突后 push 到 origin。',
  },
  {
    id: 'destructive-ask',
    category: 'github',
    title: '合并、删除前先问我',
    body: '合并或关闭 PR、删除分支、修改组织设置、直接 push 到 upstream 这类操作影响大家, 让 AI 先停下来说明后果, 你点头后再用 gh 执行。',
    code: '执行合并/关闭 PR、删分支、push 到 upstream 或改仓库设置前, 先向我确认。',
  },
  {
    id: 'confirm-pushed',
    category: 'github',
    title: '结束前确认已推送',
    body: '关闭对话前让 AI 确认改动已经 commit 并 push 到 origin, 必要时开了 PR 指向 upstream; 只在本地的话朋友看不到, 换电脑也会丢。',
    code: '请确认改动已 commit 并 push 到 origin, 且 PR 指向 upstream 的 main。',
  },
]

const EN_NOTES: readonly Note[] = [
  {
    id: 'small-commits',
    category: 'git',
    title: 'One task, one commit',
    body: 'Have the AI commit after each small working change with a clear message. Do not pile several days of work into one commit.',
    code: 'Commit after each small working change and describe what changed.',
  },
  {
    id: 'check-diff',
    category: 'git',
    title: 'Review what changed before committing',
    body: 'Ask the AI to show git status and git diff before committing, so unrelated files or accidental additions stay out.',
    code: 'Before committing, show me git status and git diff so I can confirm only the intended files changed.',
  },
  {
    id: 'no-secrets',
    category: 'git',
    title: 'Keep passwords and keys out of the repo',
    body: 'Tell the AI never to commit .env files, API keys, tokens, or private keys. Put secrets in a local .env listed in .gitignore; revoke anything that was committed.',
    code: 'Never write .env or API keys into code or commits; tell me to put secrets in a local file instead.',
  },
  {
    id: 'gitignore',
    category: 'git',
    title: 'Let the AI maintain .gitignore',
    body: 'Ask the AI to keep node_modules/, build output, local config, and OS junk in .gitignore so the repository holds only real code and docs.',
    code: 'Check .gitignore so node_modules, dist, and local config files are never committed.',
  },
  {
    id: 'conflicts',
    category: 'git',
    title: 'Ask the AI to explain conflicts first',
    body: 'On a conflict, have the AI explain what each side changed and what it plans to keep before editing. Ask a friend if unsure.',
    code: 'Explain what both sides changed and how you plan to resolve it before editing.',
  },
  {
    id: 'no-force-push',
    category: 'git',
    title: 'No force push; pull when rejected',
    body: 'Force push overwrites pushed commits. A rejected or non-fast-forward push means the remote has new commits; ask the AI to fetch/pull and merge before pushing. If the AI suggests forcing, have it explain and pick a safe option.',
    code: 'Do not use git push --force. If the push is rejected, fetch/pull and merge first, or stop and ask me.',
  },
  {
    id: 'safe-undo',
    category: 'git',
    title: 'Undo with revert, not rewritten history',
    body: 'For commits already pushed, ask the AI to use git revert to create an inverse commit, then push it to your fork to update the PR instead of rewriting history.',
    code: 'Undo this commit with git revert; do not rewrite history that was already pushed.',
  },
  {
    id: 'stash-switch',
    category: 'git',
    title: 'Wrap up before switching tasks',
    body: 'If you switch tasks mid-change, ask the AI to commit or git stash first so two unrelated tasks never share a branch or PR.',
    code: 'Pause this: commit or git stash my work before we start something else.',
  },
  {
    id: 'explain-what-changed',
    category: 'git',
    title: 'Ask the AI to explain its changes',
    body: 'After each task, have the AI explain in plain language what it changed and why. When unsure, ask for git log or git diff.',
    code: 'Explain in plain language which files changed and why.',
  },
  {
    id: 'paste-errors',
    category: 'git',
    title: 'Paste errors to the AI',
    body: 'When git or gh reports an error, paste the full message and ask the AI to explain the cause first, then give safe fix steps.',
    code: 'Here is the full error. Explain the cause first, then give me safe fix steps:',
  },
  {
    id: 'fork-and-clone',
    category: 'github',
    title: 'Fork first, then clone your fork',
    body: "The organization's repository is upstream; nobody writes to it directly. Fork it to your account, clone your fork as origin, add the organization repo as upstream (check with git remote -v), push only to origin, and send changes back to upstream through Pull Requests.",
    code: 'Clone my fork, add the organization repo as upstream with git remote add, and push only to origin.',
  },
  {
    id: 'branch-from-upstream',
    category: 'github',
    title: 'Branch from upstream/main',
    body: 'For every new feature or bug fix, ask the AI to fetch the latest upstream main and create a feature branch from it. Never edit your own main or upstream directly.',
    code: 'Run git fetch upstream, create a branch feature/xxx from upstream/main, then start.',
  },
  {
    id: 'push-to-fork',
    category: 'github',
    title: 'Push to your own fork',
    body: 'Your commits live locally until pushed. Ask the AI to push the feature branch to origin (your fork). Never push directly to upstream, the shared organization repository.',
    code: 'Push the current branch to origin, never to upstream.',
  },
  {
    id: 'gh-default-upstream',
    category: 'github',
    title: 'Point gh at upstream by default',
    body: 'In a fork, make gh target the organization repo explicitly: ask the AI to set the default repository to upstream, so gh pr view, gh pr checks, and gh pr create all act on the organization repo.',
    code: 'Run gh repo set-default <org/repo> so gh pr commands target upstream by default.',
  },
  {
    id: 'pr-to-upstream',
    category: 'github',
    title: 'Open the PR against upstream',
    body: "After pushing, ask the AI to open a Pull Request with gh against upstream's main (not inside your own fork). Explain what changed, why, and how to verify it, and ask a friend to review.",
    code: "Use gh pr create to open a PR against upstream's main, explain the change, and ask a friend to review.",
  },
  {
    id: 'review-comments',
    category: 'github',
    title: 'Let the AI handle review comments',
    body: 'When a friend leaves feedback, ask the AI to reply or fix each thread. Push to the same branch in your fork and the PR updates automatically.',
    code: 'Read the comments from gh pr view, address each one, and push to the same branch on origin.',
  },
  {
    id: 'sync-fork-main',
    category: 'github',
    title: "Keep your fork's main in sync",
    body: "upstream keeps merging other people's code. Ask the AI to sync upstream/main into your fork's main regularly (or click Sync fork on GitHub), then branch from the fresh main.",
    code: 'Sync my main: git fetch upstream, switch to main, merge upstream/main, then git push origin main.',
  },
  {
    id: 'update-pr-branch',
    category: 'github',
    title: 'Merge upstream/main when the PR falls behind',
    body: 'If the PR page reports conflicts or that it is behind upstream, ask the AI to merge the latest upstream/main into your feature branch. Use merge rather than rebase so no force push is needed.',
    code: 'Merge upstream/main into the current feature branch, resolve conflicts, then push to origin.',
  },
  {
    id: 'destructive-ask',
    category: 'github',
    title: 'Ask before merging or deleting',
    body: 'Merging or closing a PR, deleting branches, changing org settings, or pushing directly to upstream affects everyone. Have the AI stop and explain the consequence before running gh.',
    code: 'Ask me before merging or closing a PR, deleting a branch, pushing to upstream, or changing repository settings.',
  },
  {
    id: 'confirm-pushed',
    category: 'github',
    title: 'Confirm everything is pushed',
    body: 'Before ending a chat, ask the AI to confirm the changes are committed and pushed to origin, with a PR against upstream when needed; local-only work is invisible to friends and can be lost.',
    code: "Confirm the changes are committed and pushed to origin, and that the PR targets upstream's main.",
  },
]

export const DEFAULT_DECKS: Record<DefaultDeckLocale, readonly Note[]> = {
  zh: ZH_NOTES,
  en: EN_NOTES,
}

export function defaultNotes(locale: string): Note[] {
  const deck = locale.toLowerCase().startsWith('zh') ? DEFAULT_DECKS.zh : DEFAULT_DECKS.en
  return deck.map(note => ({ ...note }))
}

export function createNoteId(): string {
  return `note-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`
}

export function serializeDeck(notes: readonly Note[]): string {
  return JSON.stringify({ format: DECK_FORMAT, version: DECK_VERSION, notes }, null, 2)
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function normalizeNote(value: unknown, seen: Set<string>): Note | null {
  if (!isRecord(value)) return null
  const title = typeof value.title === 'string' ? value.title.trim() : ''
  if (title === '') return null
  if (typeof value.body !== 'string') return null
  if (value.code !== undefined && typeof value.code !== 'string') return null
  const category = value.category === undefined ? 'git' : value.category
  if (category !== 'git' && category !== 'github' && category !== 'other') return null
  const body = value.body.trim()
  const code = typeof value.code === 'string' ? value.code.trim() : ''
  let id = typeof value.id === 'string' ? value.id.trim() : ''
  if (id === '' || seen.has(id)) id = createNoteId()
  seen.add(id)
  const note: Note = { id, category, title, body }
  if (code !== '') note.code = code
  return note
}

export function parseDeckValue(data: unknown): DeckParseResult {
  if (!isRecord(data) || data.format !== DECK_FORMAT || data.version !== DECK_VERSION || !Array.isArray(data.notes)) {
    return { ok: false, error: 'invalid-format' }
  }
  const notes: Note[] = []
  const seen = new Set<string>()
  for (const item of data.notes) {
    const note = normalizeNote(item, seen)
    if (note === null) return { ok: false, error: 'invalid-note' }
    notes.push(note)
  }
  return { ok: true, notes }
}

export function parseDeckFile(text: string): DeckParseResult {
  let data: unknown
  try {
    data = JSON.parse(text)
  } catch {
    return { ok: false, error: 'invalid-json' }
  }
  return parseDeckValue(data)
}

export function parseHostDeck(value: unknown): HostDeck | null {
  if (!isRecord(value) || typeof value.stored !== 'boolean' || !Array.isArray(value.notes)) return null
  if (!value.stored) return { stored: false, notes: [] }
  const notes: Note[] = []
  const seen = new Set<string>()
  for (const item of value.notes) {
    const note = normalizeNote(item, seen)
    if (note === null) return null
    notes.push(note)
  }
  return { stored: true, notes }
}
