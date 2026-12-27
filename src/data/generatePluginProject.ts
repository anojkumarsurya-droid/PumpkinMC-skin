import type { GeneratedFile, PluginConfig } from '../types/plugin';

function formatStringVec(raw: string): string[] {
  return raw
    .split(',')
    .map((s) => s.trim().toLowerCase().replace(/[^a-z0-9_]/g, ''))
    .filter(Boolean);
}

function toRustArray(items: string[]): string {
  return items.map((item) => `"${item}".to_string()`).join(', ');
}

function toTomlArray(items: string[]): string {
  return items.map((item) => `"${item}"`).join(', ');
}

export function generatePluginProject(cfg: PluginConfig): GeneratedFile[] {
  const pkgName = cfg.pluginName.toLowerCase().replace(/[^a-z0-9_-]/g, '_') || 'pumpkin_skins';
  const perm = cfg.permissionPrefix.toLowerCase().replace(/[^a-z0-9_-]/g, '') || 'pumpkinskins';
  const skinAliases = [cfg.skinCommand.trim().toLowerCase(), ...formatStringVec(cfg.skinAliases)].filter(
    (v, i, a) => v && a.indexOf(v) === i
  );
  const capeAliases = [cfg.capeCommand.trim().toLowerCase(), ...formatStringVec(cfg.capeAliases)].filter(
    (v, i, a) => v && a.indexOf(v) === i
  );

  const cargoToml = `[package]
name = "${pkgName}"
version = "${cfg.version}"
edition = "2024"
authors = ["${cfg.author}"]
description = "SkinsRestorer-style custom skin and cape plugin for PumpkinMC"
license = "MIT"

[lib]
# Compiles to a WebAssembly component (.wasm) loaded dynamically by PumpkinMC
crate-type = ["cdylib"]

[dependencies]
pumpkin-plugin-api = { git = "https://github.com/Pumpkin-MC/Pumpkin", package = "pumpkin-plugin-api" }
serde = { version = "1.0", features = ["derive"] }
serde_json = "1.0"
toml = "0.8"
base64 = "0.22"
url = "2.5"
tracing = "0.1"

# HTTP client note:
# Inside wasm32-wasip3 plugins, outbound HTTPS uses the host WASI HTTP interface
# or Pumpkin's provided async HTTP helper. Swap in \`wasi:http/outgoing-handler\`
# or \`reqwest\` when building against a native bridge target.
wasi = "0.14"

[profile.release]
opt-level = "z"
lto = true
codegen-units = 1
strip = true
`;

  const cargoConfigToml = `[build]
# PumpkinMC's plugin runtime executes sandboxed WebAssembly components.
# Install the target once via: rustup target add wasm32-wasip3
target = "wasm32-wasip3"

[target.wasm32-wasip3]
rustflags = ["-C", "link-arg=--export-table"]
`;

  const pluginConfigToml = `# Runtime configuration for ${pkgName}
# Place at: plugins/${pkgName}/config.toml

[general]
persist_across_restarts = ${cfg.persistAcrossRestarts}
storage_path = "plugins/${pkgName}/players.json"
cooldown_seconds = ${cfg.cooldownSeconds}
cache_ttl_minutes = ${cfg.cacheTtlMinutes}
default_model = "${cfg.defaultModel}" # "classic" (4px arms) or "slim" (3px arms)
auto_refresh_player = ${cfg.autoRefreshPlayer}

[offline_mode]
# Enables cracked / offline-mode server support (online_mode = false in PumpkinMC)
enabled = ${cfg.offlineModeSupport}
# Automatically look up matching Mojang skins on first join when no skin is saved
auto_apply_mojang_on_join = ${cfg.autoApplyMojangOnJoin}
# Cache failed Mojang lookups (cracked-only usernames) to prevent API rate-limiting
negative_cache_ttl_minutes = ${cfg.negativeCacheTtlMinutes}
# "username" keeps skins consistent across offline UUID changes or proxy switches; "uuid" uses player UUID
storage_key_mode = "${cfg.storageKeyMode}"

[commands]
skin_command = "${cfg.skinCommand}"
skin_aliases = [${toTomlArray(skinAliases.slice(1))}]
cape_command = "${cfg.capeCommand}"
cape_aliases = [${toTomlArray(capeAliases.slice(1))}]

[mineskin]
enabled = ${cfg.enableMineskinApi}
# Leave blank in TOML; configure secret in environment variable "${cfg.mineskinKeyEnvVar}"
api_key_env = "${cfg.mineskinKeyEnvVar}"
endpoint = "https://api.mineskin.org/v2/generate"

[security]
# Signature strategy for textures GameProfile properties:
# - "signed_only"    : Reject unsigned capes/URLs (100% vanilla strict clients)
# - "allow_unsigned" : Apply unsigned payload when merging custom capes (offline/proxy/modded)
# - "custom_loader"  : Store direct PNG URLs for CustomSkinLoader / authlib-injector clients
signature_mode = "${cfg.signatureMode}"
allow_any_https_url = ${cfg.allowAnyHttpsUrl}
enforce_ssrf_guard = ${cfg.enforceSsrfGuard}
allowed_domains = [${toTomlArray(cfg.allowedDomains)}]
`;

  const configRs = `use serde::{Deserialize, Serialize};
use std::fs;
use std::path::Path;

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "snake_case")]
pub enum SignatureMode {
    SignedOnly,
    AllowUnsigned,
    CustomLoader,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "snake_case")]
pub enum ArmModel {
    Classic,
    Slim,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "snake_case")]
pub enum StorageKeyMode {
    Uuid,
    Username,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct OfflineModeConfig {
    pub enabled: bool,
    pub auto_apply_mojang_on_join: bool,
    pub negative_cache_ttl_minutes: u64,
    pub storage_key_mode: StorageKeyMode,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct GeneralConfig {
    pub persist_across_restarts: bool,
    pub storage_path: String,
    pub cooldown_seconds: u64,
    pub cache_ttl_minutes: u64,
    pub default_model: ArmModel,
    pub auto_refresh_player: bool,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct MineskinConfig {
    pub enabled: bool,
    pub api_key_env: String,
    pub endpoint: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct SecurityConfig {
    pub signature_mode: SignatureMode,
    pub allow_any_https_url: bool,
    pub enforce_ssrf_guard: bool,
    pub allowed_domains: Vec<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct PluginConfig {
    pub general: GeneralConfig,
    pub offline_mode: OfflineModeConfig,
    pub mineskin: MineskinConfig,
    pub security: SecurityConfig,
}

impl Default for PluginConfig {
    fn default() -> Self {
        Self {
            general: GeneralConfig {
                persist_across_restarts: ${cfg.persistAcrossRestarts},
                storage_path: "plugins/${pkgName}/players.json".into(),
                cooldown_seconds: ${cfg.cooldownSeconds},
                cache_ttl_minutes: ${cfg.cacheTtlMinutes},
                default_model: ArmModel::${cfg.defaultModel === 'slim' ? 'Slim' : 'Classic'},
                auto_refresh_player: ${cfg.autoRefreshPlayer},
            },
            offline_mode: OfflineModeConfig {
                enabled: ${cfg.offlineModeSupport},
                auto_apply_mojang_on_join: ${cfg.autoApplyMojangOnJoin},
                negative_cache_ttl_minutes: ${cfg.negativeCacheTtlMinutes},
                storage_key_mode: StorageKeyMode::${cfg.storageKeyMode === 'username' ? 'Username' : 'Uuid'},
            },
            mineskin: MineskinConfig {
                enabled: ${cfg.enableMineskinApi},
                api_key_env: "${cfg.mineskinKeyEnvVar}".into(),
                endpoint: "https://api.mineskin.org/v2/generate".into(),
            },
            security: SecurityConfig {
                signature_mode: SignatureMode::${
                  cfg.signatureMode === 'signed_only'
                    ? 'SignedOnly'
                    : cfg.signatureMode === 'custom_loader'
                      ? 'CustomLoader'
                      : 'AllowUnsigned'
                },
                allow_any_https_url: ${cfg.allowAnyHttpsUrl},
                enforce_ssrf_guard: ${cfg.enforceSsrfGuard},
                allowed_domains: vec![${toRustArray(cfg.allowedDomains)}],
            },
        }
    }
}

impl PluginConfig {
    pub fn load_or_create(path: impl AsRef<Path>) -> Self {
        let path = path.as_ref();
        if let Ok(raw) = fs::read_to_string(path) {
            if let Ok(parsed) = toml::from_str::<PluginConfig>(&raw) {
                return parsed;
            }
        }
        let default = Self::default();
        if let Some(parent) = path.parent() {
            let _ = fs::create_dir_all(parent);
        }
        if let Ok(serialized) = toml::to_string_pretty(&default) {
            let _ = fs::write(path, serialized);
        }
        default
    }

    pub fn mineskin_api_key(&self) -> Option<String> {
        std::env::var(&self.mineskin.api_key_env)
            .ok()
            .filter(|v| !v.trim().is_empty())
    }
}
`;

  const storageRs = `use serde::{Deserialize, Serialize};
use std::collections::HashMap;
use std::fs;
use std::path::Path;
use std::sync::{Arc, RwLock};
use std::time::{Duration, SystemTime, UNIX_EPOCH};

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct TextureRecord {
    /// Base64-encoded Minecraft "textures" JSON payload.
    pub value: String,
    /// Mojang cryptographic signature when sourced from SessionServer or MineSkin.
    pub signature: Option<String>,
    /// Resolved direct URL (used for diagnostics and custom loaders).
    pub skin_url: Option<String>,
    pub cape_url: Option<String>,
    pub model: String,
    pub source_label: String,
    pub updated_at_epoch: u64,
}

#[derive(Debug, Default, Clone, Serialize, Deserialize)]
struct PersistedStore {
    players: HashMap<String, TextureRecord>,
}

#[derive(Clone)]
pub struct SkinStore {
    storage_path: String,
    cache_ttl: Duration,
    negative_cache_ttl: Duration,
    persist: bool,
    players: Arc<RwLock<HashMap<String, TextureRecord>>>,
    lookup_cache: Arc<RwLock<HashMap<String, (TextureRecord, u64)>>>,
    negative_cache: Arc<RwLock<HashMap<String, u64>>>,
    cooldowns: Arc<RwLock<HashMap<String, u64>>>,
}

impl SkinStore {
    pub fn open(
        storage_path: String,
        cache_ttl_minutes: u64,
        negative_cache_ttl_minutes: u64,
        persist: bool,
    ) -> Self {
        let mut initial = HashMap::new();
        if persist {
            if let Ok(raw) = fs::read_to_string(&storage_path) {
                if let Ok(store) = serde_json::from_str::<PersistedStore>(&raw) {
                    initial = store.players;
                }
            }
        }
        Self {
            storage_path,
            cache_ttl: Duration::from_secs(cache_ttl_minutes * 60),
            negative_cache_ttl: Duration::from_secs(negative_cache_ttl_minutes * 60),
            persist,
            players: Arc::new(RwLock::new(initial)),
            lookup_cache: Arc::new(RwLock::new(HashMap::new())),
            negative_cache: Arc::new(RwLock::new(HashMap::new())),
            cooldowns: Arc::new(RwLock::new(HashMap::new())),
        }
    }

    pub fn now_epoch() -> u64 {
        SystemTime::now()
            .duration_since(UNIX_EPOCH)
            .unwrap_or_default()
            .as_secs()
    }

    pub fn check_cooldown(&self, player_key: &str, cooldown_secs: u64) -> Result<(), u64> {
        if cooldown_secs == 0 {
            return Ok(());
        }
        let now = Self::now_epoch();
        let mut map = self.cooldowns.write().expect("cooldown lock poisoned");
        if let Some(&last) = map.get(player_key) {
            let elapsed = now.saturating_sub(last);
            if elapsed < cooldown_secs {
                return Err(cooldown_secs - elapsed);
            }
        }
        map.insert(player_key.to_string(), now);
        Ok(())
    }

    pub fn get_player(&self, player_key: &str) -> Option<TextureRecord> {
        self.players.read().ok()?.get(player_key).cloned()
    }

    pub fn set_player(&self, player_key: &str, record: TextureRecord) {
        if let Ok(mut map) = self.players.write() {
            map.insert(player_key.to_string(), record);
            if self.persist {
                self.flush_locked(&map);
            }
        }
    }

    pub fn clear_player(&self, player_key: &str) -> bool {
        if let Ok(mut map) = self.players.write() {
            let removed = map.remove(player_key).is_some();
            if removed && self.persist {
                self.flush_locked(&map);
            }
            return removed;
        }
        false
    }

    pub fn is_negatively_cached(&self, username_key: &str) -> bool {
        let now = Self::now_epoch();
        if let Ok(guard) = self.negative_cache.read() {
            if let Some(&stored_at) = guard.get(username_key) {
                return now.saturating_sub(stored_at) <= self.negative_cache_ttl.as_secs();
            }
        }
        false
    }

    pub fn mark_not_found(&self, username_key: String) {
        if let Ok(mut guard) = self.negative_cache.write() {
            guard.insert(username_key, Self::now_epoch());
        }
    }

    pub fn get_cached(&self, key: &str) -> Option<TextureRecord> {
        let now = Self::now_epoch();
        let guard = self.lookup_cache.read().ok()?;
        let (record, stored_at) = guard.get(key)?;
        if now.saturating_sub(*stored_at) <= self.cache_ttl.as_secs() {
            Some(record.clone())
        } else {
            None
        }
    }

    pub fn put_cached(&self, key: String, record: TextureRecord) {
        if let Ok(mut guard) = self.lookup_cache.write() {
            guard.insert(key, (record, Self::now_epoch()));
        }
    }

    fn flush_locked(&self, map: &HashMap<String, TextureRecord>) {
        let path = Path::new(&self.storage_path);
        if let Some(parent) = path.parent() {
            let _ = fs::create_dir_all(parent);
        }
        let payload = PersistedStore {
            players: map.clone(),
        };
        if let Ok(json) = serde_json::to_string_pretty(&payload) {
            let _ = fs::write(path, json);
        }
    }
}
`;

  const mojangRs = `use crate::config::{PluginConfig, SignatureMode};
use crate::storage::{SkinStore, TextureRecord};
use base64::{engine::general_purpose::STANDARD as B64, Engine as _};
use serde::{Deserialize, Serialize};
use std::net::IpAddr;
use url::Url;

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct TextureMetadata {
    pub model: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct TextureEntry {
    pub url: String,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub metadata: Option<TextureMetadata>,
}

#[derive(Debug, Clone, Serialize, Deserialize, Default)]
pub struct TexturesMap {
    #[serde(rename = "SKIN", skip_serializing_if = "Option::is_none")]
    pub skin: Option<TextureEntry>,
    #[serde(rename = "CAPE", skip_serializing_if = "Option::is_none")]
    pub cape: Option<TextureEntry>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct TexturesPayload {
    pub timestamp: u64,
    pub profile_id: String,
    pub profile_name: String,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub signature_required: Option<bool>,
    pub textures: TexturesMap,
}

#[derive(Debug, Deserialize)]
struct MojangProfileLookup {
    id: String,
    name: String,
}

#[derive(Debug, Deserialize)]
struct SessionProperty {
    name: String,
    value: String,
    signature: Option<String>,
}

#[derive(Debug, Deserialize)]
struct SessionProfileResponse {
    id: String,
    name: String,
    properties: Vec<SessionProperty>,
}

#[derive(Debug, Deserialize)]
struct MineskinResponse {
    data: Option<MineskinData>,
}

#[derive(Debug, Deserialize)]
struct MineskinData {
    texture: MineskinTexture,
}

#[derive(Debug, Deserialize)]
struct MineskinTexture {
    value: String,
    signature: String,
    url: String,
}

#[derive(Debug)]
pub enum SkinError {
    InvalidInput(String),
    BlockedUrl(String),
    SignatureRequired(String),
    Http(String),
    NotFound(String),
    Parse(String),
}

impl std::fmt::Display for SkinError {
    fn fmt(&self, f: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        match self {
            SkinError::InvalidInput(m) => write!(f, "Invalid input: {m}"),
            SkinError::BlockedUrl(m) => write!(f, "Blocked URL: {m}"),
            SkinError::SignatureRequired(m) => write!(f, "Signature required: {m}"),
            SkinError::Http(m) => write!(f, "HTTP error: {m}"),
            SkinError::NotFound(m) => write!(f, "Not found: {m}"),
            SkinError::Parse(m) => write!(f, "Parse error: {m}"),
        }
    }
}

pub fn is_url(input: &str) -> bool {
    input.starts_with("http://") || input.starts_with("https://")
}

pub fn is_valid_mc_username(name: &str) -> bool {
    let len = name.len();
    (3..=16).contains(&len) && name.chars().all(|c| c.is_ascii_alphanumeric() || c == '_')
}

/// Validates external texture URLs and guards against SSRF targeting internal networks.
pub fn validate_texture_url(raw: &str, cfg: &PluginConfig) -> Result<Url, SkinError> {
    let url = Url::parse(raw).map_err(|_| SkinError::InvalidInput("Malformed URL".into()))?;
    if url.scheme() != "https" && url.scheme() != "http" {
        return Err(SkinError::BlockedUrl("Only HTTP/HTTPS URLs are permitted".into()));
    }
    if cfg.security.enforce_ssrf_guard {
        let host = url.host_str().unwrap_or_default().to_ascii_lowercase();
        if host == "localhost" || host.ends_with(".local") || host.ends_with(".internal") {
            return Err(SkinError::BlockedUrl("Local hostnames are blocked".into()));
        }
        if let Ok(ip) = host.parse::<IpAddr>() {
            let blocked = match ip {
                IpAddr::V4(v4) => {
                    v4.is_loopback()
                        || v4.is_private()
                        || v4.is_link_local()
                        || v4.is_unspecified()
                }
                IpAddr::V6(v6) => v6.is_loopback() || v6.is_unspecified(),
            };
            if blocked {
                return Err(SkinError::BlockedUrl("Private IP addresses are blocked".into()));
            }
        }
    }
    if !cfg.security.allow_any_https_url {
        let host = url.host_str().unwrap_or_default().to_ascii_lowercase();
        let allowed = cfg
            .security
            .allowed_domains
            .iter()
            .any(|d| host == d.to_ascii_lowercase() || host.ends_with(&format!(".{}", d.to_ascii_lowercase())));
        if !allowed {
            return Err(SkinError::BlockedUrl(format!("Domain '{host}' is not in allowed_domains")));
        }
    }
    Ok(url)
}

pub fn decode_textures_payload(base64_value: &str) -> Result<TexturesPayload, SkinError> {
    let bytes = B64
        .decode(base64_value)
        .map_err(|e| SkinError::Parse(format!("Invalid base64 textures payload: {e}")))?;
    serde_json::from_slice(&bytes)
        .map_err(|e| SkinError::Parse(format!("Invalid textures JSON: {e}")))
}

pub fn encode_textures_payload(payload: &TexturesPayload) -> Result<String, SkinError> {
    let json = serde_json::to_vec(payload)
        .map_err(|e| SkinError::Parse(format!("Failed to serialize textures JSON: {e}")))?;
    Ok(B64.encode(json))
}

/// Resolves a Mojang username into a signed \`TextureRecord\`.
pub async fn fetch_mojang_profile(username: &str) -> Result<TextureRecord, SkinError> {
    if !is_valid_mc_username(username) {
        return Err(SkinError::InvalidInput(
            "Minecraft usernames must be 3-16 alphanumeric/underscore characters".into(),
        ));
    }

    let lookup_url = format!("https://api.mojang.com/users/profiles/minecraft/{username}");
    let lookup_body = http_get(&lookup_url).await?;
    let lookup: MojangProfileLookup = serde_json::from_str(&lookup_body)
        .map_err(|_| SkinError::NotFound(format!("No Mojang account named '{username}'")))?;

    let session_url = format!(
        "https://sessionserver.mojang.com/session/minecraft/profile/{}?unsigned=false",
        lookup.id
    );
    let session_body = http_get(&session_url).await?;
    let profile: SessionProfileResponse = serde_json::from_str(&session_body)
        .map_err(|e| SkinError::Parse(format!("Invalid SessionServer JSON: {e}")))?;

    let prop = profile
        .properties
        .into_iter()
        .find(|p| p.name == "textures")
        .ok_or_else(|| SkinError::NotFound(format!("Player '{}' has no textures property", profile.name)))?;

    let decoded = decode_textures_payload(&prop.value)?;
    let skin_url = decoded.textures.skin.as_ref().map(|s| s.url.clone());
    let cape_url = decoded.textures.cape.as_ref().map(|c| c.url.clone());
    let model = decoded
        .textures
        .skin
        .as_ref()
        .and_then(|s| s.metadata.as_ref())
        .map(|m| m.model.clone())
        .unwrap_or_else(|| "classic".into());

    Ok(TextureRecord {
        value: prop.value,
        signature: prop.signature,
        skin_url,
        cape_url,
        model,
        source_label: format!("mojang:{}", lookup.name),
        updated_at_epoch: SkinStore::now_epoch(),
    })
}

/// Uploads a custom skin image URL to MineSkin v2 so vanilla clients accept the signature.
pub async fn sign_skin_via_mineskin(
    image_url: &str,
    model: &str,
    cfg: &PluginConfig,
) -> Result<TextureRecord, SkinError> {
    let valid_url = validate_texture_url(image_url, cfg)?;

    if !cfg.mineskin.enabled {
        return Err(SkinError::SignatureRequired(
            "MineSkin API is disabled; enable it in config.toml to sign custom URL skins".into(),
        ));
    }

    let body = serde_json::json!({
        "url": valid_url.as_str(),
        "variant": if model == "slim" { "slim" } else { "classic" },
        "visibility": "unlisted"
    });

    let api_key = cfg.mineskin_api_key();
    let raw = http_post_json(&cfg.mineskin.endpoint, &body.to_string(), api_key.as_deref()).await?;
    let parsed: MineskinResponse = serde_json::from_str(&raw)
        .map_err(|e| SkinError::Parse(format!("Invalid MineSkin response: {e}")))?;

    let data = parsed
        .data
        .ok_or_else(|| SkinError::Http("MineSkin did not return signed texture data".into()))?;

    Ok(TextureRecord {
        value: data.texture.value,
        signature: Some(data.texture.signature),
        skin_url: Some(data.texture.url),
        cape_url: None,
        model: model.to_string(),
        source_label: format!("mineskin:{}", valid_url.host_str().unwrap_or("url")),
        updated_at_epoch: SkinStore::now_epoch(),
    })
}

/// Merges a cape URL onto an existing player texture record.
///
/// Important Minecraft protocol note:
/// Mojang signs the *entire* Base64 \`textures\` JSON string. Replacing or adding a \`CAPE\`
/// URL invalidates the original cryptographic signature unless the target cape already came
/// inside that player's unmodified signed property.
pub fn merge_cape_into_record(
    base: &TextureRecord,
    profile_id: &str,
    profile_name: &str,
    cape_url: Option<String>,
    source_label: String,
    cfg: &PluginConfig,
) -> Result<TextureRecord, SkinError> {
    if matches!(cfg.security.signature_mode, SignatureMode::SignedOnly) && cape_url.is_some() {
        return Err(SkinError::SignatureRequired(
            "Vanilla signed-only mode forbids injecting a custom cape onto a different skin. Switch signature_mode to 'allow_unsigned' or 'custom_loader'.".into(),
        ));
    }

    let mut payload = decode_textures_payload(&base.value).unwrap_or(TexturesPayload {
        timestamp: SkinStore::now_epoch() * 1000,
        profile_id: profile_id.replace('-', ""),
        profile_name: profile_name.to_string(),
        signature_required: None,
        textures: TexturesMap::default(),
    });

    payload.timestamp = SkinStore::now_epoch() * 1000;
    payload.textures.cape = cape_url.clone().map(|url| TextureEntry {
        url,
        metadata: None,
    });

    let encoded = encode_textures_payload(&payload)?;

    Ok(TextureRecord {
        value: encoded,
        // Drop signature because the JSON payload changed.
        signature: None,
        skin_url: base.skin_url.clone(),
        cape_url,
        model: base.model.clone(),
        source_label,
        updated_at_epoch: SkinStore::now_epoch(),
    })
}

// ---------------------------------------------------------------------------
// Outbound HTTP transport hooks
// ---------------------------------------------------------------------------
// PumpkinMC runs plugins inside a WASI Preview 3 (wasm32-wasip3) sandbox.
// Wire these two functions to your active runtime's outbound HTTP capability
// (wasi:http/outgoing-handler or a host-provided fetch import).

async fn http_get(url: &str) -> Result<String, SkinError> {
    tracing::debug!("GET {url}");
    Err(SkinError::Http(format!(
        "Connect http_get() to wasi:http/outgoing-handler for {url}"
    )))
}

async fn http_post_json(
    url: &str,
    _json_body: &str,
    _bearer_token: Option<&str>,
) -> Result<String, SkinError> {
    tracing::debug!("POST {url}");
    Err(SkinError::Http(format!(
        "Connect http_post_json() to wasi:http/outgoing-handler for {url}"
    )))
}
`;

  const skinCmdRs = `use crate::config::PluginConfig;
use crate::mojang::{fetch_mojang_profile, is_url, sign_skin_via_mineskin, SkinError};
use crate::storage::{SkinStore, TextureRecord};
use pumpkin_plugin_api::{
    command::{CommandError, CommandSender, ConsumedArgs},
    commands::CommandHandler,
    text::TextComponent,
    Server,
};

pub struct SkinCommandExecutor {
    pub config: PluginConfig,
    pub store: SkinStore,
}

impl CommandHandler for SkinCommandExecutor {
    async fn handle(
        &self,
        sender: CommandSender,
        _server: Server,
        args: ConsumedArgs,
    ) -> Result<i32, CommandError> {
        let Some(player) = sender.as_player() else {
            sender.send_message(TextComponent::text(
                "Only in-game players can run /${cfg.skinCommand}.",
            ));
            return Ok(0);
        };

        let raw_target = args
            .get_string("target")
            .unwrap_or_default()
            .trim()
            .to_string();

        if raw_target.is_empty() {
            sender.send_message(TextComponent::text(
                "Usage: /${cfg.skinCommand} <username | image-url | reset | info>",
            ));
            return Ok(0);
        }

        let storage_key = crate::player_storage_key(&player, &self.config);

        if raw_target.eq_ignore_ascii_case("info") {
            match self.store.get_player(&storage_key) {
                Some(rec) => {
                    let sig = if rec.signature.is_some() { "signed" } else { "unsigned" };
                    sender.send_message(TextComponent::text(format!(
                        "Active skin: {} (model: {}, {})",
                        rec.source_label, rec.model, sig
                    )));
                }
                None => {
                    sender.send_message(TextComponent::text("Using your default account skin."));
                }
            }
            return Ok(1);
        }

        if raw_target.eq_ignore_ascii_case("reset") {
            self.store.clear_player(&storage_key);
            crate::clear_player_textures(&player);
            sender.send_message(TextComponent::text(
                "Your skin and cape overrides have been reset.",
            ));
            return Ok(1);
        }

        if let Err(wait_secs) = self
            .store
            .check_cooldown(&storage_key, self.config.general.cooldown_seconds)
        {
            sender.send_message(TextComponent::text(format!(
                "Please wait {wait_secs}s before changing your skin again."
            )));
            return Ok(0);
        }

        let cache_key = format!("skin:{}", raw_target.to_ascii_lowercase());
        let resolved: Result<TextureRecord, SkinError> =
            if let Some(cached) = self.store.get_cached(&cache_key) {
                Ok(cached)
            } else if is_url(&raw_target) {
                let model = args
                    .get_string("model")
                    .filter(|m| m == "slim" || m == "classic")
                    .unwrap_or(match self.config.general.default_model {
                        crate::config::ArmModel::Slim => "slim",
                        crate::config::ArmModel::Classic => "classic",
                    });
                sign_skin_via_mineskin(&raw_target, &model, &self.config).await
            } else {
                fetch_mojang_profile(&raw_target).await
            };

        match resolved {
            Ok(mut record) => {
                // Preserve any active cape URL if the player previously selected one
                if let Some(existing) = self.store.get_player(&storage_key) {
                    if let Some(prev_cape) = existing.cape_url {
                        if let Ok(merged) = crate::mojang::merge_cape_into_record(
                            &record,
                            &player.uuid().to_string(),
                            player.name(),
                            Some(prev_cape),
                            format!("{} + kept cape", record.source_label),
                            &self.config,
                        ) {
                            record = merged;
                        }
                    }
                }

                self.store.put_cached(cache_key, record.clone());
                self.store.set_player(&storage_key, record.clone());
                crate::apply_texture_property(&player, &record, self.config.general.auto_refresh_player);

                sender.send_message(TextComponent::text(format!(
                    "Skin updated to {} ({}).",
                    record.source_label, record.model
                )));
                Ok(1)
            }
            Err(err) => {
                sender.send_message(TextComponent::text(format!("Skin change failed: {err}")));
                Ok(0)
            }
        }
    }
}
`;

  const capeCmdRs = `use crate::config::PluginConfig;
use crate::mojang::{
    fetch_mojang_profile, is_url, merge_cape_into_record, validate_texture_url, SkinError,
};
use crate::storage::{SkinStore, TextureRecord};
use pumpkin_plugin_api::{
    command::{CommandError, CommandSender, ConsumedArgs},
    commands::CommandHandler,
    text::TextComponent,
    Server,
};

pub struct CapeCommandExecutor {
    pub config: PluginConfig,
    pub store: SkinStore,
}

impl CommandHandler for CapeCommandExecutor {
    async fn handle(
        &self,
        sender: CommandSender,
        _server: Server,
        args: ConsumedArgs,
    ) -> Result<i32, CommandError> {
        let Some(player) = sender.as_player() else {
            sender.send_message(TextComponent::text(
                "Only in-game players can run /${cfg.capeCommand}.",
            ));
            return Ok(0);
        };

        let raw_target = args
            .get_string("target")
            .unwrap_or_default()
            .trim()
            .to_string();

        if raw_target.is_empty() {
            sender.send_message(TextComponent::text(
                "Usage: /${cfg.capeCommand} <username | cape-png-url | reset>",
            ));
            return Ok(0);
        }

        let uuid = player.uuid().to_string();
        let storage_key = crate::player_storage_key(&player, &self.config);

        // Ensure we have a baseline skin record to merge the cape onto
        let current = self
            .store
            .get_player(&storage_key)
            .or_else(|| crate::read_current_texture_property(&player))
            .unwrap_or(TextureRecord {
                value: String::new(),
                signature: None,
                skin_url: None,
                cape_url: None,
                model: "classic".into(),
                source_label: "default".into(),
                updated_at_epoch: SkinStore::now_epoch(),
            });

        if raw_target.eq_ignore_ascii_case("reset") {
            match merge_cape_into_record(
                &current,
                &uuid,
                player.name(),
                None,
                format!("{} (no cape)", current.source_label),
                &self.config,
            ) {
                Ok(updated) => {
                    self.store.set_player(&storage_key, updated.clone());
                    crate::apply_texture_property(
                        &player,
                        &updated,
                        self.config.general.auto_refresh_player,
                    );
                    sender.send_message(TextComponent::text("Cape removed."));
                    return Ok(1);
                }
                Err(err) => {
                    sender.send_message(TextComponent::text(format!("Failed to clear cape: {err}")));
                    return Ok(0);
                }
            }
        }

        if let Err(wait_secs) = self
            .store
            .check_cooldown(&storage_key, self.config.general.cooldown_seconds)
        {
            sender.send_message(TextComponent::text(format!(
                "Please wait {wait_secs}s before changing your cape again."
            )));
            return Ok(0);
        }

        let resolved_cape: Result<(String, String), SkinError> = if is_url(&raw_target) {
            validate_texture_url(&raw_target, &self.config)
                .map(|url| (url.to_string(), format!("cape-url:{}", url.host_str().unwrap_or("url"))))
        } else {
            fetch_mojang_profile(&raw_target).await.and_then(|profile| {
                profile
                    .cape_url
                    .map(|url| (url, format!("mojang-cape:{raw_target}")))
                    .ok_or_else(|| SkinError::NotFound(format!("Player '{raw_target}' has no active Mojang cape")))
            })
        };

        match resolved_cape {
            Ok((cape_url, label)) => {
                match merge_cape_into_record(
                    &current,
                    &uuid,
                    player.name(),
                    Some(cape_url),
                    label.clone(),
                    &self.config,
                ) {
                    Ok(updated) => {
                        self.store.set_player(&storage_key, updated.clone());
                        crate::apply_texture_property(
                            &player,
                            &updated,
                            self.config.general.auto_refresh_player,
                        );
                        sender.send_message(TextComponent::text(format!(
                            "Cape updated ({label}). Note: custom/merged capes are unsigned and require allow_unsigned or a client skin loader."
                        )));
                        Ok(1)
                    }
                    Err(err) => {
                        sender.send_message(TextComponent::text(format!("Cape apply rejected: {err}")));
                        Ok(0)
                    }
                }
            }
            Err(err) => {
                sender.send_message(TextComponent::text(format!("Cape lookup failed: {err}")));
                Ok(0)
            }
        }
    }
}
`;

  const libRs = `mod commands;
mod config;
mod mojang;
mod storage;

use commands::{cape::CapeCommandExecutor, skin::SkinCommandExecutor};
use config::PluginConfig;
use pumpkin_plugin_api::{
    command::{arg::StringArgumentConsumer, Command},
    events::{EventHandler, EventPriority, EventRef, PlayerJoinEvent},
    permission::{Permission, PermissionDefault},
    Context, Player, Plugin, PluginMetadata, Server,
};
use storage::{SkinStore, TextureRecord};

const PERM_SKIN: &str = "${perm}:skin";
const PERM_CAPE: &str = "${perm}:cape";
const PERM_ADMIN: &str = "${perm}:admin";

pub struct PumpkinSkinsPlugin {
    config: PluginConfig,
    store: SkinStore,
}

struct RestoreOnJoinHandler {
    config: PluginConfig,
    store: SkinStore,
}

impl EventHandler<PlayerJoinEvent> for RestoreOnJoinHandler {
    async fn handle(&self, _server: Server, event: EventRef<'_, PlayerJoinEvent>) {
        let player = event.player();
        let storage_key = player_storage_key(&player, &self.config);
        let auto_refresh = self.config.general.auto_refresh_player;

        // 1. Always restore any saved /skin or /cape override first (works online & offline)
        if let Some(record) = self.store.get_player(&storage_key) {
            apply_texture_property(&player, &record, auto_refresh);
            tracing::info!("Restored saved skin/cape for {}", player.name());
            return;
        }

        // 2. Cracked / offline-mode support: players join without Mojang auth or textures.
        //    Automatically fetch a signed skin matching their username when available.
        if self.config.offline_mode.enabled && self.config.offline_mode.auto_apply_mojang_on_join {
            let has_textures = player
                .gameprofile()
                .properties
                .iter()
                .any(|prop| prop.name == "textures");

            if !has_textures {
                let lower_name = player.name().to_ascii_lowercase();
                if self.store.is_negatively_cached(&lower_name) {
                    return;
                }
                let cache_key = format!("skin:{lower_name}");
                if let Some(cached) = self.store.get_cached(&cache_key) {
                    apply_texture_property(&player, &cached, auto_refresh);
                    tracing::info!("Auto-applied cached Mojang skin for offline player {}", player.name());
                    return;
                }
                match mojang::fetch_mojang_profile(player.name()).await {
                    Ok(record) => {
                        self.store.put_cached(cache_key, record.clone());
                        apply_texture_property(&player, &record, auto_refresh);
                        tracing::info!("Auto-applied Mojang skin for offline player {}", player.name());
                    }
                    Err(_) => {
                        // Cache misses (cracked-only usernames) so joins do not hit Mojang rate limits
                        self.store.mark_not_found(lower_name);
                    }
                }
            }
        }
    }
}

pub(crate) fn player_storage_key(player: &Player, config: &PluginConfig) -> String {
    match config.offline_mode.storage_key_mode {
        config::StorageKeyMode::Username => format!("name:{}", player.name().to_ascii_lowercase()),
        config::StorageKeyMode::Uuid => player.uuid().to_string(),
    }
}

impl Plugin for PumpkinSkinsPlugin {
    fn new() -> Self {
        let config = PluginConfig::load_or_create("plugins/${pkgName}/config.toml");
        let store = SkinStore::open(
            config.general.storage_path.clone(),
            config.general.cache_ttl_minutes,
            config.offline_mode.negative_cache_ttl_minutes,
            config.general.persist_across_restarts,
        );
        Self { config, store }
    }

    fn metadata(&self) -> PluginMetadata {
        PluginMetadata {
            name: "${pkgName}".into(),
            version: env!("CARGO_PKG_VERSION").into(),
            authors: vec!["${cfg.author}".into()],
            description: "SkinsRestorer-style custom skin and cape plugin for PumpkinMC".into(),
            dependencies: vec![],
            permissions: vec![],
        }
    }

    async fn on_load(&self, context: Context) -> pumpkin_plugin_api::Result<()> {
        // 1. Register permission nodes
        context.register_permission(&Permission {
            node: PERM_SKIN.to_string(),
            description: "Allows players to change their skin via /${cfg.skinCommand}".to_string(),
            default: PermissionDefault::Allow,
            children: Vec::new(),
        })?;

        context.register_permission(&Permission {
            node: PERM_CAPE.to_string(),
            description: "Allows players to change their cape via /${cfg.capeCommand}".to_string(),
            default: PermissionDefault::Allow,
            children: Vec::new(),
        })?;

        context.register_permission(&Permission {
            node: PERM_ADMIN.to_string(),
            description: "Allows administrative skin/cape overrides and cache clearing".to_string(),
            default: PermissionDefault::Op,
            children: vec![PERM_SKIN.to_string(), PERM_CAPE.to_string()],
        })?;

        // 2. Register /${cfg.skinCommand} <target> [model]
        let skin_names = vec![${toRustArray(skinAliases)}];
        let skin_cmd = Command::new(&skin_names, "Change your skin by username or image URL")
            .arg("target", StringArgumentConsumer::greedy())
            .execute(SkinCommandExecutor {
                config: self.config.clone(),
                store: self.store.clone(),
            });
        context.register_command(skin_cmd, PERM_SKIN)?;

        // 3. Register /${cfg.capeCommand} <target>
        let cape_names = vec![${toRustArray(capeAliases)}];
        let cape_cmd = Command::new(&cape_names, "Change your cape by username or PNG URL")
            .arg("target", StringArgumentConsumer::greedy())
            .execute(CapeCommandExecutor {
                config: self.config.clone(),
                store: self.store.clone(),
            });
        context.register_command(cape_cmd, PERM_CAPE)?;

        // 4. Restore saved skins & capes (and auto-fetch Mojang skins on offline servers)
        context.register_event_handler(
            RestoreOnJoinHandler {
                config: self.config.clone(),
                store: self.store.clone(),
            },
            EventPriority::Normal,
            true,
        )?;

        tracing::info!("${pkgName} loaded successfully.");
        Ok(())
    }
}

/// Replaces the player's \`GameProfile.properties["textures"]\` entry and triggers a self-refresh
/// (PlayerInfoRemove -> PlayerInfoUpdate -> Respawn / entity respawn packets).
pub(crate) fn apply_texture_property(player: &Player, record: &TextureRecord, auto_refresh: bool) {
    let mut profile = player.gameprofile();
    profile.properties.retain(|prop| prop.name != "textures");
    profile.properties.push(pumpkin_plugin_api::profile::Property {
        name: "textures".to_string(),
        value: record.value.clone(),
        signature: record.signature.clone(),
    });
    player.set_gameprofile(profile);

    if auto_refresh {
        player.refresh_profile();
    }
}

pub(crate) fn read_current_texture_property(player: &Player) -> Option<TextureRecord> {
    let prop = player
        .gameprofile()
        .properties
        .into_iter()
        .find(|p| p.name == "textures")?;

    let decoded = mojang::decode_textures_payload(&prop.value).ok()?;
    Some(TextureRecord {
        value: prop.value,
        signature: prop.signature,
        skin_url: decoded.textures.skin.as_ref().map(|s| s.url.clone()),
        cape_url: decoded.textures.cape.as_ref().map(|c| c.url.clone()),
        model: decoded
            .textures
            .skin
            .as_ref()
            .and_then(|s| s.metadata.as_ref())
            .map(|m| m.model.clone())
            .unwrap_or_else(|| "classic".into()),
        source_label: "mojang:original".into(),
        updated_at_epoch: SkinStore::now_epoch(),
    })
}

pub(crate) fn clear_player_textures(player: &Player) {
    let mut profile = player.gameprofile();
    profile.properties.retain(|prop| prop.name != "textures");
    player.set_gameprofile(profile);
    player.refresh_profile();
}

pumpkin_plugin_api::register_plugin!(PumpkinSkinsPlugin);
`;

  const commandsModRs = `pub mod cape;
pub mod skin;
`;

  const pumpkinConfigSnippet = `# Merge these sections into your PumpkinMC server's main \`config.toml\`
# so the server permits skin and cape texture properties from Mojang/MineSkin.

# Cracked / offline-mode setting (set to false ONLY if you intend offline login)
online_mode = ${cfg.offlineModeSupport ? 'false' : 'true'}

[networking.java.authentication.textures]
enabled = true
allowed_url_schemes = ["http", "https"]
allowed_url_domains = [
  ".minecraft.net",
  ".mojang.com",
  "api.mineskin.org"${cfg.allowAnyHttpsUrl ? ',\n  # Add custom domains if serving unsigned capes/skins directly:\n  "i.imgur.com"' : ''}
]

[networking.java.authentication.textures.types]
skin = true
cape = true
elytra = true
`;

  const gitignore = `# Rust / Cargo build output
/target/
Cargo.lock

# Compiled WebAssembly plugin artifacts
*.wasm
*.wat

# Runtime plugin data & secrets
plugins/
players.json
.env
.env.*
!.env.example

# Editor & OS files
.vscode/
.idea/
*.swp
*.swo
.DS_Store
Thumbs.db
`;

  const licenseMit = `MIT License

Copyright (c) 2026 ${cfg.author}

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
`;

  const buildYml = `name: Build PumpkinMC Plugin

on:
  push:
    branches: [main]
    tags: ["v*"]
  pull_request:
    branches: [main]
  workflow_dispatch:

permissions:
  contents: write

jobs:
  build-wasm:
    name: Build wasm32-wasip3 plugin
    runs-on: ubuntu-latest

    steps:
      - name: Check out repository
        uses: actions/checkout@v4

      - name: Install Rust toolchain
        uses: dtolnay/rust-toolchain@stable
        with:
          targets: wasm32-wasip3

      - name: Cache Cargo registry and target
        uses: Swatinem/rust-cache@v2

      - name: Compile release WebAssembly binary
        run: cargo build --release --target wasm32-wasip3

      - name: Upload plugin artifact
        uses: actions/upload-artifact@v4
        with:
          name: ${pkgName}-wasm
          path: |
            target/wasm32-wasip3/release/${pkgName}.wasm
            config/plugin_config.toml
            config/pumpkin_config_snippet.toml
          if-no-files-found: error

      - name: Attach artifact to GitHub Release
        if: startsWith(github.ref, 'refs/tags/v')
        uses: softprops/action-gh-release@v2
        with:
          files: |
            target/wasm32-wasip3/release/${pkgName}.wasm
            config/plugin_config.toml
            config/pumpkin_config_snippet.toml
`;

  const readmeMd = `# ${pkgName}

A SkinsRestorer-style custom skin and cape plugin written in **Rust** for **PumpkinMC** (\`wasm32-wasip3\`), supporting both **online-mode** and **cracked / offline-mode (\`online_mode = false\`)** servers.

## Features

- **Custom skins** via Mojang username lookup or direct PNG image URL (signed via MineSkin v2)
- **Custom capes** via Mojang cape extraction or custom 64×32 PNG URL
- **Cracked / offline-mode support** with username-keyed persistence, automatic Mojang skin lookup on join, and negative lookup caching
- **Persistent storage** across restarts (\`players.json\`) with automatic restore on \`PlayerJoinEvent\`
- **Built-in protection**: per-player cooldowns, lookup TTL cache, domain allowlist, and SSRF guard blocking private/local IPs
- **Native WebAssembly plugin**: compiles to a single compact \`.wasm\` file with zero JVM overhead

## Commands & Permissions

| Command | Permission | Default | Description |
| --- | --- | --- | --- |
| \`/${cfg.skinCommand} <username \\| url \\| reset \\| info>\` | \`${perm}:skin\` | Allow | Change, inspect, or reset your skin |
| \`/${cfg.capeCommand} <username \\| url \\| reset>\` | \`${perm}:cape\` | Allow | Apply or clear your cape |
| Staff overrides | \`${perm}:admin\` | Op | Grants both skin and cape permission nodes |

Aliases:
- Skin: ${skinAliases.map((a) => `\`/${a}\``).join(', ')}
- Cape: ${capeAliases.map((a) => `\`/${a}\``).join(', ')}

