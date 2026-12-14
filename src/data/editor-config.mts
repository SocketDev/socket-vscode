import { workspace, type Disposable, type ExtensionContext } from 'vscode'

/**
 * @example
 *   ```js
 *   const api = activate(ctx)
 *   const [minIssueLevel, pythonInterpreter] = api.getConfigValues([
 *   `${EXTENSION_PREFIX}.minIssueLevel`,
 *   `${EXTENSION_PREFIX}.pythonInterpreter`,
 *   ])
 *   ```
 *
 * @param context
 *
 * @returns
 */
export function activate(context: ExtensionContext) {
  type Callback = (data: unknown[]) => void
  type Listener = {
    sections: string[]
    fn: Callback
  }
  const watchers: Map<string, Set<Listener>> = new Map()
  function setupOnConfigChange(): void {
    if (onDidChangeConfigurationDisposable) {
      const i = context.subscriptions.lastIndexOf(
        onDidChangeConfigurationDisposable,
      )
      if (i >= 0) {
        context.subscriptions.splice(i, 1)
      }
    }
    onDidChangeConfigurationDisposable = workspace.onDidChangeConfiguration(
      e => {
        const fired = new Set()
        // oxlint-disable-next-line socket/prefer-cached-for-loop -- iterating a Map's keys iterator.
        for (const section of watchers.keys()) {
          if (e.affectsConfiguration(section)) {
            const listeners = watchers.get(section)
            if (listeners) {
              // oxlint-disable-next-line socket/prefer-cached-for-loop -- iterating a Set.
              for (const listener of listeners) {
                if (fired.has(listener)) {
                  continue
                }
                fired.add(listener)
                fireListener(listener)
              }
            }
          }
        }
      },
    )
    context.subscriptions.push(onDidChangeConfigurationDisposable)
  }
  let onDidChangeConfigurationDisposable: Disposable | undefined = undefined
  function getValuesForListener(listener: Listener) {
    return getConfigValues(listener.sections)
  }
  function fireListener(listener: Listener) {
    const values = getValuesForListener(listener)
    try {
      listener.fn(values)
    } catch {}
  }
  // oxlint-disable-next-line typescript/no-unnecessary-type-parameters -- call sites instantiate RESULTS to type their tuple of config values; unknown[] would push casts to every caller.
  function getConfigValues<RESULTS extends unknown[]>(
    sections: string[],
  ): RESULTS {
    const root = workspace.getConfiguration()
    return sections.map(section => {
      return root.get(section)
    }) as RESULTS
  }
  return {
    __proto__: null,
    getOrgSlug() {
      return workspace
        .getConfiguration()
        .get<unknown>('socket-security.orgSlug')
    },
    getConfigValues,
    onDependentConfig(sections: string[], fn: Callback) {
      const listener: Listener = {
        sections,
        fn,
      }
      for (let i = 0, { length } = sections; i < length; i += 1) {
        const section = sections[i]!
        const list = watchers.get(section) ?? new Set()
        list.add(listener)
        watchers.set(section, list)
      }
      if (!onDidChangeConfigurationDisposable) {
        setupOnConfigChange()
      }
      return {
        __proto__: null,
        currentValues: getValuesForListener(listener),
        dispose() {
          for (let i = 0, { length } = sections; i < length; i += 1) {
            const section = sections[i]!
            const list = watchers.get(section)
            if (!list) {
              continue
            }
            list.delete(listener)
            if (list.size === 0) {
              watchers.delete(section)
            }
            if (watchers.size === 0) {
              onDidChangeConfigurationDisposable?.dispose()
              onDidChangeConfigurationDisposable = undefined
            }
          }
        },
      }
    },
  }
}
