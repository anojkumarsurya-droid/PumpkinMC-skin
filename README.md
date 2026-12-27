# PumpkinSkins Studio

An interactive plugin generator, 3D skin and cape simulator, and configuration workbench for building a SkinsRestorer-style **Rust** plugin (`wasm32-wasip3`) for **PumpkinMC** servers.

## What It Generates

Export a ready-to-compile Rust WebAssembly plugin repository (`Download .ZIP`) featuring:

- **`/skin <url | username | reset | info>`** — fetches signed Mojang profiles by username or signs custom PNG URLs via MineSkin v2
- **`/cape <url | username | reset>`** — extracts Mojang capes or applies custom 64×32 cape URLs
- **Cracked / offline-mode support (`online_mode = false`)** — username-keyed storage, automatic Mojang skin lookup on join, and negative lookup caching to protect against rate limits
- **Persistent storage & security** — JSON persistence across restarts, cooldowns, domain allowlist, and SSRF protection blocking private/local IPs
- **GitHub-ready repository files** — includes `Cargo.toml`, `.cargo/config.toml`, `config/` snippets, `.gitignore`, MIT `LICENSE`, and `README.md`

## Interactive Features

- **Source Code Explorer** — browse, filter, and copy every generated Rust, TOML, Markdown, and repository file
- **3D Preview & Command Simulator** — inspect skins and capes on an interactive Three.js Minecraft character rig (Classic 4px / Slim 3px, Idle / Walk, local PNG uploads), run simulated `/skin` and `/cape` commands, test offline joins, and inspect the live Base64 `GameProfile` payload
- **Config Editor** — customize plugin metadata, command aliases, cooldowns, offline-mode behavior, signature strategy, and allowed domains with live code updates
- **Setup Guide** — Rust vs. Java rationale, build/install commands, permission nodes, offline-mode guide, and Mojang signature notes

## Running Locally

```bash
npm install
npm run dev
```

Build for production:

```bash
npm run build
```

Type-check:

```bash
npm run lint
```

## Building the Generated PumpkinMC Plugin

After exporting the `.zip` from the app and extracting it:

```bash
rustup target add wasm32-wasip3
cargo build --release
```

Copy `target/wasm32-wasip3/release/<plugin_name>.wasm` into your PumpkinMC `plugins/` directory, copy `config/plugin_config.toml` into `plugins/<plugin_name>/config.toml`, and merge `config/pumpkin_config_snippet.toml` into your server's `config.toml`. Wire the outbound HTTPS hooks in `src/mojang.rs` to your PumpkinMC build's `wasi:http/outgoing-handler` import.

## License

Released under the [MIT License](LICENSE).