## Why Rust instead of Java?

PumpkinMC is built in Rust and executes plugins as sandboxed WebAssembly components (\`wasm32-wasip3\`) via \`pumpkin-plugin-api\`. Writing this plugin in Rust provides:
- First-class official plugin API access (\`Command\`, \`EventHandler\`, \`register_plugin!\`)
- Zero JVM runtime or PatchBukkit bridge overhead
- Fast, compact \`.wasm\` builds with link-time optimization (\`lto = true\`)

## Build & Installation

1. Add the WebAssembly target once:
   \`\`\`bash
   rustup target add wasm32-wasip3
   \`\`\`

2. Build the release plugin binary:
   \`\`\`bash
   cargo build --release
   \`\`\`

3. Copy the compiled \`.wasm\` artifact and runtime config into your PumpkinMC server:
   \`\`\`bash
   cp target/wasm32-wasip3/release/${pkgName}.wasm /path/to/pumpkin/plugins/
   mkdir -p /path/to/pumpkin/plugins/${pkgName}
   cp config/plugin_config.toml /path/to/pumpkin/plugins/${pkgName}/config.toml
   \`\`\`

4. Merge \`config/pumpkin_config_snippet.toml\` into your PumpkinMC server's main \`config.toml\`.

5. Wire outbound HTTPS in \`src/mojang.rs\` (\`http_get\` and \`http_post_json\`) to your PumpkinMC build's \`wasi:http/outgoing-handler\` import.

6. Optional (for higher MineSkin v2 rate limits on \`/${cfg.skinCommand} <url>\`):
   Export \`${cfg.mineskinKeyEnvVar}\` on the server host before starting PumpkinMC.

## Cracked / Offline Server Support

When \`online_mode = false\`, players join without Mojang authentication or skin textures:
- **Saved overrides restore on join** using \`storage_key_mode = "${cfg.storageKeyMode}"\` so skins stay attached even if offline UUIDs change behind a proxy.
- **Auto-apply matching Mojang skin** (\`auto_apply_mojang_on_join = ${cfg.autoApplyMojangOnJoin}\`): players with no saved override automatically receive their real signed Mojang skin when their username exists on Mojang's servers.
- **Negative lookup cache** (\`${cfg.negativeCacheTtlMinutes}m\`): cracked-only usernames that do not exist on Mojang are cached silently so joins never spam rate limits.
- **Security note:** Always pair an offline-mode server with a login/authentication plugin so players cannot impersonate operator usernames.

## Mojang Signatures & Capes

Minecraft Java clients cryptographically verify Mojang's signature on the \`textures\` \`GameProfile\` property:
- \`/${cfg.skinCommand} <username>\` returns a **genuinely signed** Mojang texture property.
- \`/${cfg.skinCommand} <url>\` submits the PNG to **MineSkin v2** to obtain a genuinely signed property.
- \`/${cfg.capeCommand} <url | username>\` merges the cape URL into the JSON payload. Because changing the JSON invalidates Mojang's signature, custom or merged capes only render on clients using **CustomSkinLoader / authlib-injector** or matching proxy configurations.

## Repository Structure

\`\`\`text
.
├── .cargo/config.toml
├── .github/workflows/build.yml
├── .gitignore
├── Cargo.toml
├── LICENSE
├── README.md
├── config/
│   ├── plugin_config.toml
│   └── pumpkin_config_snippet.toml
└── src/
    ├── commands/
    │   ├── cape.rs
    │   ├── mod.rs
    │   └── skin.rs
    ├── config.rs
    ├── lib.rs
    ├── mojang.rs
    └── storage.rs
\`\`\`

## License

Released under the [MIT License](LICENSE).
`;

  return [
    {
      path: 'src/lib.rs',
      name: 'lib.rs',
      folder: 'src',
      language: 'rust',
      summary: 'Main plugin entrypoint, permissions, command trees, and PlayerJoinEvent restore hook.',
      content: libRs,
    },
    {
      path: 'src/commands/skin.rs',
      name: 'skin.rs',
      folder: 'src/commands',
      language: 'rust',
      summary: `Handles /${cfg.skinCommand} <url | username | reset | info> with cooldowns and cape preservation.`,
      content: skinCmdRs,
    },
    {
      path: 'src/commands/cape.rs',
      name: 'cape.rs',
      folder: 'src/commands',
      language: 'rust',
      summary: `Handles /${cfg.capeCommand} <url | username | reset> with Mojang cape extraction and URL validation.`,
      content: capeCmdRs,
    },
    {
      path: 'src/commands/mod.rs',
      name: 'mod.rs',
      folder: 'src/commands',
      language: 'rust',
      summary: 'Exports skin and cape command handler modules.',
      content: commandsModRs,
    },
    {
      path: 'src/mojang.rs',
      name: 'mojang.rs',
      folder: 'src',
      language: 'rust',
      summary: 'Mojang UUID/session client, MineSkin v2 signer, base64 textures codec, and SSRF guard.',
      content: mojangRs,
    },
    {
      path: 'src/storage.rs',
      name: 'storage.rs',
      folder: 'src',
      language: 'rust',
      summary: 'Thread-safe JSON persistence, lookup TTL cache, and per-player cooldown tracking.',
      content: storageRs,
    },
    {
      path: 'src/config.rs',
      name: 'config.rs',
      folder: 'src',
      language: 'rust',
      summary: 'Typed TOML configuration loader with defaults generated from your studio settings.',
      content: configRs,
    },
    {
      path: 'Cargo.toml',
      name: 'Cargo.toml',
      folder: 'root',
      language: 'toml',
      summary: 'Crate manifest configured as cdylib for PumpkinMC WebAssembly plugin loading.',
      content: cargoToml,
    },
    {
      path: '.cargo/config.toml',
      name: 'config.toml',
      folder: '.cargo',
      language: 'toml',
      summary: 'Configures the wasm32-wasip3 build target required by PumpkinMC.',
      content: cargoConfigToml,
    },
    {
      path: '.github/workflows/build.yml',
      name: 'build.yml',
      folder: '.github/workflows',
      language: 'yaml',
      summary: 'GitHub Actions workflow to build the .wasm plugin and attach release artifacts.',
      content: buildYml,
    },
    {
      path: `config/plugin_config.toml`,
      name: 'plugin_config.toml',
      folder: 'config',
      language: 'toml',
      summary: `Generated runtime config to place at plugins/${pkgName}/config.toml.`,
      content: pluginConfigToml,
    },
    {
      path: 'config/pumpkin_config_snippet.toml',
      name: 'pumpkin_config_snippet.toml',
      folder: 'config',
      language: 'toml',
      summary: 'Snippet to enable skin/cape/elytra texture domains in PumpkinMC config.toml.',
      content: pumpkinConfigSnippet,
    },
    {
      path: '.gitignore',
      name: '.gitignore',
      folder: 'root',
      language: 'text',
      summary: 'Ignores Cargo target output, compiled .wasm artifacts, runtime data, and secrets.',
      content: gitignore,
    },
    {
      path: 'LICENSE',
      name: 'LICENSE',
      folder: 'root',
      language: 'text',
      summary: 'MIT License attributed to the configured plugin author.',
      content: licenseMit,
    },
    {
      path: 'README.md',
      name: 'README.md',
      folder: 'root',
      language: 'markdown',
      summary: 'GitHub-ready documentation with build steps, commands, offline mode, and signature notes.',
      content: readmeMd,
    },
  ];
}
