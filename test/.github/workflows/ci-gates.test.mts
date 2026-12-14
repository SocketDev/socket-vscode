import { execFileSync } from 'node:child_process'
import { mkdir, mkdtemp, readFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { pathToFileURL } from 'node:url'

import { expect, it } from 'vitest'
import { parse } from 'yaml'

interface Workflow {
  jobs: Record<
    string,
    { steps: Array<{ name?: string; run?: string; uses?: string }> }
  >
}

const source = new URL(
  '../../../.github/workflows/ci-gates.yml',
  import.meta.url,
)

function git(cwd: string, ...args: string[]): string {
  return execFileSync('git', args, {
    cwd,
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'pipe'],
  }).trim()
}

it('checks out the full CI event revision and tags without persisting credentials', async () => {
  const { jobs } = parse(await readFile(source, 'utf8')) as Workflow
  const check = jobs['check'].steps.find(step => step.name === 'Checkout')
  const test = jobs['test'].steps.find(step => step.name === 'Checkout')
  expect(check?.run).toBeTruthy()
  expect(check?.run).not.toBe(test?.run)

  const root = await mkdtemp(path.join(tmpdir(), 'vscode-ci-checkout-test-'))
  try {
    const remote = path.join(root, 'fixture.git')
    const repository = path.join(root, 'repository')
    const checkout = path.join(root, 'checkout')
    await mkdir(repository)
    await mkdir(checkout)
    git(root, 'init', '--bare', '-q', '--initial-branch=main', remote)
    git(repository, 'init', '-q', '-b', 'main')
    git(repository, 'config', 'user.name', 'CI fixture')
    git(repository, 'config', 'user.email', 'fixture@example.invalid')
    git(repository, 'config', 'commit.gpgsign', 'false')
    git(repository, 'commit', '--allow-empty', '-qm', 'tagged parent')
    git(repository, 'tag', 'v1.0.0')
    git(repository, 'switch', '-c', 'event')
    git(repository, 'commit', '--allow-empty', '-qm', 'event revision')
    const sha = git(repository, 'rev-parse', 'HEAD')
    git(repository, 'switch', 'main')
    git(repository, 'commit', '--allow-empty', '-qm', 'newer main revision')
    git(repository, 'remote', 'add', 'origin', remote)
    git(repository, 'push', '-q', 'origin', 'main', '--tags')
    // GitHub advertises the event revision through a pull request ref.
    git(repository, 'push', '-q', 'origin', `${sha}:refs/pull/1/merge`)

    const bash =
      process.platform === 'win32'
        ? path.join(
            process.env['ProgramFiles'] ?? 'C:\\Program Files',
            'Git',
            'bin',
            'bash.exe',
          )
        : 'bash'
    execFileSync(bash, ['-c', check!.run!], {
      cwd: checkout,
      env: {
        ...process.env,
        CHECKOUT_TOKEN: 'fixture-token',
        GITHUB_SERVER_URL: pathToFileURL(root).href,
        GITHUB_REPOSITORY: 'fixture',
        GITHUB_SHA: sha,
      },
      stdio: 'pipe',
    })

    expect(git(checkout, 'rev-parse', 'HEAD')).toBe(sha)
    expect(git(checkout, 'rev-list', '--count', 'HEAD')).toBe('2')
    expect(git(checkout, 'tag', '-l')).toBe('v1.0.0')
    expect(
      await readFile(path.join(checkout, '.git', 'config'), 'utf8'),
    ).not.toMatch(/extraheader|fixture-token/iu)
  } finally {
    await rm(root, { recursive: true, force: true })
  }
})
