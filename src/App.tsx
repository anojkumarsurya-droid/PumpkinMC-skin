/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useMemo, useState } from 'react';
import JSZip from 'jszip';
import { Download, FileCode, FileText, Folder, Search } from 'lucide-react';
import { CodeViewer } from './components/CodeViewer';
import { ConfigPanel } from './components/ConfigPanel';
import { GuidePanel } from './components/GuidePanel';
import { SimulatorPanel } from './components/SimulatorPanel';
import { generatePluginProject } from './data/generatePluginProject';
import { DEFAULT_PLUGIN_CONFIG, type GeneratedFile, type PluginConfig } from './types/plugin';

type TabId = 'code' | 'preview' | 'config' | 'guide';

const NAV_ITEMS: Array<{ id: TabId; label: string }> = [
  { id: 'code', label: 'Source Code' },
  { id: 'preview', label: '3D Preview' },
  { id: 'config', label: 'Config' },
  { id: 'guide', label: 'Setup Guide' },
];

export default function App() {
  const [activeTab, setActiveTab] = useState<TabId>('code');
  const [config, setConfig] = useState<PluginConfig>(DEFAULT_PLUGIN_CONFIG);
  const [selectedPath, setSelectedPath] = useState<string>('src/lib.rs');
  const [fileQuery, setFileQuery] = useState('');
  const [exporting, setExporting] = useState(false);

  const files = useMemo(() => generatePluginProject(config), [config]);

  const filteredFiles = useMemo(() => {
    const q = fileQuery.trim().toLowerCase();
    if (!q) return files;
    return files.filter(
      (f) => f.path.toLowerCase().includes(q) || f.summary.toLowerCase().includes(q)
    );
  }, [fileQuery, files]);

  const activeFile: GeneratedFile =
    files.find((f) => f.path === selectedPath) ?? files[0];

  const groupedFolders = useMemo(() => {
    const order = ['src', 'src/commands', 'root', '.cargo', '.github/workflows', 'config'];
    const map = new Map<string, GeneratedFile[]>();
    for (const file of filteredFiles) {
      const list = map.get(file.folder) ?? [];
      list.push(file);
      map.set(file.folder, list);
    }
    return order
      .filter((folder) => map.has(folder))
      .map((folder) => ({ folder, items: map.get(folder)! }));
  }, [filteredFiles]);

  const handleDownloadZip = async () => {
    setExporting(true);
    try {
      const zip = new JSZip();
      const folderName =
        config.pluginName.toLowerCase().replace(/[^a-z0-9_-]/g, '_') || 'pumpkin_skins';
      const root = zip.folder(folderName);
      if (root) {
        for (const file of files) {
          root.file(file.path, file.content);
        }
      }
      const blob = await zip.generateAsync({ type: 'blob' });
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = `${folderName}-${config.version}.zip`;
      document.body.appendChild(anchor);
      anchor.click();
      document.body.removeChild(anchor);
      URL.revokeObjectURL(url);
    } finally {
      setExporting(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#0d0f12] text-[#eef1f5]">
      {/* Strict 3-zone Top Bar Contract */}
      <header className="sticky top-0 z-30 border-b border-[#222730] bg-[#0d0f12]/95">
        <div className="max-w-[1380px] mx-auto px-6 h-16 flex items-center justify-between gap-8">
          <button
            type="button"
            onClick={() => setActiveTab('code')}
            className="font-display text-lg font-bold tracking-tight text-[#eef1f5] whitespace-nowrap shrink-0 cursor-pointer"
          >
            PumpkinSkins
          </button>

          <nav className="flex items-center gap-6 overflow-x-auto">
            {NAV_ITEMS.map((item) => {
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`relative py-2 text-sm font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                    isActive
                      ? 'text-[#eef1f5]'
                      : 'text-[#939cad] hover:text-[#eef1f5]'
                  }`}
                >
                  {item.label}
                  {isActive && (
                    <span className="absolute left-0 right-0 -bottom-[17px] h-[2px] bg-[#e66c2c]" />
                  )}
                </button>
              );
            })}
          </nav>

          <div className="shrink-0">
            <button
              type="button"
              onClick={handleDownloadZip}
              disabled={exporting}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded-lg bg-[#e66c2c] hover:bg-[#f07c3e] text-[#0d0f12] transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-70"
            >
              <Download className="w-3.5 h-3.5" />
              <span>{exporting ? 'Packaging...' : 'Download .ZIP'}</span>
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-[1380px] w-full mx-auto px-6 py-8">
        {/* Compact Editorial Hero Header */}
        <section className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 pb-7 border-b border-[#1f242c] mb-7">
          <div className="max-w-3xl">
            <p className="text-xs text-[#939cad] mb-2">
              Rust WebAssembly Plugin · PumpkinMC · wasm32-wasip3
            </p>
            <h1 className="font-display text-[clamp(1.85rem,3vw,2.65rem)] font-bold leading-[1.12] tracking-tight text-[#eef1f5]">
              SkinsRestorer-style skin and cape plugin for PumpkinMC
            </h1>
            <p className="text-sm text-[#939cad] mt-2.5 max-w-2xl leading-relaxed">
              Built in Rust with <span className="font-mono text-xs text-[#dce2ec]">pumpkin-plugin-api</span>{' '}
              for native WebAssembly performance, supporting{' '}
              <span className="font-mono text-xs text-[#dce2ec]">/{config.skinCommand} &lt;url | username&gt;</span>{' '}
              and{' '}
              <span className="font-mono text-xs text-[#dce2ec]">/{config.capeCommand} &lt;url | username&gt;</span>{' '}
              with MineSkin signing, persistent storage, and automatic join restore.
            </p>
          </div>

          <div className="flex items-center gap-6 text-xs text-[#939cad] shrink-0 tabular-nums">
            <div>
              <div className="text-[#eef1f5] font-mono text-base font-medium">{files.length}</div>
              <div>Project files</div>
            </div>
            <div className="h-7 w-px bg-[#262b34]" />
            <div>
              <div className="text-[#eef1f5] font-mono text-base font-medium">Rust</div>
              <div>Selected language</div>
            </div>
            <div className="h-7 w-px bg-[#262b34]" />
            <div>
              <div className="text-[#eef1f5] font-mono text-base font-medium">
                {config.cooldownSeconds}s
              </div>
              <div>Cooldown</div>
            </div>
          </div>
        </section>

        {/* Main Workspace Views */}
        {activeTab === 'code' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 min-h-[640px]">
            {/* File Explorer Sidebar */}
            <aside className="lg:col-span-3 flex flex-col bg-[#14171c] border border-[#262b34] rounded-xl overflow-hidden">
              <div className="p-3 border-b border-[#262b34]">
                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-[#667085] absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={fileQuery}
                    onChange={(e) => setFileQuery(e.target.value)}
                    placeholder="Filter plugin files..."
                    className="w-full pl-8 pr-3 py-1.5 text-xs bg-[#0d0f12] border border-[#262b34] rounded-lg text-[#eef1f5] placeholder-[#667085] focus:outline-none focus:border-[#e66c2c]"
                  />
                </div>
              </div>

              <div className="flex-1 overflow-y-auto p-3 space-y-4">
                {groupedFolders.length === 0 ? (
                  <div className="text-xs text-[#939cad] px-2 py-4 text-center">
                    No files match &ldquo;{fileQuery}&rdquo;.
                  </div>
                ) : (
                  groupedFolders.map(({ folder, items }) => (
                    <div key={folder} className="space-y-1">
                      <div className="flex items-center gap-1.5 px-2 py-1 text-xs font-medium text-[#667085]">
                        <Folder className="w-3.5 h-3.5" />
                        <span>{folder === 'root' ? config.pluginName : folder}</span>
                      </div>
                      <div className="space-y-0.5">
                        {items.map((file) => {
                          const selected = file.path === activeFile.path;
                          return (
                            <button
                              key={file.path}
                              type="button"
                              onClick={() => setSelectedPath(file.path)}
                              className={`w-full flex items-center gap-2 px-2.5 py-2 text-left text-xs rounded-lg transition-colors cursor-pointer ${
                                selected
                                  ? 'bg-[#e66c2c]/14 text-[#eef1f5]'
                                  : 'text-[#939cad] hover:text-[#eef1f5] hover:bg-[#1b1f26]'
                              }`}
                            >
                              {file.language === 'rust' ? (
                                <FileCode
                                  className={`w-3.5 h-3.5 shrink-0 ${
                                    selected ? 'text-[#e66c2c]' : 'text-[#667085]'
                                  }`}
                                />
                              ) : (
                                <FileText
                                  className={`w-3.5 h-3.5 shrink-0 ${
                                    selected ? 'text-[#e66c2c]' : 'text-[#667085]'
                                  }`}
                                />
                              )}
                              <span className="font-mono truncate">{file.name}</span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  ))
                )}
              </div>

              <div className="p-3 border-t border-[#262b34] text-xs text-[#939cad] flex items-center justify-between">
                <button
                  type="button"
                  onClick={() => setActiveTab('preview')}
                  className="text-[#e66c2c] hover:text-[#f07c3e] font-medium cursor-pointer"
                >
                  Test in 3D Preview
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('config')}
                  className="hover:text-[#eef1f5] cursor-pointer"
                >
                  Customize
                </button>
              </div>
            </aside>

            {/* Code Editor Pane */}
            <div className="lg:col-span-9 min-h-[640px] max-h-[760px]">
              <CodeViewer file={activeFile} />
            </div>
          </div>
        )}

        {activeTab === 'preview' && <SimulatorPanel config={config} />}

        {activeTab === 'config' && (
          <ConfigPanel
            config={config}
            onChange={setConfig}
            onOpenCode={() => setActiveTab('code')}
          />
        )}

        {activeTab === 'guide' && <GuidePanel config={config} />}
      </main>

      <footer className="border-t border-[#1f242c] mt-10">
        <div className="max-w-[1380px] mx-auto px-6 py-5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 text-xs text-[#667085]">
          <span>PumpkinSkins Studio · Generates ready-to-compile Rust source for PumpkinMC</span>
          <div className="flex items-center gap-4">
            <button
              type="button"
              onClick={() => setActiveTab('guide')}
              className="hover:text-[#eef1f5] cursor-pointer"
            >
              Build instructions
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('preview')}
              className="hover:text-[#eef1f5] cursor-pointer"
            >
              3D simulator
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
}
