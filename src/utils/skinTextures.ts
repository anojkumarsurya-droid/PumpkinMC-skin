import type { ArmModel } from '../types/plugin';

export interface SkinPreset {
  id: string;
  username: string;
  label: string;
  model: ArmModel;
  palette: {
    skin: string;
    skinShade: string;
    hair: string;
    hairAccent: string;
    eyes: string;
    shirt: string;
    shirtAccent: string;
    pants: string;
    boots: string;
    hatAccent: string;
  };
  signed: boolean;
  textureUrl: string;
}

export interface CapePreset {
  id: string;
  username: string;
  label: string;
  primary: string;
  secondary: string;
  trim: string;
  emblem: 'pumpkin' | 'wings' | 'diamond' | 'stripe' | 'end' | 'none';
  textureUrl: string;
}

export const SKIN_PRESETS: SkinPreset[] = [
  {
    id: 'forge',
    username: 'PumpkinDev',
    label: 'Forge Master',
    model: 'classic',
    palette: {
      skin: '#e0b08d',
      skinShade: '#c6906c',
      hair: '#3a251c',
      hairAccent: '#513529',
      eyes: '#38bdf8',
      shirt: '#232833',
      shirtAccent: '#e66c2c',
      pants: '#1a1e26',
      boots: '#473026',
      hatAccent: '#e66c2c',
    },
    signed: true,
    textureUrl: 'https://textures.minecraft.net/texture/pumpkin-forge-master-64x64',
  },
  {
    id: 'nether',
    username: 'NetherGuard',
    label: 'Basalt Knight',
    model: 'classic',
    palette: {
      skin: '#8f6e5c',
      skinShade: '#6f5143',
      hair: '#1c1d21',
      hairAccent: '#30323a',
      eyes: '#f59e0b',
      shirt: '#373b44',
      shirtAccent: '#c94a38',
      pants: '#22252b',
      boots: '#16181c',
      hatAccent: '#f59e0b',
    },
    signed: true,
    textureUrl: 'https://textures.minecraft.net/texture/basalt-knight-64x64',
  },
  {
    id: 'emerald',
    username: 'SylvaRanger',
    label: 'Moss Ranger',
    model: 'slim',
    palette: {
      skin: '#edc4a6',
      skinShade: '#d3a27f',
      hair: '#5c3c24',
      hairAccent: '#785032',
      eyes: '#34d399',
      shirt: '#2c4c3b',
      shirtAccent: '#d9a441',
      pants: '#3b3228',
      boots: '#241e19',
      hatAccent: '#4ade80',
    },
    signed: true,
    textureUrl: 'https://textures.minecraft.net/texture/moss-ranger-64x64',
  },
  {
    id: 'arctic',
    username: 'FrostScout',
    label: 'Arctic Scout',
    model: 'slim',
    palette: {
      skin: '#f2d3be',
      skinShade: '#d8b095',
      hair: '#cbd5e1',
      hairAccent: '#94a3b8',
      eyes: '#2563eb',
      shirt: '#334e68',
      shirtAccent: '#e2e8f0',
      pants: '#1e293b',
      boots: '#3f3f46',
      hatAccent: '#7dd3fc',
    },
    signed: true,
    textureUrl: 'https://textures.minecraft.net/texture/arctic-scout-64x64',
  },
  {
    id: 'classic',
    username: 'CraftExplorer',
    label: 'Classic Explorer',
    model: 'classic',
    palette: {
      skin: '#c68d65',
      skinShade: '#a6704c',
      hair: '#3d2817',
      hairAccent: '#523721',
      eyes: '#4f46e5',
      shirt: '#0e8a9c',
      shirtAccent: '#14a3b8',
      pants: '#383d7a',
      boots: '#52525b',
      hatAccent: '#0e8a9c',
    },
    signed: true,
    textureUrl: 'https://textures.minecraft.net/texture/classic-explorer-64x64',
  },
];

