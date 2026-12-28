<!-- Use PNG for the header icon because vsce rejects SVG images from
raw.githubusercontent.com when packaging for the VS Code Marketplace. -->
# ![Socket icon][socket-icon] Socket Security for VS Code

[![Follow @SocketSecurity](https://img.shields.io/twitter/follow/SocketSecurity?style=social)](https://twitter.com/SocketSecurity)
[![Follow @socket.dev on Bluesky](https://img.shields.io/badge/Follow-@socket.dev-1DA1F2?style=social&logo=bluesky)](https://bsky.app/profile/socket.dev)

See package scores and alerts in VS Code.

## Install

Install [Socket Security][marketplace] from the Marketplace or use this command.

```shell
code --install-extension SocketSecurity.vscode-socket-security
```

## Use Socket

Open `package.json`. Hover over a package name to see its score and alerts.
You can check public packages without an account.

Read the [setup guide](docs/extension.md) for help with sign-in and alerts.
The extension adds the [Socket MCP server][mcp] if your VS Code supports it.

## Build and test

See the [dev guide](docs/development.md) to run, test, or pack the extension.

## License

[MIT](LICENSE)

[marketplace]: https://marketplace.visualstudio.com/items?itemName=SocketSecurity.vscode-socket-security
[mcp]: https://mcp.socket.dev/
[socket-icon]: https://raw.githubusercontent.com/SocketDev/socket-vscode/68e75749a8a18cce0bba85e3936b3c34bc691497/assets/repo/socket-icon-brand-32.png
