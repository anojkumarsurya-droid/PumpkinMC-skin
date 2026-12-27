import { useEffect, useMemo, useRef, useState } from 'react';
import { Copy, Check, RotateCcw, Terminal, Upload } from 'lucide-react';
import type { ArmModel, PluginConfig } from '../types/plugin';
import {
  buildBase64TexturesPayload,
  buildProceduralCapeCanvas,
  buildProceduralSkinCanvas,
  CAPE_PRESETS,
  SKIN_PRESETS,
  type CapePreset,
  type SkinPreset,
} from '../utils/skinTextures';
import { MinecraftViewer3D } from './MinecraftViewer3D';

interface SimulatorPanelProps {
  config: PluginConfig;
}

interface ConsoleEntry {
  id: number;
  command?: string;
  response: string;
  tone: 'ok' | 'warn' | 'error' | 'info';
  detail?: string;
}

export function SimulatorPanel({ config }: SimulatorPanelProps) {
  const [activeSkin, setActiveSkin] = useState<SkinPreset>(SKIN_PRESETS[0]);
  const [activeCape, setActiveCape] = useState<CapePreset>(CAPE_PRESETS[0]);
  const [customSkinDataUrl, setCustomSkinDataUrl] = useState<string | null>(null);
  const [customSkinLabel, setCustomSkinLabel] = useState<string | null>(null);
  const [customCapeDataUrl, setCustomCapeDataUrl] = useState<string | null>(null);
  const [customCapeLabel, setCustomCapeLabel] = useState<string | null>(null);
  const [armModel, setArmModel] = useState<ArmModel>(config.defaultModel);
  const [pose, setPose] = useState<'idle' | 'walk'>('idle');
  const [commandInput, setCommandInput] = useState('');
  const [payloadView, setPayloadView] = useState<'json' | 'base64'>('json');
  const [copiedPayload, setCopiedPayload] = useState(false);

  const skinInputRef = useRef<HTMLInputElement | null>(null);
  const capeInputRef = useRef<HTMLInputElement | null>(null);
  const consoleEndRef = useRef<HTMLDivElement | null>(null);

  const [entries, setEntries] = useState<ConsoleEntry[]>([
    {
      id: 1,
      response: `Loaded ${config.pluginName} v${config.version}. Try /${config.skinCommand} NetherGuard or /${config.capeCommand} migrator.`,
      tone: 'info',
    },
  ]);

  useEffect(() => {
    setArmModel(config.defaultModel);
  }, [config.defaultModel]);

  const skinCanvas = useMemo(() => buildProceduralSkinCanvas(activeSkin), [activeSkin]);
  const capeCanvas = useMemo(
    () => (activeCape.id === 'none' ? null : buildProceduralCapeCanvas(activeCape)),
    [activeCape]
  );

  const skinSource = customSkinDataUrl ?? skinCanvas;
  const capeSource = customCapeDataUrl ?? capeCanvas;

  const isMergedCape = activeCape.id !== 'none' || Boolean(customCapeDataUrl);
  const isSigned =
    !customSkinDataUrl &&
    !customCapeDataUrl &&
    activeSkin.signed &&
    (activeCape.id === 'none' || activeCape.username === activeSkin.username);

  const effectiveSkinUrl = customSkinLabel
    ? `https://textures.upload.local/${customSkinLabel}`
    : activeSkin.textureUrl;
  const effectiveCapeUrl = customCapeLabel
    ? `https://textures.upload.local/${customCapeLabel}`
    : activeCape.id === 'none'
      ? null
      : activeCape.textureUrl;

  const encoded = useMemo(
    () =>
      buildBase64TexturesPayload({
        uuid: '8667ba71-b85a-4004-af54-457a9734eed7',
        username: customSkinLabel ? 'CustomPlayer' : activeSkin.username,
        skinUrl: effectiveSkinUrl,
        model: armModel,
        capeUrl: effectiveCapeUrl,
        signed: isSigned,
      }),
    [activeSkin.username, armModel, customSkinLabel, effectiveCapeUrl, effectiveSkinUrl, isSigned]
  );

  const appendLog = (entry: Omit<ConsoleEntry, 'id'>) => {
    setEntries((prev) => [...prev.slice(-14), { ...entry, id: Date.now() + Math.random() }]);
    window.setTimeout(() => {
      consoleEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }, 40);
  };

  const handleRunCommand = (raw: string) => {
    const trimmed = raw.trim();
    if (!trimmed) return;
    const normalized = trimmed.startsWith('/') ? trimmed.slice(1) : trimmed;
    const parts = normalized.split(/\s+/);
    const cmd = (parts[0] || '').toLowerCase();
    const arg = parts[1] || '';
    const modelArg = parts[2]?.toLowerCase();

    const skinCmds = [config.skinCommand.toLowerCase(), ...config.skinAliases.split(',').map((s) => s.trim().toLowerCase()).filter(Boolean)];
    const capeCmds = [config.capeCommand.toLowerCase(), ...config.capeAliases.split(',').map((s) => s.trim().toLowerCase()).filter(Boolean)];

    if (skinCmds.includes(cmd)) {
      if (!arg) {
        appendLog({
          command: `/${normalized}`,
          response: `Usage: /${config.skinCommand} <username | url | reset | info>`,
          tone: 'error',
        });
        return;
      }

      if (arg.toLowerCase() === 'reset') {
        setCustomSkinDataUrl(null);
        setCustomSkinLabel(null);
        setActiveSkin(SKIN_PRESETS[0]);
        setArmModel(SKIN_PRESETS[0].model);
        appendLog({
          command: `/${normalized}`,
          response: 'Skin override cleared. Restored default profile texture.',
          tone: 'ok',
        });
        return;
      }

      if (arg.toLowerCase() === 'info') {
        appendLog({
          command: `/${normalized}`,
          response: `Active skin: ${customSkinLabel ?? activeSkin.username} (model: ${armModel}, ${isSigned ? 'Mojang signed' : 'unsigned'})`,
          tone: 'info',
        });
        return;
      }

      if (arg.startsWith('http://') || arg.startsWith('https://')) {
        if (/localhost|127\.0\.0\.1|10\.|192\.168\./i.test(arg) && config.enforceSsrfGuard) {
          appendLog({
            command: `/${normalized}`,
            response: 'Blocked URL: Private IP addresses and localhost are rejected by SSRF guard.',
            tone: 'error',
          });
          return;
        }
        const nextPreset = SKIN_PRESETS[(SKIN_PRESETS.indexOf(activeSkin) + 1) % SKIN_PRESETS.length];
        setCustomSkinDataUrl(null);
        setCustomSkinLabel(arg.replace(/^https?:\/\//, '').slice(0, 32));
        setActiveSkin(nextPreset);
        if (modelArg === 'slim' || modelArg === 'classic') {
          setArmModel(modelArg);
        }
        appendLog({
          command: `/${normalized}`,
          response: config.enableMineskinApi
            ? `Submitted URL to MineSkin v2 (${modelArg || armModel}). Received signed texture property.`
            : 'MineSkin API is disabled in config.toml — cannot sign URL skin for vanilla clients.',
          tone: config.enableMineskinApi ? 'ok' : 'warn',
          detail: config.enableMineskinApi ? `Previewing model layout with ${nextPreset.label} texture.` : undefined,
        });
        return;
      }

      const found = SKIN_PRESETS.find(
        (s) => s.username.toLowerCase() === arg.toLowerCase() || s.id.toLowerCase() === arg.toLowerCase()
      );
      if (found) {
        setCustomSkinDataUrl(null);
        setCustomSkinLabel(null);
        setActiveSkin(found);
        setArmModel(found.model);
        appendLog({
          command: `/${normalized}`,
          response: `Skin updated to ${found.username} (${found.model}).`,
          tone: 'ok',
          detail: 'Fetched signed property via Mojang SessionServer and triggered profile refresh.',
        });
      } else {
        appendLog({
          command: `/${normalized}`,
          response: `No preset named "${arg}". Try: ${SKIN_PRESETS.map((s) => s.username).join(', ')}, an HTTPS URL, or upload a PNG.`,
          tone: 'warn',
        });
      }
      return;
    }

    if (capeCmds.includes(cmd)) {
      if (!arg) {
        appendLog({
          command: `/${normalized}`,
          response: `Usage: /${config.capeCommand} <username | url | reset>`,
          tone: 'error',
        });
        return;
      }

      if (arg.toLowerCase() === 'reset') {
        setCustomCapeDataUrl(null);
        setCustomCapeLabel(null);
        setActiveCape(CAPE_PRESETS.find((c) => c.id === 'none')!);
        appendLog({
          command: `/${normalized}`,
          response: 'Cape removed from player profile.',
          tone: 'ok',
        });
        return;
      }

      if (config.signatureMode === 'signed_only' && arg.toLowerCase() !== activeSkin.username.toLowerCase()) {
        appendLog({
          command: `/${normalized}`,
          response: 'Rejected: signature_mode is set to "signed_only". Switch to "allow_unsigned" or "custom_loader" to merge capes.',
          tone: 'error',
        });
        return;
      }

      if (arg.startsWith('http://') || arg.startsWith('https://')) {
        if (/localhost|127\.0\.0\.1|10\.|192\.168\./i.test(arg) && config.enforceSsrfGuard) {
          appendLog({
            command: `/${normalized}`,
            response: 'Blocked URL: Private IP addresses and localhost are rejected by SSRF guard.',
            tone: 'error',
          });
          return;
        }
        const nextCape = CAPE_PRESETS.find((c) => c.id === 'ember')!;
        setCustomCapeDataUrl(null);
        setCustomCapeLabel(arg.replace(/^https?:\/\//, '').slice(0, 32));
        setActiveCape(nextCape);
        appendLog({
          command: `/${normalized}`,
          response: `Applied cape URL (${arg}).`,
          tone: 'warn',
          detail: 'Merged CAPE payload drops the Mojang signature; requires allow_unsigned or CustomSkinLoader.',
        });
        return;
      }

      const foundCape = CAPE_PRESETS.find(
        (c) =>
          c.id !== 'none' &&
          (c.id.toLowerCase() === arg.toLowerCase() || c.username.toLowerCase() === arg.toLowerCase())
      );
      if (foundCape) {
        setCustomCapeDataUrl(null);
        setCustomCapeLabel(null);
        setActiveCape(foundCape);
        const matchesOwner = foundCape.username.toLowerCase() === activeSkin.username.toLowerCase();
        appendLog({
          command: `/${normalized}`,
          response: `Cape updated to ${foundCape.label}.`,
          tone: matchesOwner ? 'ok' : 'warn',
          detail: matchesOwner
            ? 'Same profile owner — Mojang signature remains intact.'
            : 'Merged onto a different skin — Mojang signature dropped.',
        });
      } else {
        appendLog({
          command: `/${normalized}`,
          response: `No cape preset "${arg}". Try: ember, migrator, diamond, emerald, end, or reset.`,
          tone: 'warn',
        });
      }
      return;
    }

    appendLog({
      command: `/${normalized}`,
      response: `Unknown command. Try /${config.skinCommand} or /${config.capeCommand}.`,
      tone: 'error',
    });
  };

  const handleUpload = (file: File | undefined, kind: 'skin' | 'cape') => {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const result = String(reader.result);
      if (kind === 'skin') {
        setCustomSkinDataUrl(result);
        setCustomSkinLabel(file.name);
        appendLog({
          command: `/${config.skinCommand} upload:${file.name}`,
          response: `Loaded local PNG skin "${file.name}" onto 3D model.`,
          tone: 'ok',
        });
      } else {
        setCustomCapeDataUrl(result);
        setCustomCapeLabel(file.name);
        appendLog({
          command: `/${config.capeCommand} upload:${file.name}`,
          response: `Loaded local PNG cape "${file.name}" onto 3D model.`,
          tone: 'warn',
          detail: 'Local cape preview active — custom capes are unsigned on vanilla clients.',
        });
      }
    };
    reader.readAsDataURL(file);
  };

  const copyPayload = async () => {
    const content = payloadView === 'json' ? encoded.json : encoded.base64;
    try {
      await navigator.clipboard.writeText(content);
      setCopiedPayload(true);
      window.setTimeout(() => setCopiedPayload(false), 1600);
    } catch {
      // ignore
    }
  };

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        {/* Left: 3D Minecraft Rig Viewport */}
        <div className="lg:col-span-7 flex flex-col min-h-[500px]">
          <MinecraftViewer3D
            skinSource={skinSource}
            capeSource={capeSource}
            armModel={armModel}
            pose={pose}
          />
        </div>

        {/* Right: Quick Presets, Uploads & Model Controls */}
        <div className="lg:col-span-5 flex flex-col gap-5 bg-[#14171c] border border-[#262b34] rounded-xl p-5">
          <div>
            <div className="flex items-center justify-between gap-2 mb-3">
              <h3 className="text-base font-semibold text-[#eef1f5]">Skin &amp; model</h3>
              <div className="flex items-center gap-1 p-0.5 bg-[#0d0f12] border border-[#262b34] rounded-lg">
                <button
                  type="button"
                  onClick={() => setArmModel('classic')}
                  className={`px-2.5 py-1 text-xs font-medium rounded-md whitespace-nowrap cursor-pointer transition-colors ${
                    armModel === 'classic' ? 'bg-[#1b1f26] text-[#eef1f5]' : 'text-[#939cad] hover:text-[#eef1f5]'
                  }`}
                >
                  Classic 4px
                </button>
                <button
                  type="button"
                  onClick={() => setArmModel('slim')}
                  className={`px-2.5 py-1 text-xs font-medium rounded-md whitespace-nowrap cursor-pointer transition-colors ${
                    armModel === 'slim' ? 'bg-[#1b1f26] text-[#eef1f5]' : 'text-[#939cad] hover:text-[#eef1f5]'
                  }`}
                >
                  Slim 3px
                </button>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-2 gap-2">
              {SKIN_PRESETS.map((preset) => {
                const selected = !customSkinDataUrl && activeSkin.id === preset.id;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => {
                      setCustomSkinDataUrl(null);
                      setCustomSkinLabel(null);
                      setActiveSkin(preset);
                      setArmModel(preset.model);
                      appendLog({
                        command: `/${config.skinCommand} ${preset.username}`,
                        response: `Skin updated to ${preset.username} (${preset.model}).`,
                        tone: 'ok',
                      });
                    }}
                    className={`flex items-center justify-between gap-2 px-3 py-2 text-left rounded-lg border text-xs transition-colors cursor-pointer ${
                      selected
                        ? 'border-[#e66c2c] bg-[#e66c2c]/12 text-[#eef1f5]'
                        : 'border-[#262b34] bg-[#1b1f26] text-[#c7cdd9] hover:border-[#394150]'
                    }`}
                  >
                    <span className="truncate font-medium">{preset.label}</span>
                    <span
                      className="w-3 h-3 rounded-sm shrink-0 border border-white/15"
                      style={{ backgroundColor: preset.palette.shirtAccent }}
                    />
                  </button>
                );
              })}

              <button
                type="button"
                onClick={() => skinInputRef.current?.click()}
                className="flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg border border-dashed border-[#3b4352] text-xs font-medium text-[#939cad] hover:text-[#eef1f5] hover:border-[#e66c2c] transition-colors cursor-pointer"
              >
                <Upload className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">Upload PNG</span>
              </button>
              <input
                ref={skinInputRef}
                type="file"
                accept="image/png"
                className="hidden"
                onChange={(e) => handleUpload(e.target.files?.[0], 'skin')}
              />
            </div>
          </div>

          <div className="border-t border-[#222730] pt-4">
            <div className="flex items-center justify-between gap-2 mb-3">
              <h3 className="text-base font-semibold text-[#eef1f5]">Cape</h3>
              <button
                type="button"
                onClick={() => {
                  setCustomCapeDataUrl(null);
                  setCustomCapeLabel(null);
                  setActiveCape(CAPE_PRESETS.find((c) => c.id === 'none')!);
                  appendLog({
                    command: `/${config.capeCommand} reset`,
                    response: 'Cape removed.',
                    tone: 'ok',
                  });
                }}
                className="inline-flex items-center gap-1 text-xs text-[#939cad] hover:text-[#eef1f5] cursor-pointer"
              >
                <RotateCcw className="w-3 h-3" />
                <span>Clear</span>
              </button>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-2 gap-2">
              {CAPE_PRESETS.filter((c) => c.id !== 'none').map((cape) => {
                const selected = !customCapeDataUrl && activeCape.id === cape.id;
                return (
                  <button
                    key={cape.id}
                    type="button"
                    onClick={() => {
                      setCustomCapeDataUrl(null);
                      setCustomCapeLabel(null);
                      setActiveCape(cape);
                      const ownerMatch = cape.username.toLowerCase() === activeSkin.username.toLowerCase();
                      appendLog({
                        command: `/${config.capeCommand} ${cape.id}`,
                        response: `Cape updated to ${cape.label}.`,
                        tone: ownerMatch ? 'ok' : 'warn',
                        detail: ownerMatch
                          ? 'Same profile owner — signature remains valid.'
                          : 'Merged cape drops Mojang signature unless allow_unsigned or a client loader is used.',
                      });
                    }}
                    className={`flex items-center justify-between gap-2 px-3 py-2 text-left rounded-lg border text-xs transition-colors cursor-pointer ${
                      selected
                        ? 'border-[#e66c2c] bg-[#e66c2c]/12 text-[#eef1f5]'
                        : 'border-[#262b34] bg-[#1b1f26] text-[#c7cdd9] hover:border-[#394150]'
                    }`}
                  >
                    <span className="truncate font-medium">{cape.label}</span>
                    <span
                      className="w-3 h-3 rounded-sm shrink-0 border border-white/15"
                      style={{ backgroundColor: cape.trim }}
                    />
                  </button>
                );
              })}

              <button
                type="button"
                onClick={() => capeInputRef.current?.click()}
                className="flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg border border-dashed border-[#3b4352] text-xs font-medium text-[#939cad] hover:text-[#eef1f5] hover:border-[#e66c2c] transition-colors cursor-pointer"
              >
                <Upload className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">Upload Cape</span>
              </button>
              <input
                ref={capeInputRef}
                type="file"
                accept="image/png"
                className="hidden"
                onChange={(e) => handleUpload(e.target.files?.[0], 'cape')}
              />
            </div>
          </div>

          <div className="border-t border-[#222730] pt-4 mt-auto flex items-center justify-between gap-3">
            <span className="text-xs text-[#939cad]">Character animation</span>
            <div className="flex items-center gap-1 p-0.5 bg-[#0d0f12] border border-[#262b34] rounded-lg">
              <button
                type="button"
                onClick={() => setPose('idle')}
                className={`px-3 py-1 text-xs font-medium rounded-md cursor-pointer transition-colors ${
                  pose === 'idle' ? 'bg-[#1b1f26] text-[#eef1f5]' : 'text-[#939cad] hover:text-[#eef1f5]'
                }`}
              >
                Idle
              </button>
              <button
                type="button"
                onClick={() => setPose('walk')}
                className={`px-3 py-1 text-xs font-medium rounded-md cursor-pointer transition-colors ${
                  pose === 'walk' ? 'bg-[#1b1f26] text-[#eef1f5]' : 'text-[#939cad] hover:text-[#eef1f5]'
                }`}
              >
                Walk
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Bottom Split: Command Simulator Console + Live Base64 GameProfile Inspector */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-6 flex flex-col bg-[#14171c] border border-[#262b34] rounded-xl overflow-hidden">
          <div className="flex items-center justify-between gap-3 px-4 py-3 border-b border-[#262b34]">
            <div className="flex items-center gap-2 text-sm font-medium text-[#eef1f5]">
              <Terminal className="w-4 h-4 text-[#e66c2c]" />
              <span>Command simulator</span>
            </div>
            <button
              type="button"
              onClick={() => {
                const modeNote = config.offlineModeSupport
                  ? config.autoApplyMojangOnJoin
                    ? `Offline join ("${activeSkin.username}", key=${config.storageKeyMode}): no textures received from client, auto-fetched signed Mojang skin.`
                    : `Offline join ("${activeSkin.username}", key=${config.storageKeyMode}): restored saved override from players.json.`
                  : 'Offline-mode auto-restore is disabled in Config. Enable it under Cracked and offline-mode servers.';
                appendLog({
                  command: `event:PlayerJoinEvent(online_mode=false, name="${activeSkin.username}")`,
                  response: modeNote,
                  tone: config.offlineModeSupport ? 'ok' : 'warn',
                  detail: config.offlineModeSupport
                    ? `Cracked-only misses cached for ${config.negativeCacheTtlMinutes}m to prevent rate limits.`
                    : undefined,
                });
              }}
              className="px-2.5 py-1 text-[11px] font-medium rounded-md border border-[#2f3642] bg-[#1b1f26] text-[#c7cdd9] hover:text-[#eef1f5] hover:border-[#e66c2c] whitespace-nowrap shrink-0 cursor-pointer transition-colors"
            >
              Simulate offline join
            </button>
          </div>

          <div className="flex-1 max-h-[210px] overflow-y-auto p-4 space-y-2.5 font-mono text-xs bg-[#0f1216]">
            {entries.map((item) => (
              <div key={item.id} className="space-y-0.5">
                {item.command && <div className="text-[#eef1f5]">&gt; {item.command}</div>}
                <div
                  className={
                    item.tone === 'ok'
                      ? 'text-[#4ade80]'
                      : item.tone === 'warn'
                        ? 'text-[#f59e0b]'
                        : item.tone === 'error'
                          ? 'text-[#f87171]'
                          : 'text-[#939cad]'
                  }
                >
                  {item.response}
                </div>
                {item.detail && <div className="text-[#667085]">{item.detail}</div>}
              </div>
            ))}
            <div ref={consoleEndRef} />
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleRunCommand(commandInput);
              setCommandInput('');
            }}
            className="flex items-center gap-2 p-3 border-t border-[#262b34] bg-[#14171c]"
          >
            <input
              type="text"
              value={commandInput}
              onChange={(e) => setCommandInput(e.target.value)}
              placeholder={`/${config.skinCommand} NetherGuard  or  /${config.capeCommand} ember`}
              className="flex-1 px-3 py-2 text-xs font-mono bg-[#0d0f12] border border-[#262b34] rounded-lg text-[#eef1f5] placeholder-[#667085] focus:outline-none focus:border-[#e66c2c]"
            />
            <button
              type="submit"
              className="px-4 py-2 text-xs font-medium bg-[#e66c2c] hover:bg-[#f07c3e] text-[#0d0f12] rounded-lg whitespace-nowrap shrink-0 cursor-pointer transition-colors"
            >
              Run
            </button>
          </form>
        </div>

        {/* Live GameProfile.properties["textures"] payload */}
        <div className="lg:col-span-6 flex flex-col bg-[#14171c] border border-[#262b34] rounded-xl overflow-hidden">
          <div className="flex items-center justify-between gap-3 px-4 py-3 border-b border-[#262b34]">
            <div className="min-w-0">
              <div className="text-sm font-medium text-[#eef1f5] truncate">
                GameProfile textures property
              </div>
              <div className="text-xs text-[#939cad]">
                {isSigned ? 'Signed by Mojang' : 'Unsigned payload'}
                {isMergedCape ? ' · Includes CAPE entry' : ' · SKIN only'}
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <div className="flex items-center gap-0.5 p-0.5 bg-[#0d0f12] border border-[#262b34] rounded-lg">
                <button
                  type="button"
                  onClick={() => setPayloadView('json')}
                  className={`px-2.5 py-1 text-xs font-medium rounded-md cursor-pointer ${
                    payloadView === 'json' ? 'bg-[#1b1f26] text-[#eef1f5]' : 'text-[#939cad]'
                  }`}
                >
                  JSON
                </button>
                <button
                  type="button"
                  onClick={() => setPayloadView('base64')}
                  className={`px-2.5 py-1 text-xs font-medium rounded-md cursor-pointer ${
                    payloadView === 'base64' ? 'bg-[#1b1f26] text-[#eef1f5]' : 'text-[#939cad]'
                  }`}
                >
                  Base64
                </button>
              </div>
              <button
                type="button"
                onClick={copyPayload}
                className="p-1.5 rounded-lg border border-[#262b34] bg-[#1b1f26] text-[#939cad] hover:text-[#eef1f5] cursor-pointer"
                aria-label="Copy payload"
              >
                {copiedPayload ? <Check className="w-3.5 h-3.5 text-[#22c55e]" /> : <Copy className="w-3.5 h-3.5" />}
              </button>
            </div>
          </div>

          <pre className="flex-1 max-h-[268px] overflow-auto p-4 font-mono text-xs leading-relaxed bg-[#0f1216] text-[#c7cdd9] whitespace-pre-wrap break-all">
            {payloadView === 'json' ? encoded.json : encoded.base64}
          </pre>
        </div>
      </div>
    </div>
  );
}