export const CAPE_PRESETS: CapePreset[] = [
  {
    id: 'ember',
    username: 'PumpkinDev',
    label: 'Pumpkin Ember',
    primary: '#1f1715',
    secondary: '#e66c2c',
    trim: '#f5a623',
    emblem: 'pumpkin',
    textureUrl: 'https://textures.minecraft.net/texture/pumpkin-ember-cape',
  },
  {
    id: 'migrator',
    username: 'NetherGuard',
    label: 'Crimson Migrator',
    primary: '#6d1b1b',
    secondary: '#3c1010',
    trim: '#f4c542',
    emblem: 'wings',
    textureUrl: 'https://textures.minecraft.net/texture/migrator-cape-64x32',
  },
  {
    id: 'diamond',
    username: 'FrostScout',
    label: 'Glacier Crest',
    primary: '#173854',
    secondary: '#26619c',
    trim: '#bae6fd',
    emblem: 'diamond',
    textureUrl: 'https://textures.minecraft.net/texture/glacier-crest-cape',
  },
  {
    id: 'emerald',
    username: 'SylvaRanger',
    label: 'Forest Banner',
    primary: '#1c3b2b',
    secondary: '#2f6d4a',
    trim: '#a7f3d0',
    emblem: 'stripe',
    textureUrl: 'https://textures.minecraft.net/texture/forest-banner-cape',
  },
  {
    id: 'end',
    username: 'VoidWalker',
    label: 'End Obsidian',
    primary: '#191426',
    secondary: '#3a235e',
    trim: '#c084fc',
    emblem: 'end',
    textureUrl: 'https://textures.minecraft.net/texture/end-obsidian-cape',
  },
  {
    id: 'none',
    username: '',
    label: 'No Cape',
    primary: '#000000',
    secondary: '#000000',
    trim: '#000000',
    emblem: 'none',
    textureUrl: '',
  },
];

function fill(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  color: string
) {
  ctx.fillStyle = color;
  ctx.fillRect(x, y, w, h);
}

/**
 * Generates an authentic 64x64 Minecraft Java Edition skin texture on an HTMLCanvasElement.
 * Follows exact Mojang UV layout so both procedural presets and uploaded PNGs share identical UVs.
 */
