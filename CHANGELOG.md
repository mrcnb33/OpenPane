# Changelog

All notable changes to **OpenPane** are documented in this file.

## [1.0.1] - 2026-12-27

### Added
- Live production deployment on Render: https://openpane.onrender.com/
- Live Demo badges, GitHub homepage link, and `CHANGELOG.md`.

### Fixed
- Included client `devDependencies` (`vite`) during Render production builds via `--include=dev` in `package.json` and cleaned `render.yaml` build env configuration.

## [1.0.0] - 2026-12-27

### Added
- Login-free room creation & instant shareable URLs.
- Real-time multi-file collaborative Monaco editor over Socket.IO.
- Throttled (`80ms`) volatile live partner cursors with Follow Mode.
- Auto-detect language mode (`JavaScript`, `Python`, `Java`, `C++`, `HTML`, `CSS`) with manual override.
- Live Web Preview (`iframe`), Built-in Room Chat, Open File, Download, Undo/Revert, and `.zip` room export.
- Toggleable local AI assistant (`Built-in Lite` + 9 Ollama coding models).
- Opt-in VS Code–style Extensions drawer (`CodeRabbit AI Review`, `Prettier`, `ESLint`, `Snippets Pack`).
