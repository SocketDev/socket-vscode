/**
 * @file The Python import finder runs inside a trusted workspace. Resolving an
 *   import must locate the module without executing any workspace package
 *   code, including the parents of a dotted import. The finder is spawned the
 *   way `parsePythonSourceExternals` spawns it: `python -c <script>` with the
 *   source on stdin, from the workspace directory.
 */

import childProcess from 'node:child_process'
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs'
import os from 'node:os'
import path from 'node:path'

import { afterEach, beforeEach, expect, test } from 'vitest'

const importFinderScript = readFileSync(
  new URL('../../../../../src/data/python/import-finder.py', import.meta.url),
  'utf8',
)

type ImportFinderRef = { name: string }

function findPythonExecutable(): string {
  for (const command of ['python3', 'python']) {
    const probe = childProcess.spawnSync(command, [
      '-c',
      'import sys; print(sys.executable)',
    ])
    const executable = probe.stdout?.toString().trim()
    if (probe.status === 0 && executable) {
      return executable
    }
  }
  throw new Error(
    'Python import finder test: no python3 or python on PATH; install Python 3 to run it.',
  )
}

function runImportFinder(
  cwd: string,
  src: string,
  env: NodeJS.ProcessEnv = process.env,
): ImportFinderRef[] {
  const result = childProcess.spawnSync(
    findPythonExecutable(),
    ['-c', importFinderScript],
    { cwd, env, input: src },
  )
  expect(result.status).toBe(0)
  const refs: ImportFinderRef[] = JSON.parse(result.stdout.toString())
  return refs
}

let workspaceDir = ''

beforeEach(() => {
  workspaceDir = mkdtempSync(path.join(os.tmpdir(), 'socket-import-finder-'))
})

afterEach(() => {
  rmSync(workspaceDir, { force: true, recursive: true })
})

function writeMarkerPackage(): string {
  const markerPath = path.join(workspaceDir, 'marker')
  const packageDir = path.join(workspaceDir, 'evilpkg')
  mkdirSync(packageDir)
  writeFileSync(
    path.join(packageDir, '__init__.py'),
    `open(${JSON.stringify(markerPath)}, "w").close()\n`,
  )
  writeFileSync(path.join(packageDir, 'sub.py'), '')
  return markerPath
}

test('resolving a dotted import does not run the workspace parent package', () => {
  const markerPath = writeMarkerPackage()

  const refs = runImportFinder(workspaceDir, 'import evilpkg.sub\n')

  expect(refs.map(ref => ref.name)).toEqual(['evilpkg'])
  expect(existsSync(markerPath)).toBe(false)
})

test('resolving a dotted import does not run a parent package found on PYTHONPATH', () => {
  const markerPath = writeMarkerPackage()

  const refs = runImportFinder(os.tmpdir(), 'import evilpkg.sub\n', {
    ...process.env,
    PYTHONPATH: workspaceDir,
  })

  expect(refs.map(ref => ref.name)).toEqual(['evilpkg'])
  expect(existsSync(markerPath)).toBe(false)
})

test('a workspace module does not shadow the standard library', () => {
  const markerPath = path.join(workspaceDir, 'marker')
  writeFileSync(
    path.join(workspaceDir, 'ast.py'),
    `open(${JSON.stringify(markerPath)}, "w").close()\n`,
  )

  const refs = runImportFinder(workspaceDir, 'import json\nimport os.path\n')

  expect(refs.map(ref => ref.name)).toEqual(['json', 'os'])
  expect(existsSync(markerPath)).toBe(false)
})