export function buildProceduralSkinCanvas(preset: SkinPreset): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 64;
  const ctx = canvas.getContext('2d')!;
  const p = preset.palette;
  const armW = preset.model === 'slim' ? 3 : 4;

  // --- HEAD (0..32, 0..16) ---
  fill(ctx, 8, 0, 8, 8, p.hair); // top
  fill(ctx, 16, 0, 8, 8, p.skinShade); // bottom
  fill(ctx, 0, 8, 8, 8, p.skin); // right
  fill(ctx, 8, 8, 8, 8, p.skin); // front
  fill(ctx, 16, 8, 8, 8, p.skin); // left
  fill(ctx, 24, 8, 8, 8, p.hair); // back

  // Hair fringe and sides
  fill(ctx, 8, 8, 8, 2, p.hair);
  fill(ctx, 8, 10, 1, 1, p.hairAccent);
  fill(ctx, 15, 10, 1, 1, p.hairAccent);
  fill(ctx, 0, 8, 8, 3, p.hair);
  fill(ctx, 0, 11, 2, 2, p.hairAccent);
  fill(ctx, 16, 8, 8, 3, p.hair);
  fill(ctx, 22, 11, 2, 2, p.hairAccent);
  fill(ctx, 24, 14, 8, 2, p.hairAccent);

  // Eyes & expression
  fill(ctx, 9, 12, 2, 1, '#f8fafc');
  fill(ctx, 10, 12, 1, 1, p.eyes);
  fill(ctx, 13, 12, 2, 1, '#f8fafc');
  fill(ctx, 13, 12, 1, 1, p.eyes);
  fill(ctx, 11, 13, 2, 1, p.skinShade); // nose shade
  fill(ctx, 10, 14, 4, 1, p.skinShade); // subtle mouth

  // Subtle hat/visor accent on outer layer (32..64, 0..16)
  fill(ctx, 40, 8, 8, 1, p.hatAccent);
  fill(ctx, 32, 8, 8, 1, p.hatAccent);
  fill(ctx, 48, 8, 8, 1, p.hatAccent);
  fill(ctx, 56, 8, 8, 1, p.hatAccent);
  // Goggles / crest highlight on front hat layer
  fill(ctx, 41, 9, 2, 1, '#111827');
  fill(ctx, 45, 9, 2, 1, '#111827');
  fill(ctx, 43, 9, 2, 1, p.hatAccent);

  // --- TORSO (16..40, 16..32) ---
  fill(ctx, 20, 16, 8, 4, p.shirt); // top
  fill(ctx, 28, 16, 8, 4, p.pants); // bottom
  fill(ctx, 16, 20, 4, 12, p.shirt); // right
  fill(ctx, 20, 20, 8, 12, p.shirt); // front
  fill(ctx, 28, 20, 4, 12, p.shirt); // left
  fill(ctx, 32, 20, 8, 12, p.shirt); // back

  // Front torso collar, zipper/emblem, belt
  fill(ctx, 22, 20, 4, 2, p.skin);
  fill(ctx, 23, 22, 2, 8, p.shirtAccent);
  fill(ctx, 20, 23, 8, 1, p.shirtAccent);
  fill(ctx, 20, 29, 8, 2, '#14171c');
  fill(ctx, 23, 29, 2, 2, p.hatAccent); // belt buckle

  // Back torso accent
  fill(ctx, 34, 22, 4, 2, p.shirtAccent);
  fill(ctx, 35, 24, 2, 4, p.shirtAccent);
  fill(ctx, 32, 29, 8, 2, '#14171c');

  // --- RIGHT ARM (40..56, 16..32) ---
  fill(ctx, 44, 16, armW, 4, p.shirt);
  fill(ctx, 44 + armW, 16, armW, 4, p.skinShade);
  fill(ctx, 40, 20, 4, 12, p.shirt);
  fill(ctx, 44, 20, armW, 12, p.shirt);
  fill(ctx, 44 + armW, 20, 4, 12, p.shirt);
  fill(ctx, 48 + armW, 20, armW, 12, p.shirt);
  // Sleeve cuff & exposed hands
  fill(ctx, 40, 26, 4 + armW + 4 + armW, 1, p.shirtAccent);
  fill(ctx, 40, 28, 4 + armW + 4 + armW, 4, p.skin);

  // --- LEFT ARM (32..48, 48..64) ---
  fill(ctx, 36, 48, armW, 4, p.shirt);
  fill(ctx, 36 + armW, 48, armW, 4, p.skinShade);
  fill(ctx, 32, 52, 4, 12, p.shirt);
  fill(ctx, 36, 52, armW, 12, p.shirt);
  fill(ctx, 36 + armW, 52, 4, 12, p.shirt);
  fill(ctx, 40 + armW, 52, armW, 12, p.shirt);
  fill(ctx, 32, 58, 4 + armW + 4 + armW, 1, p.shirtAccent);
  fill(ctx, 32, 60, 4 + armW + 4 + armW, 4, p.skin);

  // --- RIGHT LEG (0..16, 16..32) ---
  fill(ctx, 4, 16, 4, 4, p.pants);
  fill(ctx, 8, 16, 4, 4, p.boots);
  fill(ctx, 0, 20, 16, 9, p.pants);
  fill(ctx, 0, 29, 16, 3, p.boots);
  fill(ctx, 4, 28, 4, 1, p.shirtAccent); // knee/boot trim

  // --- LEFT LEG (16..32, 48..64) ---
  fill(ctx, 20, 48, 4, 4, p.pants);
  fill(ctx, 24, 48, 4, 4, p.boots);
  fill(ctx, 16, 52, 16, 9, p.pants);
  fill(ctx, 16, 61, 16, 3, p.boots);
  fill(ctx, 20, 60, 4, 1, p.shirtAccent);

  // Subtle pixel dithering across torso & pants for authentic Minecraft texture richness
  ctx.fillStyle = 'rgba(255,255,255,0.06)';
  for (let x = 20; x < 28; x += 2) {
    ctx.fillRect(x, 21, 1, 1);
    ctx.fillRect(x + 1, 25, 1, 1);
  }
  ctx.fillStyle = 'rgba(0,0,0,0.08)';
  for (let x = 0; x < 16; x += 2) {
    ctx.fillRect(x, 24, 1, 2);
  }

  return canvas;
}

/**
 * Generates an authentic 64x32 Minecraft cape texture.
 * Front/outside face occupies (1,1) -> (11,17), inner face occupies (12,1) -> (22,17).
 */
