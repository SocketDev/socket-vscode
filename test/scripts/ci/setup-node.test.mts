import { execFileSync } from 'node:child_process'
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import process from 'node:process'
import { afterEach, describe, expect, it } from 'vitest'

const script = path.resolve('scripts/ci/setup-node.mjs')
const version = process.version.slice(1)
const temporaryDirectories: string[] = []

async function fixture() {
  const root = await mkdtemp(path.join(os.tmpdir(), 'socket-setup-node-test-'))
  temporaryDirectories.push(root)
  const cwd = path.join(root, 'workspace')
  const runnerTemp = path.join(root, 'runner-temp')
  const githubPath = path.join(root, 'github-path')
  await mkdir(cwd)
  await writeFile(path.join(cwd, '.node-version'), `${version}\n`)
  return { cwd, githubPath, root, runnerTemp }
}

afterEach(async () => {
  await Promise.all(
    temporaryDirectories
      .splice(0)
      .map(directory => rm(directory, { force: true, recursive: true })),
  )
})

describe('scripts/ci/setup-node.mjs', () => {
  it('uses the exact running Node installation without downloading', async () => {
    const { cwd, githubPath, runnerTemp } = await fixture()
    const output = execFileSync(process.execPath, [script], {
      cwd,
      encoding: 'utf8',
      env: {
        ...process.env,
        GITHUB_PATH: githubPath,
        RUNNER_TEMP: runnerTemp,
      },
    })

    expect(output).toContain(`ready with Node.js ${version}`)
    expect(await readFile(githubPath, 'utf8')).toBe(
      `${path.dirname(process.execPath)}${os.EOL}`,
    )
  })

  it('rejects a non exact version pin before attempting network access', async () => {
    const { cwd, githubPath, runnerTemp } = await fixture()
    await writeFile(path.join(cwd, '.node-version'), 'v26\n')
    let error: { stderr?: Buffer; status?: number }
    try {
      execFileSync(process.execPath, [script], {
        cwd,
        encoding: 'utf8',
        env: {
          ...process.env,
          GITHUB_PATH: githubPath,
          RUNNER_TEMP: runnerTemp,
        },
      })
      throw new Error('expected setup-node to reject the pin')
    } catch (caught) {
      error = caught as { stderr?: Buffer; status?: number }
    }

    expect(error.status).toBe(1)
    expect(error.stderr?.toString()).toContain(
      '.node-version must contain an exact X.Y.Z version',
    )
  })
})
