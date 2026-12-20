// Calls the GitHub API once a minute through github-as-code's own client
// (scripts/src/github.ts) and logs each result, to see what happens after
// the one-hour lifetime of a GitHub App installation token.
import {createHash} from 'node:crypto'
import {createAppAuth} from '@octokit/auth-app'
import {Octokit} from '@octokit/rest'

const [owner, repo] = (process.env.PROBE_REPO ?? '').split('/')
const minutes = Number(process.env.PROBE_MINUTES ?? '75')
const variant = process.env.PROBE_VARIANT ?? 'unknown'

if (!process.env.GITHUB_APP_INSTALLATION_ID) {
  const app = new Octokit({
    authStrategy: createAppAuth,
    auth: {appId: process.env.GITHUB_APP_ID, privateKey: process.env.GITHUB_APP_PEM_FILE}
  })
  const {data} = await app.apps.getRepoInstallation({owner, repo})
  process.env.GITHUB_APP_INSTALLATION_ID = String(data.id)
}

// Import after the environment is complete: env.ts reads it at import time.
const {GitHub} = await import('./src/github.js')
const gh = await GitHub.getGitHub()

const fingerprint = (token: string): string =>
  createHash('sha256').update(token).digest('hex').slice(0, 8)

const start = Date.now()
const tokens = new Set<string>()
let ok = 0
let failed = 0
let firstFailure: string | undefined

for (let i = 0; i <= minutes; i++) {
  const at = ((Date.now() - start) / 60000).toFixed(1)
  let line = `min=${at.padStart(5)}`
  try {
    const res = await gh.client.repos.get({owner, repo})
    ok++
    line += ` status=${res.status}`
  } catch (e) {
    failed++
    firstFailure ??= at
    const err = e as {status?: number; message?: string}
    line += ` status=${err.status ?? 'error'} ${err.message ?? ''}`
  }
  // Which token the client holds now (hash prefix only, never the token).
  const auth = (await gh.client.auth({type: 'installation'})) as {token: string; expiresAt?: string}
  tokens.add(fingerprint(auth.token))
  line += ` token=${fingerprint(auth.token)}`
  if (auth.expiresAt) line += ` expires=${auth.expiresAt}`
  console.log(line)
  if (i < minutes) await new Promise(r => setTimeout(r, 60_000))
}

console.log(
  `RESULT variant=${variant} requests=${ok + failed} ok=${ok} failed=${failed}` +
    ` first_failure_min=${firstFailure ?? 'none'} tokens_seen=${tokens.size}`
)
process.exit(failed > 0 ? 1 : 0)
