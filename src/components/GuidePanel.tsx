import { useState } from 'react';
import { Check, Copy } from 'lucide-react';
import type { PluginConfig } from '../types/plugin';

interface GuidePanelProps {
  config: PluginConfig;
}

function CommandSnippet({ code }: { code: string }) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    } catch {
      // ignore
    }
  };

  return (
    <div className="flex items-center justify-between gap-4 px-4 py-3 rounded-lg bg-[#0d0f12] border border-[#262b34] font-mono text-xs text-[#dce2ec] overflow-x-auto">
      <code className="whitespace-pre">{code}</code>
      <button
        type="button"
        onClick={handleCopy}
        className="p-1.5 rounded-md border border-[#262b34] bg-[#1b1f26] text-[#939cad] hover:text-[#eef1f5] shrink-0 cursor-pointer"
        aria-label="Copy command"
      >
        {copied ? <Check className="w-3.5 h-3.5 text-[#22c55e]" /> : <Copy className="w-3.5 h-3.5" />}
      </button>
    </div>
  );
}

export function GuidePanel({ config }: GuidePanelProps) {
  const pkgName = config.pluginName.toLowerCase().replace(/[^a-z0-9_-]/g, '_') || 'pumpkin_skins';
  const perm = config.permissionPrefix.toLowerCase().replace(/[^a-z0-9_-]/g, '') || 'pumpkinskins';

  return (
    <div className="space-y-10 max-w-5xl">
      <div className="border-b border-[#262b34] pb-5">
        <h2 className="font-display text-2xl font-semibold text-[#eef1f5]">
          Setup guide and architecture
        </h2>
        <p className="text-sm text-[#939cad] mt-1 max-w-2xl">
          Everything you need to compile this Rust plugin into a WebAssembly component, install it
          on PumpkinMC, and understand how Minecraft handles custom skin and cape signatures.
        </p>
      </div>

      {/* Rust vs Java decision */}
      <section className="space-y-4">
        <h3 className="text-lg font-semibold text-[#eef1f5]">01. Why Rust is the easiest choice for PumpkinMC</h3>
        <div className="overflow-x-auto border border-[#262b34] rounded-xl">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="bg-[#14171c] border-b border-[#262b34] text-xs text-[#939cad]">
                <th className="py-3 px-4 font-medium">Factor</th>
                <th className="py-3 px-4 font-medium text-[#eef1f5]">Rust (Recommended)</th>
                <th className="py-3 px-4 font-medium">Java (via PatchBukkit)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#1f242c] bg-[#101318]">
              <tr>
                <td className="py-3 px-4 text-[#939cad]">Plugin API support</td>
                <td className="py-3 px-4 text-[#eef1f5]">First-class official <span className="font-mono text-xs">pumpkin-plugin-api</span></td>
                <td className="py-3 px-4 text-[#c7cdd9]">Requires third-party compatibility bridge</td>
              </tr>
              <tr>
                <td className="py-3 px-4 text-[#939cad]">Runtime target</td>
                <td className="py-3 px-4 text-[#eef1f5]">Sandboxed <span className="font-mono text-xs">wasm32-wasip3</span> module</td>
                <td className="py-3 px-4 text-[#c7cdd9]">Separate JVM overhead or TeaVM limits</td>
              </tr>
              <tr>
                <td className="py-3 px-4 text-[#939cad]">Profile &amp; texture structs</td>
                <td className="py-3 px-4 text-[#eef1f5]">Direct <span className="font-mono text-xs">GameProfile</span> &amp; Brigadier commands</td>
                <td className="py-3 px-4 text-[#c7cdd9]">Limited to bridged Bukkit API methods</td>
              </tr>
              <tr>
                <td className="py-3 px-4 text-[#939cad]">Memory &amp; binary size</td>
                <td className="py-3 px-4 text-[#eef1f5]">Compact single <span className="font-mono text-xs">.wasm</span> file with LTO</td>
                <td className="py-3 px-4 text-[#c7cdd9]">Heavy runtime memory footprint</td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      {/* Build & Install steps */}
      <section className="space-y-5">
        <h3 className="text-lg font-semibold text-[#eef1f5]">02. Compile and install on your server</h3>
        <div className="space-y-4">
          <div className="space-y-2">
            <div className="text-sm font-medium text-[#eef1f5]">Step 1 — Download and extract the ZIP project, then add the WASI target</div>
            <CommandSnippet code="rustup target add wasm32-wasip3" />
          </div>

          <div className="space-y-2">
            <div className="text-sm font-medium text-[#eef1f5]">Step 2 — Build the optimized WebAssembly plugin binary</div>
            <CommandSnippet code="cargo build --release" />
          </div>

          <div className="space-y-2">
            <div className="text-sm font-medium text-[#eef1f5]">Step 3 — Copy the artifact and config into PumpkinMC</div>
            <CommandSnippet
              code={`cp target/wasm32-wasip3/release/${pkgName}.wasm ./plugins/\nmkdir -p ./plugins/${pkgName}\ncp config/plugin_config.toml ./plugins/${pkgName}/config.toml`}
            />
          </div>

          <div className="space-y-2">
            <div className="text-sm font-medium text-[#eef1f5]">Step 4 — Wire outbound HTTPS inside src/mojang.rs</div>
            <p className="text-sm text-[#939cad] leading-relaxed">
              PumpkinMC&apos;s <span className="font-mono text-xs text-[#dce2ec]">wasm32-wasip3</span> sandbox isolates outbound sockets.
              Connect <span className="font-mono text-xs text-[#dce2ec]">http_get()</span> and{' '}
              <span className="font-mono text-xs text-[#dce2ec]">http_post_json()</span> in{' '}
              <span className="font-mono text-xs text-[#dce2ec]">src/mojang.rs</span> to your PumpkinMC build&apos;s{' '}
              <span className="font-mono text-xs text-[#dce2ec]">wasi:http/outgoing-handler</span> import, and expose{' '}
              <span className="font-mono text-xs text-[#dce2ec]">{config.mineskinKeyEnvVar}</span> in the server environment if you want higher MineSkin v2 rate limits.
            </p>
          </div>
        </div>
      </section>

      {/* Honest Mojang signature matrix */}
      <section className="space-y-4">
        <h3 className="text-lg font-semibold text-[#eef1f5]">03. How Mojang signatures affect skins and capes</h3>
        <div className="overflow-x-auto border border-[#262b34] rounded-xl">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="bg-[#14171c] border-b border-[#262b34] text-xs text-[#939cad]">
                <th className="py-3 px-4 font-medium">Command</th>
                <th className="py-3 px-4 font-medium">Backend source</th>
                <th className="py-3 px-4 font-medium">Mojang signature</th>
                <th className="py-3 px-4 font-medium">Unmodified vanilla client</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#1f242c] bg-[#101318]">
              <tr>
                <td className="py-3 px-4 font-mono text-xs text-[#eef1f5]">/{config.skinCommand} &lt;username&gt;</td>
                <td className="py-3 px-4 text-[#c7cdd9]">Mojang SessionServer</td>
                <td className="py-3 px-4 text-[#4ade80]">Valid signature</td>
                <td className="py-3 px-4 text-[#eef1f5]">Works directly</td>
              </tr>
              <tr>
                <td className="py-3 px-4 font-mono text-xs text-[#eef1f5]">/{config.skinCommand} &lt;image-url&gt;</td>
                <td className="py-3 px-4 text-[#c7cdd9]">MineSkin v2 API</td>
                <td className="py-3 px-4 text-[#4ade80]">Valid signature</td>
                <td className="py-3 px-4 text-[#eef1f5]">Works directly</td>
              </tr>
              <tr>
                <td className="py-3 px-4 font-mono text-xs text-[#eef1f5]">/{config.capeCommand} &lt;username&gt;</td>
                <td className="py-3 px-4 text-[#c7cdd9]">Extracted CAPE URL merged onto active skin</td>
                <td className="py-3 px-4 text-[#f59e0b]">Unsigned if merged</td>
                <td className="py-3 px-4 text-[#c7cdd9]">Needs same-owner profile or skin loader mod</td>
              </tr>
              <tr>
                <td className="py-3 px-4 font-mono text-xs text-[#eef1f5]">/{config.capeCommand} &lt;png-url&gt;</td>
                <td className="py-3 px-4 text-[#c7cdd9]">Direct URL in textures payload</td>
                <td className="py-3 px-4 text-[#f59e0b]">Unsigned</td>
                <td className="py-3 px-4 text-[#c7cdd9]">Requires CustomSkinLoader or authlib-injector</td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      {/* Permissions table */}
      <section className="space-y-4">
        <h3 className="text-lg font-semibold text-[#eef1f5]">04. Registered permission nodes</h3>
        <div className="overflow-x-auto border border-[#262b34] rounded-xl">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="bg-[#14171c] border-b border-[#262b34] text-xs text-[#939cad]">
                <th className="py-3 px-4 font-medium">Permission node</th>
                <th className="py-3 px-4 font-medium">Default</th>
                <th className="py-3 px-4 font-medium">Grants access to</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#1f242c] bg-[#101318]">
              <tr>
                <td className="py-3 px-4 font-mono text-xs text-[#eef1f5]">{perm}:skin</td>
                <td className="py-3 px-4 text-[#c7cdd9]">Allow</td>
                <td className="py-3 px-4 text-[#c7cdd9]">/{config.skinCommand} &lt;username | url | reset | info&gt;</td>
              </tr>
              <tr>
                <td className="py-3 px-4 font-mono text-xs text-[#eef1f5]">{perm}:cape</td>
                <td className="py-3 px-4 text-[#c7cdd9]">Allow</td>
                <td className="py-3 px-4 text-[#c7cdd9]">/{config.capeCommand} &lt;username | url | reset&gt;</td>
              </tr>
              <tr>
                <td className="py-3 px-4 font-mono text-xs text-[#eef1f5]">{perm}:admin</td>
                <td className="py-3 px-4 text-[#c7cdd9]">Op</td>
                <td className="py-3 px-4 text-[#c7cdd9]">Inherits skin &amp; cape nodes for staff overrides</td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      {/* Cracked / Offline-Mode Servers */}
      <section className="space-y-4">
        <h3 className="text-lg font-semibold text-[#eef1f5]">05. Running on cracked / offline-mode servers</h3>
        <p className="text-sm text-[#939cad] leading-relaxed">
          Yes — this plugin supports <span className="font-mono text-xs text-[#dce2ec]">online_mode = false</span>{' '}
          servers out of the box. When players join without Mojang authentication, they arrive with no{' '}
          <span className="font-mono text-xs text-[#dce2ec]">textures</span> property and an offline v3 UUID.
          Here is how the plugin handles them cleanly:
        </p>
        <div className="overflow-x-auto border border-[#262b34] rounded-xl">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="bg-[#14171c] border-b border-[#262b34] text-xs text-[#939cad]">
                <th className="py-3 px-4 font-medium">Offline-mode behavior</th>
                <th className="py-3 px-4 font-medium">Current setting</th>
                <th className="py-3 px-4 font-medium">How it helps</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#1f242c] bg-[#101318]">
              <tr>
                <td className="py-3 px-4 text-[#eef1f5]">Saved skin persistence</td>
                <td className="py-3 px-4 font-mono text-xs text-[#dce2ec]">storage_key_mode = &quot;{config.storageKeyMode}&quot;</td>
                <td className="py-3 px-4 text-[#c7cdd9]">Keeps custom skins tied to players even behind proxies</td>
              </tr>
              <tr>
                <td className="py-3 px-4 text-[#eef1f5]">Auto-apply Mojang skin</td>
                <td className="py-3 px-4 font-mono text-xs text-[#dce2ec]">{String(config.autoApplyMojangOnJoin)}</td>
                <td className="py-3 px-4 text-[#c7cdd9]">Premium names joining offline servers automatically get their real signed skin</td>
              </tr>
              <tr>
                <td className="py-3 px-4 text-[#eef1f5]">Negative lookup cache</td>
                <td className="py-3 px-4 font-mono text-xs text-[#dce2ec]">{config.negativeCacheTtlMinutes}m</td>
                <td className="py-3 px-4 text-[#c7cdd9]">Prevents cracked-only names from spamming Mojang API rate limits</td>
              </tr>
              <tr>
                <td className="py-3 px-4 text-[#eef1f5]">Client signature check</td>
                <td className="py-3 px-4 font-mono text-xs text-[#4ade80]">Signed via Mojang / MineSkin</td>
                <td className="py-3 px-4 text-[#c7cdd9]">Unmodified cracked &amp; vanilla launchers still render <span className="font-mono text-xs">/{config.skinCommand}</span> skins properly</td>
              </tr>
            </tbody>
          </table>
        </div>
        <p className="text-xs text-[#939cad]">
          Security reminder: When running <span className="font-mono text-[#dce2ec]">online_mode = false</span>,
          pair PumpkinMC with a login/authentication plugin so players cannot impersonate operator usernames.
        </p>
      </section>
    </div>
  );
}
