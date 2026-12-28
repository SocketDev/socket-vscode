# Use Socket in VS Code

## Set up

1. Open **Extensions** in VS Code.
2. Find and install [Socket Security][marketplace].
3. Open a project with a `package.json` file or code that imports a package.
4. Hover over a package name to see its score and alerts.

For public packages, you can skip sign-in and use the default settings.
You do not need a paid plan.

## Sign in

Open the Command Palette. Run **Socket Security: Login**. Paste your Socket API
token when asked.

To pick a Socket org, put its slug in `socket-security.orgSlug`. Your token
must have access to that org. You can check packages with this setting blank.

## Read the icons

- **Yellow** means a warning. Hover over the package name to read it.
- **Red** means an error. Hover over the package name to read it.
- **Gray** means Socket could not get a score. Hover to see what went wrong.
- **No icon.** You can still hover to see a score and any other alerts.

Socket shows red or yellow for alerts. An old package or low score alone
will not add an icon.

## Find a missing score

1. Try a public package. Socket may have no score for local or built-in code.
2. Open **View → Output**. Pick **Socket Security** to look for an error.
3. If your token fails, run **Socket Security: Login** with a valid token.

[marketplace]: https://marketplace.visualstudio.com/items?itemName=SocketSecurity.vscode-socket-security
