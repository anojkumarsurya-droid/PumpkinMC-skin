export type SignatureMode = 'signed_only' | 'allow_unsigned' | 'custom_loader';

export type ArmModel = 'classic' | 'slim';

export type StorageKeyMode = 'uuid' | 'username';

export interface PluginConfig {
  pluginName: string;
  version: string;
  author: string;
  skinCommand: string;
  skinAliases: string;
  capeCommand: string;
  capeAliases: string;
  permissionPrefix: string;
  cooldownSeconds: number;
  cacheTtlMinutes: number;
  persistAcrossRestarts: boolean;
  offlineModeSupport: boolean;
  autoApplyMojangOnJoin: boolean;
  negativeCacheTtlMinutes: number;
  storageKeyMode: StorageKeyMode;
  enableMineskinApi: boolean;
  mineskinKeyEnvVar: string;
  signatureMode: SignatureMode;
  defaultModel: ArmModel;
  allowedDomains: string[];
  allowAnyHttpsUrl: boolean;
  enforceSsrfGuard: boolean;
  autoRefreshPlayer: boolean;
}

export type FileLanguage = 'rust' | 'toml' | 'json' | 'markdown' | 'yaml' | 'text';

export interface GeneratedFile {
  path: string;
  name: string;
  folder: string;
  language: FileLanguage;
  summary: string;
  content: string;
}

export const DEFAULT_PLUGIN_CONFIG: PluginConfig = {
  pluginName: 'pumpkin_skins',
  version: '0.1.0',
  author: 'ServerDev',
  skinCommand: 'skin',
  skinAliases: 'skins,setskin',
  capeCommand: 'cape',
  capeAliases: 'capes,setcape',
  permissionPrefix: 'pumpkinskins',
  cooldownSeconds: 10,
  cacheTtlMinutes: 30,
  persistAcrossRestarts: true,
  offlineModeSupport: true,
  autoApplyMojangOnJoin: true,
  negativeCacheTtlMinutes: 10,
  storageKeyMode: 'username',
  enableMineskinApi: true,
  mineskinKeyEnvVar: 'MINESKIN_API_KEY',
  signatureMode: 'allow_unsigned',
  defaultModel: 'classic',
  allowedDomains: [
    'textures.minecraft.net',
    'api.mojang.com',
    'sessionserver.mojang.com',
    'api.mineskin.org',
    'i.imgur.com',
  ],
  allowAnyHttpsUrl: true,
  enforceSsrfGuard: true,
  autoRefreshPlayer: true,
};
