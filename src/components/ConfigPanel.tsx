import { useState } from 'react';
import { RotateCcw } from 'lucide-react';
import {
  DEFAULT_PLUGIN_CONFIG,
  type ArmModel,
  type PluginConfig,
  type SignatureMode,
  type StorageKeyMode,
} from '../types/plugin';

interface ConfigPanelProps {
  config: PluginConfig;
  onChange: (next: PluginConfig) => void;
  onOpenCode: () => void;
}

export function ConfigPanel({ config, onChange, onOpenCode }: ConfigPanelProps) {
  const [newDomain, setNewDomain] = useState('');

  const update = <K extends keyof PluginConfig>(key: K, value: PluginConfig[K]) => {
    onChange({ ...config, [key]: value });
  };

  const addDomain = () => {
    const cleaned = newDomain.trim().toLowerCase().replace(/^https?:\/\//, '').split('/')[0];
    if (!cleaned || config.allowedDomains.includes(cleaned)) {
      setNewDomain('');
      return;
    }
    update('allowedDomains', [...config.allowedDomains, cleaned]);
    setNewDomain('');
  };

  const removeDomain = (domain: string) => {
    update(
      'allowedDomains',
      config.allowedDomains.filter((d) => d !== domain)
    );
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-[#262b34] pb-5">
        <div>
          <h2 className="font-display text-2xl font-semibold text-[#eef1f5]">
            Plugin configuration
          </h2>
          <p className="text-sm text-[#939cad] mt-1">
            Changes update every generated Rust source file, config.toml, and ZIP export live.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => onChange(DEFAULT_PLUGIN_CONFIG)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg border border-[#262b34] bg-[#14171c] text-[#c7cdd9] hover:text-[#eef1f5] hover:bg-[#1b1f26] transition-colors cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Reset defaults</span>
          </button>
          <button
            type="button"
            onClick={onOpenCode}
            className="px-4 py-2 text-xs font-medium rounded-lg bg-[#e66c2c] hover:bg-[#f07c3e] text-[#0d0f12] transition-colors cursor-pointer"
          >
            Inspect generated code
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        {/* Identity & Commands */}
        <section className="space-y-5">
          <h3 className="text-base font-semibold text-[#eef1f5]">01. Identity and commands</h3>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <label className="block space-y-1.5">
              <span className="text-xs text-[#939cad]">Crate / plugin name</span>
              <input
                type="text"
                value={config.pluginName}
                onChange={(e) => update('pluginName', e.target.value)}
                className="w-full px-3 py-2 text-sm font-mono bg-[#14171c] border border-[#262b34] rounded-lg text-[#eef1f5] focus:outline-none focus:border-[#e66c2c]"
              />
            </label>

            <label className="block space-y-1.5">
              <span className="text-xs text-[#939cad]">Version</span>
              <input
                type="text"
                value={config.version}
                onChange={(e) => update('version', e.target.value)}
                className="w-full px-3 py-2 text-sm font-mono bg-[#14171c] border border-[#262b34] rounded-lg text-[#eef1f5] focus:outline-none focus:border-[#e66c2c]"
              />
            </label>

            <label className="block space-y-1.5">
              <span className="text-xs text-[#939cad]">Author</span>
              <input
                type="text"
                value={config.author}
                onChange={(e) => update('author', e.target.value)}
                className="w-full px-3 py-2 text-sm bg-[#14171c] border border-[#262b34] rounded-lg text-[#eef1f5] focus:outline-none focus:border-[#e66c2c]"
              />
            </label>

            <label className="block space-y-1.5">
              <span className="text-xs text-[#939cad]">Permission prefix</span>
              <input
                type="text"
                value={config.permissionPrefix}
                onChange={(e) => update('permissionPrefix', e.target.value)}
                className="w-full px-3 py-2 text-sm font-mono bg-[#14171c] border border-[#262b34] rounded-lg text-[#eef1f5] focus:outline-none focus:border-[#e66c2c]"
              />
            </label>

            <label className="block space-y-1.5">
              <span className="text-xs text-[#939cad]">Primary skin command</span>
              <input
                type="text"
                value={config.skinCommand}
                onChange={(e) => update('skinCommand', e.target.value)}
                className="w-full px-3 py-2 text-sm font-mono bg-[#14171c] border border-[#262b34] rounded-lg text-[#eef1f5] focus:outline-none focus:border-[#e66c2c]"
              />
            </label>

            <label className="block space-y-1.5">
              <span className="text-xs text-[#939cad]">Skin aliases (comma-separated)</span>
              <input
                type="text"
                value={config.skinAliases}
                onChange={(e) => update('skinAliases', e.target.value)}
                className="w-full px-3 py-2 text-sm font-mono bg-[#14171c] border border-[#262b34] rounded-lg text-[#eef1f5] focus:outline-none focus:border-[#e66c2c]"
              />
            </label>

            <label className="block space-y-1.5">
              <span className="text-xs text-[#939cad]">Primary cape command</span>
              <input
                type="text"
                value={config.capeCommand}
                onChange={(e) => update('capeCommand', e.target.value)}
                className="w-full px-3 py-2 text-sm font-mono bg-[#14171c] border border-[#262b34] rounded-lg text-[#eef1f5] focus:outline-none focus:border-[#e66c2c]"
              />
            </label>

            <label className="block space-y-1.5">
              <span className="text-xs text-[#939cad]">Cape aliases (comma-separated)</span>
              <input
                type="text"
                value={config.capeAliases}
                onChange={(e) => update('capeAliases', e.target.value)}
                className="w-full px-3 py-2 text-sm font-mono bg-[#14171c] border border-[#262b34] rounded-lg text-[#eef1f5] focus:outline-none focus:border-[#e66c2c]"
              />
            </label>
          </div>
        </section>

        {/* Runtime Behavior & Caching */}
        <section className="space-y-5">
          <h3 className="text-base font-semibold text-[#eef1f5]">02. Storage and caching</h3>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <label className="block space-y-1.5">
              <span className="text-xs text-[#939cad]">Command cooldown (seconds)</span>
              <input
                type="number"
                min={0}
                max={300}
                value={config.cooldownSeconds}
                onChange={(e) => update('cooldownSeconds', Math.max(0, Number(e.target.value) || 0))}
                className="w-full px-3 py-2 text-sm font-mono tabular-nums bg-[#14171c] border border-[#262b34] rounded-lg text-[#eef1f5] focus:outline-none focus:border-[#e66c2c]"
              />
            </label>

            <label className="block space-y-1.5">
              <span className="text-xs text-[#939cad]">Mojang cache TTL (minutes)</span>
              <input
                type="number"
                min={1}
                max={1440}
                value={config.cacheTtlMinutes}
                onChange={(e) => update('cacheTtlMinutes', Math.max(1, Number(e.target.value) || 30))}
                className="w-full px-3 py-2 text-sm font-mono tabular-nums bg-[#14171c] border border-[#262b34] rounded-lg text-[#eef1f5] focus:outline-none focus:border-[#e66c2c]"
              />
            </label>

            <label className="block space-y-1.5 sm:col-span-2">
              <span className="text-xs text-[#939cad]">MineSkin API key env variable name</span>
              <input
                type="text"
                value={config.mineskinKeyEnvVar}
                onChange={(e) => update('mineskinKeyEnvVar', e.target.value)}
                className="w-full px-3 py-2 text-sm font-mono bg-[#14171c] border border-[#262b34] rounded-lg text-[#eef1f5] focus:outline-none focus:border-[#e66c2c]"
              />
            </label>
          </div>

          <div className="space-y-3 pt-1">
            {(
              [
                {
                  key: 'persistAcrossRestarts',
                  title: 'Persist skins across server restarts',
                  desc: 'Saves player UUID mappings to plugins/<name>/players.json and restores on PlayerJoinEvent.',
                },
                {
                  key: 'enableMineskinApi',
                  title: 'Enable MineSkin v2 URL signing',
                  desc: 'Submits custom PNG skin URLs to MineSkin to receive genuinely signed Mojang textures.',
                },
                {
                  key: 'autoRefreshPlayer',
                  title: 'Instant self-refresh after change',
                  desc: 'Triggers profile refresh packets so players see their updated skin without rejoining.',
                },
                {
                  key: 'enforceSsrfGuard',
                  title: 'Block private and localhost URLs',
                  desc: 'Prevents players from submitting internal network URLs to /skin or /cape.',
                },
              ] as const
            ).map((item) => (
              <label
                key={item.key}
                className="flex items-start justify-between gap-4 py-2.5 border-b border-[#1f242c] cursor-pointer"
              >
                <div>
                  <div className="text-sm font-medium text-[#eef1f5]">{item.title}</div>
                  <div className="text-xs text-[#939cad] mt-0.5">{item.desc}</div>
                </div>
                <input
                  type="checkbox"
                  checked={config[item.key]}
                  onChange={(e) => update(item.key, e.target.checked)}
                  className="mt-1 h-4 w-4 accent-[#e66c2c] cursor-pointer"
                />
              </label>
            ))}
          </div>
        </section>

        {/* Signature Mode & Default Model */}
        <section className="space-y-4">
          <h3 className="text-base font-semibold text-[#eef1f5]">03. Cape signature strategy</h3>
          <div className="space-y-2.5">
            {(
              [
                {
                  value: 'signed_only',
                  title: 'Signed only (vanilla strict)',
                  desc: 'Rejects unsigned merged capes so unmodified vanilla clients never ignore payloads.',
                },
                {
                  value: 'allow_unsigned',
                  title: 'Allow unsigned merges',
                  desc: 'Drops Mojang signature when adding a custom cape (offline/proxy/modded setups).',
                },
                {
                  value: 'custom_loader',
                  title: 'CustomSkinLoader friendly',
                  desc: 'Preserves direct PNG URLs for players using CustomSkinLoader or authlib-injector.',
                },
              ] as Array<{ value: SignatureMode; title: string; desc: string }>
            ).map((mode) => (
              <button
                key={mode.value}
                type="button"
                onClick={() => update('signatureMode', mode.value)}
                className={`w-full text-left p-3.5 rounded-lg border transition-colors cursor-pointer ${
                  config.signatureMode === mode.value
                    ? 'border-[#e66c2c] bg-[#e66c2c]/10'
                    : 'border-[#262b34] bg-[#14171c] hover:border-[#394150]'
                }`}
              >
                <div className="text-sm font-medium text-[#eef1f5]">{mode.title}</div>
                <div className="text-xs text-[#939cad] mt-0.5">{mode.desc}</div>
              </button>
            ))}
          </div>

          <div className="pt-2">
            <span className="block text-xs text-[#939cad] mb-2">Default arm model for URL skins</span>
            <div className="flex items-center gap-2">
              {(['classic', 'slim'] as ArmModel[]).map((model) => (
                <button
                  key={model}
                  type="button"
                  onClick={() => update('defaultModel', model)}
                  className={`px-4 py-2 text-xs font-medium rounded-lg border transition-colors cursor-pointer ${
                    config.defaultModel === model
                      ? 'border-[#e66c2c] bg-[#e66c2c]/15 text-[#eef1f5]'
                      : 'border-[#262b34] bg-[#14171c] text-[#939cad] hover:text-[#eef1f5]'
                  }`}
                >
                  {model === 'classic' ? 'Classic (4px arms)' : 'Slim (3px arms)'}
                </button>
              ))}
            </div>
          </div>
        </section>

        {/* Allowed URL Domains */}
        <section className="space-y-4">
          <div className="flex items-center justify-between gap-4">
            <h3 className="text-base font-semibold text-[#eef1f5]">04. Allowed texture domains</h3>
            <label className="inline-flex items-center gap-2 text-xs text-[#939cad] cursor-pointer">
              <input
                type="checkbox"
                checked={config.allowAnyHttpsUrl}
                onChange={(e) => update('allowAnyHttpsUrl', e.target.checked)}
                className="accent-[#e66c2c]"
              />
              <span>Allow any HTTPS URL</span>
            </label>
          </div>

          <div className="flex items-center gap-2">
            <input
              type="text"
              value={newDomain}
              onChange={(e) => setNewDomain(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  addDomain();
                }
              }}
              placeholder="cdn.example.com"
              className="flex-1 px-3 py-2 text-sm font-mono bg-[#14171c] border border-[#262b34] rounded-lg text-[#eef1f5] placeholder-[#667085] focus:outline-none focus:border-[#e66c2c]"
            />
            <button
              type="button"
              onClick={addDomain}
              className="px-4 py-2 text-xs font-medium rounded-lg border border-[#262b34] bg-[#1b1f26] text-[#eef1f5] hover:bg-[#232933] transition-colors cursor-pointer"
            >
              Add domain
            </button>
          </div>

          <div className="border-t border-[#222730]">
            {config.allowedDomains.map((domain) => (
              <div
                key={domain}
                className="flex items-center justify-between py-2.5 border-b border-[#1f242c] text-sm"
              >
                <span className="font-mono text-[#dce2ec]">{domain}</span>
                <button
                  type="button"
                  onClick={() => removeDomain(domain)}
                  className="text-xs text-[#939cad] hover:text-[#f87171] cursor-pointer"
                >
                  Remove
                </button>
              </div>
            ))}
          </div>
        </section>

        {/* Cracked / Offline-Mode Servers */}
        <section className="space-y-4 lg:col-span-2 border-t border-[#222730] pt-6">
          <h3 className="text-base font-semibold text-[#eef1f5]">
            05. Cracked and offline-mode servers
          </h3>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="space-y-3">
              {(
                [
                  {
                    key: 'offlineModeSupport',
                    title: 'Enable offline-mode support',
                    desc: 'Sets online_mode = false in the PumpkinMC config snippet and enables username-based restore.',
                  },
                  {
                    key: 'autoApplyMojangOnJoin',
                    title: 'Auto-apply matching Mojang skin on join',
                    desc: 'If an offline player has no saved skin yet, automatically fetch their signed Mojang skin when the username exists.',
                  },
                ] as const
              ).map((item) => (
                <label
                  key={item.key}
                  className="flex items-start justify-between gap-4 py-2.5 border-b border-[#1f242c] cursor-pointer"
                >
                  <div>
                    <div className="text-sm font-medium text-[#eef1f5]">{item.title}</div>
                    <div className="text-xs text-[#939cad] mt-0.5">{item.desc}</div>
                  </div>
                  <input
                    type="checkbox"
                    checked={config[item.key]}
                    onChange={(e) => update(item.key, e.target.checked)}
                    className="mt-1 h-4 w-4 accent-[#e66c2c] cursor-pointer"
                  />
                </label>
              ))}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-start">
              <label className="block space-y-1.5">
                <span className="text-xs text-[#939cad]">Negative lookup cache (minutes)</span>
                <input
                  type="number"
                  min={1}
                  max={1440}
                  value={config.negativeCacheTtlMinutes}
                  onChange={(e) =>
                    update('negativeCacheTtlMinutes', Math.max(1, Number(e.target.value) || 10))
                  }
                  className="w-full px-3 py-2 text-sm font-mono tabular-nums bg-[#14171c] border border-[#262b34] rounded-lg text-[#eef1f5] focus:outline-none focus:border-[#e66c2c]"
                />
                <span className="block text-[11px] text-[#667085]">
                  Caches cracked-only names not found on Mojang.
                </span>
              </label>

              <div className="space-y-1.5">
                <span className="block text-xs text-[#939cad]">Storage key mode</span>
                <div className="flex items-center gap-2">
                  {(['username', 'uuid'] as StorageKeyMode[]).map((mode) => (
                    <button
                      key={mode}
                      type="button"
                      onClick={() => update('storageKeyMode', mode)}
                      className={`flex-1 px-3 py-2 text-xs font-medium rounded-lg border transition-colors cursor-pointer ${
                        config.storageKeyMode === mode
                          ? 'border-[#e66c2c] bg-[#e66c2c]/15 text-[#eef1f5]'
                          : 'border-[#262b34] bg-[#14171c] text-[#939cad] hover:text-[#eef1f5]'
                      }`}
                    >
                      {mode === 'username' ? 'Username' : 'UUID'}
                    </button>
                  ))}
                </div>
                <span className="block text-[11px] text-[#667085]">
                  Username keeps skins intact across offline UUID changes.
                </span>
              </div>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
