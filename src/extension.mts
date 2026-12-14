import {
  lm,
  McpHttpServerDefinition,
  Uri,
  type ExtensionContext,
  type McpServerDefinitionProvider,
} from 'vscode'

import { activate as activateAuth } from './auth.mts'
import { activate as activateEditorConfig } from './data/editor-config.mts'
import { activate as activateFiles } from './ui/file.mts'
import {
  activatePackageDataInvalidation,
  initializeCacheStorage,
} from './ui/purl-alerts-and-scores/manager.mts'

export async function activate(context: ExtensionContext) {
  initializeCacheStorage(context.globalStorageUri.fsPath)
  activateEditorConfig(context)
  activatePackageDataInvalidation(context)
  await activateAuth(context, context.subscriptions)
  activateFiles(context)
  if (lm?.registerMcpServerDefinitionProvider) {
    const definition: McpHttpServerDefinition = new McpHttpServerDefinition(
      '[Extension] Socket Security',
      Uri.parse('https://mcp.socket.dev/'),
      {
        'user-agent': `Socket Security VSCode Extension/${process.env['INLINED_EXTENSION_VERSION']}`,
      },
    )
    const provider: McpServerDefinitionProvider<McpHttpServerDefinition> = {
      provideMcpServerDefinitions(_token) {
        return [definition]
      },
      resolveMcpServerDefinition(def, _token) {
        return def
      },
    }
    lm.registerMcpServerDefinitionProvider(
      'socket-security.mcp-server',
      provider,
    )
  }
}