export function buildProceduralCapeCanvas(preset: CapePreset): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 32;
  const ctx = canvas.getContext('2d')!;

  if (preset.emblem === 'none') {
    return canvas;
  }

  // Cape outer back face (x:1..11, y:1..17) & inner face (x:12..22, y:1..17)
  fill(ctx, 1, 0, 10, 1, preset.trim); // top edge
  fill(ctx, 11, 0, 10, 1, preset.primary); // bottom edge
  fill(ctx, 0, 1, 1, 16, preset.trim); // left edge
  fill(ctx, 11, 1, 1, 16, preset.trim); // right edge
  fill(ctx, 1, 1, 10, 16, preset.primary); // outer face
  fill(ctx, 12, 1, 10, 16, preset.secondary); // inner lining

  // Border frame on outer face
  fill(ctx, 1, 1, 10, 1, preset.trim);
  fill(ctx, 1, 16, 10, 1, preset.trim);
  fill(ctx, 1, 1, 1, 16, preset.secondary);
  fill(ctx, 10, 1, 1, 16, preset.secondary);

  if (preset.emblem === 'pumpkin') {
    // Crisp carved pumpkin crest in center
    fill(ctx, 5, 4, 2, 1, '#4ade80'); // stem
    fill(ctx, 3, 5, 6, 6, preset.secondary);
    fill(ctx, 4, 7, 1, 1, preset.trim); // left eye
    fill(ctx, 7, 7, 1, 1, preset.trim); // right eye
    fill(ctx, 4, 9, 4, 1, preset.trim); // grin
    fill(ctx, 5, 10, 2, 1, '#1f1715');
    fill(ctx, 3, 13, 6, 1, preset.trim);
  } else if (preset.emblem === 'wings') {
    // Migrator-inspired winged chevron
    fill(ctx, 3, 5, 2, 4, preset.trim);
    fill(ctx, 7, 5, 2, 4, preset.trim);
    fill(ctx, 5, 7, 2, 5, preset.trim);
    fill(ctx, 4, 12, 4, 1, preset.trim);
  } else if (preset.emblem === 'diamond') {
    // Glacier diamond emblem
    fill(ctx, 5, 4, 2, 1, preset.trim);
    fill(ctx, 4, 5, 4, 2, preset.trim);
    fill(ctx, 3, 7, 6, 2, preset.secondary);
    fill(ctx, 4, 7, 4, 2, preset.trim);
    fill(ctx, 4, 9, 4, 2, preset.trim);
    fill(ctx, 5, 11, 2, 1, preset.trim);
  } else if (preset.emblem === 'stripe') {
    // Heraldic forest banner stripes
    fill(ctx, 5, 2, 2, 13, preset.trim);
    fill(ctx, 3, 6, 6, 2, preset.trim);
  } else if (preset.emblem === 'end') {
    // Ender eye slit emblem
    fill(ctx, 3, 6, 6, 4, '#0c0a14');
    fill(ctx, 4, 7, 4, 2, preset.trim);
    fill(ctx, 5, 7, 2, 2, '#2e1065');
    fill(ctx, 5, 12, 2, 2, preset.secondary);
  }

  return canvas;
}

/**
 * Encodes a Minecraft textures JSON payload to Base64 identically to Mojang's SessionServer.
 */
export function buildBase64TexturesPayload(options: {
  uuid: string;
  username: string;
  skinUrl: string;
  model: ArmModel;
  capeUrl?: string | null;
  signed: boolean;
}) {
  const payload: Record<string, unknown> = {
    timestamp: Date.now(),
    profileId: options.uuid.replace(/-/g, ''),
    profileName: options.username,
    ...(options.signed ? { signatureRequired: true } : {}),
    textures: {
      SKIN: {
        url: options.skinUrl,
        metadata: {
          model: options.model,
        },
      },
      ...(options.capeUrl
        ? {
            CAPE: {
              url: options.capeUrl,
            },
          }
        : {}),
    },
  };

  const json = JSON.stringify(payload, null, 2);
  const compact = JSON.stringify(payload);
  const base64 = btoa(unescape(encodeURIComponent(compact)));
  return { payload, json, base64 };
}