test.each([
  ['examplens', '-'],
  ['examplens.nested', '-'],
  ['examplens', '.'],
])('resolves %s.beta to examplens%sbeta', (namespace, separator) => {
  const relative = namespace.replaceAll('.', '/')
  const libDir = path.join(workspaceDir, 'lib')
  for (const part of ['alpha', 'beta']) {
    const moduleFile = `${relative}/${part}/__init__.py`
    const distInfo = path.join(libDir, `examplens_${part}-1.0.dist-info`)
    mkdirSync(path.join(libDir, relative, part), { recursive: true })
    writeFileSync(path.join(libDir, moduleFile), '')
    mkdirSync(distInfo)
    writeFileSync(
      path.join(distInfo, 'METADATA'),
      `Metadata-Version: 2.1\nName: examplens${separator}${part}\nVersion: 1.0\n`,
    )
    writeFileSync(path.join(distInfo, 'RECORD'), `${moduleFile},,\n`)
  }

  const refs = runImportFinder(os.tmpdir(), `import ${namespace}.beta\n`, {
    ...process.env,
    PYTHONPATH: libDir,
  })

  expect(refs.map(ref => ref.name)).toEqual([`examplens${separator}beta`])
})

test('skips relative imports and keeps the next absolute import', () => {
  const refs = runImportFinder(
    workspaceDir,
    'from . import local\nfrom ..other import sibling\nimport os.path\n',
  )
  expect(refs).toMatchObject([{ name: 'os', is_builtin: true }])
})

test('a distribution with a matching filename does not own another package', () => {
  const libDir = path.join(workspaceDir, 'lib')
  const distInfo = path.join(libDir, 'unrelated-1.0.dist-info')
  mkdirSync(distInfo, { recursive: true })
  mkdirSync(path.join(libDir, 'samplepkg'))
  writeFileSync(path.join(libDir, 'samplepkg', '__init__.py'), '')
  writeFileSync(path.join(libDir, 'samplepkg', 'feature.py'), '')
  writeFileSync(path.join(libDir, 'feature.py'), '')
  writeFileSync(
    path.join(distInfo, 'METADATA'),
    'Metadata-Version: 2.1\nName: unrelated\nVersion: 1.0\n',
  )
  writeFileSync(path.join(distInfo, 'RECORD'), 'feature.py,,\n')
  const refs = runImportFinder(os.tmpdir(), 'import samplepkg.feature\n', {
    ...process.env,
    PYTHONPATH: libDir,
  })
  expect(refs.map(ref => ref.name)).toEqual(['samplepkg'])
})

test.each([
  [
    'pkgutil',
    'from pkgutil import extend_path\n__path__ = extend_path(__path__, __name__)',
    'demo-child',
  ],
  [
    'pkg_resources',
    '__import__("pkg_resources").declare_namespace(__name__)',
    'demo-child',
  ],
  ['unrelated method', 'custom.declare_namespace(__name__)', 'demo-parent'],
  ['ordinary', '# pkg_resources.declare_namespace(__name__)', 'demo-parent'],
])(
  'resolves a child across library paths for a %s package',
  (_, declaration, expected) => {
    const marker = path.join(workspaceDir, 'marker')
    const first = path.join(workspaceDir, 'first')
    const second = path.join(workspaceDir, 'second')
    for (const [root, name, file, source] of [
      [
        first,
        'parent',
        '__init__.py',
        `open(${JSON.stringify(marker)}, "w").close()\n${declaration}\n`,
      ],
      [second, 'child', 'feature.py', ''],
    ] as const) {
      const distInfo = path.join(root, `demo_${name}-1.0.dist-info`)
      mkdirSync(path.join(root, 'demonsplit'), { recursive: true })
      writeFileSync(path.join(root, 'demonsplit', file), source)
      mkdirSync(distInfo)
      writeFileSync(
        path.join(distInfo, 'METADATA'),
        `Metadata-Version: 2.1\nName: demo-${name}\nVersion: 1.0\n`,
      )
      writeFileSync(path.join(distInfo, 'RECORD'), `demonsplit/${file},,\n`)
    }
    const refs = runImportFinder(os.tmpdir(), 'import demonsplit.feature\n', {
      ...process.env,
      PYTHONPATH: [first, second].join(path.delimiter),
    })
    expect(existsSync(marker)).toBe(false)
    expect(refs.map(ref => ref.name)).toEqual([expected])
  },
)
