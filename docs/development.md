# Build the VS Code extension

Use the Node.js version in [`.node-version`](../.node-version).
Install `pnpm` 12.23.0 or newer. Then run this command.

```shell
pnpm install
```

## Run in VS Code

Open the repo in VS Code. Press `F5` to build and open a test window.
Open a project in that window. Hover over a package in `package.json` to
check its score.

Run `pnpm run watch` to build as you edit. Reload the test window after a build.
Run `pnpm run build:prod` to make a release build.

## Test and pack

Run the unit tests.

```shell
pnpm test
```

Build a `.vsix` file and test it in a fresh VS Code window.

```shell
pnpm run package-for-vscode --out socket-security.vsix
pnpm run test:extension --vsix socket-security.vsix
```

The test checks that Socket starts, offers sign-in, and can open a JavaScript
file. If VS Code's `code` command is not on `PATH`, pass `--code <path>`.
