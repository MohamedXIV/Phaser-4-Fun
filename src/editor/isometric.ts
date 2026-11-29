import type { IsoTileCell, IsoTileTypeId, SceneDocument, SceneSettings } from './types';

export interface IsoTileDef {
  id: IsoTileTypeId;
  name: string;
  gid: number;
  solid: boolean;
  heightRatio: number; // multiplier on elevationStep for visual extrusion
  topColor: string;
  topAccent: string;
  leftColor: string;
  rightColor: string;
  strokeColor: string;
}

export const ISO_TILE_PALETTE: IsoTileDef[] = [
  {
    id: 'moss_stone',
    name: 'Mossy Stone',
    gid: 1,
    solid: true,
    heightRatio: 1.0,
    topColor: '#3f7d4d',
    topAccent: '#58a666',
    leftColor: '#565c66',
    rightColor: '#3b4048',
    strokeColor: '#1e2228',
  },
  {
    id: 'temple_floor',
    name: 'Temple Slab',
    gid: 2,
    solid: false,
    heightRatio: 0.25,
    topColor: '#8d8779',
    topAccent: '#aba494',
    leftColor: '#666156',
    rightColor: '#4c4840',
    strokeColor: '#2b2824',
  },
  {
    id: 'sandstone_wall',
    name: 'Sandstone Wall',
    gid: 3,
    solid: true,
    heightRatio: 1.3,
    topColor: '#d4a36a',
    topAccent: '#e6ba83',
    leftColor: '#b07f4a',
    rightColor: '#855c33',
    strokeColor: '#4a3118',
  },
  {
    id: 'grass_block',
    name: 'Terrace Grass',
    gid: 4,
    solid: true,
    heightRatio: 0.9,
    topColor: '#4d9a54',
    topAccent: '#6dc26f',
    leftColor: '#7a583b',
    rightColor: '#5a3e28',
    strokeColor: '#2d1e13',
  },
  {
    id: 'water',
    name: 'Canal Water',
    gid: 5,
    solid: true,
    heightRatio: 0.16,
    topColor: '#0284c7',
    topAccent: '#38bdf8',
    leftColor: '#0369a1',
    rightColor: '#075985',
    strokeColor: '#0c4a6e',
  },
  {
    id: 'energy_conduit',
    name: 'Rune Conduit',
    gid: 6,
    solid: false,
    heightRatio: 0.28,
    topColor: '#1e3a5f',
    topAccent: '#38bdf8',
    leftColor: '#162c48',
    rightColor: '#0f1f34',
    strokeColor: '#38bdf8',
  },
  {
    id: 'wood_bridge',
    name: 'Timber Bridge',
    gid: 7,
    solid: false,
    heightRatio: 0.22,
    topColor: '#a66b38',
    topAccent: '#c4844a',
    leftColor: '#7a4b25',
    rightColor: '#5c3618',
    strokeColor: '#331d0c',
  },
  {
    id: 'pillar',
    name: 'Obelisk Pillar',
    gid: 8,
    solid: true,
    heightRatio: 1.9,
    topColor: '#94a3b8',
    topAccent: '#cbd5e1',
    leftColor: '#64748b',
    rightColor: '#475569',
    strokeColor: '#1e293b',
  },
];

export const ISO_TILE_MAP = new Map<IsoTileTypeId, IsoTileDef>(
  ISO_TILE_PALETTE.map((t) => [t.id, t])
);

export function isoKey(ix: number, iy: number, iz: number): string {
  return `${ix},${iy},${iz}`;
}

export function getIsoMetrics(settings: SceneSettings) {
  const tileW = settings.isoTileWidth ?? 64;
  const tileH = settings.isoTileHeight ?? 32;
  const elevStep = settings.isoElevationStep ?? 24;
  const cols = settings.isoCols ?? 14;
  const rows = settings.isoRows ?? 14;
  const originX = Math.round(settings.borderWidth / 2);
  const originY = Math.round(settings.borderHeight * 0.22);
  return { tileW, tileH, elevStep, cols, rows, originX, originY };
}

/**
 * Projects discrete or fractional isometric grid coordinates (ix, iy, iz)
 * into 2D scene screen coordinates (top-diamond center of the cell).
 */
export function isoToScreen(
  ix: number,
  iy: number,
  iz: number,
  settings: SceneSettings
): { x: number; y: number } {
  const { tileW, tileH, elevStep, originX, originY } = getIsoMetrics(settings);
  const x = originX + (ix - iy) * (tileW / 2);
  const y = originY + (ix + iy) * (tileH / 2) - iz * elevStep;
  return { x, y };
}

/**
 * Exact inverse of isoToScreen at a specific elevation floor iz.
 */
export function screenToIso(
  sx: number,
  sy: number,
  iz: number,
  settings: SceneSettings
): { ix: number; iy: number; rawX: number; rawY: number } {
  const { tileW, tileH, elevStep, originX, originY } = getIsoMetrics(settings);
  const dx = sx - originX;
  const dy = sy + iz * elevStep - originY;
  const halfW = tileW / 2;
  const halfH = tileH / 2;
  const rawX = (dx / halfW + dy / halfH) / 2;
  const rawY = (dy / halfH - dx / halfW) / 2;
  return {
    ix: Math.round(rawX),
    iy: Math.round(rawY),
    rawX,
    rawY,
  };
}

/**
 * Painter's algorithm depth key for seamless interleaving of isometric tiles and Game Objects.
 */
export function computeIsoDepth(ix: number, iy: number, iz: number, entityBias = 0): number {
  return Math.round((ix + iy) * 100 + iz * 10 + entityBias);
}

export function paintIsoTile(
  tiles: Record<string, IsoTileCell>,
  ix: number,
  iy: number,
  iz: number,
  tileId: IsoTileTypeId
): Record<string, IsoTileCell> {
  const def = ISO_TILE_MAP.get(tileId);
  const key = isoKey(ix, iy, iz);
  return {
    ...tiles,
    [key]: {
      ix,
      iy,
      iz,
      tileId,
      solid: def?.solid ?? true,
    },
  };
}

export function eraseIsoTile(
  tiles: Record<string, IsoTileCell>,
  ix: number,
  iy: number,
  iz: number
): Record<string, IsoTileCell> {
  const key = isoKey(ix, iy, iz);
  if (!(key in tiles)) return tiles;
  const next = { ...tiles };
  delete next[key];
  return next;
}

export function floodFillIsoTiles(
  tiles: Record<string, IsoTileCell>,
  startX: number,
  startY: number,
  iz: number,
  tileId: IsoTileTypeId,
  cols: number,
  rows: number
): Record<string, IsoTileCell> {
  if (startX < 0 || startX >= cols || startY < 0 || startY >= rows) return tiles;
  const targetTileId = tiles[isoKey(startX, startY, iz)]?.tileId ?? null;
  if (targetTileId === tileId) return tiles;

  const def = ISO_TILE_MAP.get(tileId);
  const next = { ...tiles };
  const visited = new Set<string>();
  const queue: [number, number][] = [[startX, startY]];

  while (queue.length > 0) {
    const [cx, cy] = queue.shift()!;
    const k = isoKey(cx, cy, iz);
    if (visited.has(k)) continue;
    visited.add(k);

    const currId = tiles[k]?.tileId ?? null;
    if (currId !== targetTileId) continue;

    next[k] = {
      ix: cx,
      iy: cy,
      iz,
      tileId,
      solid: def?.solid ?? true,
    };

    const neighbors: [number, number][] = [
      [cx + 1, cy],
      [cx - 1, cy],
      [cx, cy + 1],
      [cx, cy - 1],
    ];
    for (const [nx, ny] of neighbors) {
      if (nx >= 0 && nx < cols && ny >= 0 && ny < rows && !visited.has(isoKey(nx, ny, iz))) {
        queue.push([nx, ny]);
      }
    }
  }
  return next;
}

/**
 * Draws a crisp extruded 2.5D isometric prism tile on Canvas 2D.
 */
export function drawIsoPrismTile(
  ctx: CanvasRenderingContext2D,
  cell: IsoTileCell,
  settings: SceneSettings,
  alpha = 1
): void {
  const def = ISO_TILE_MAP.get(cell.tileId) ?? ISO_TILE_PALETTE[0];
  const { tileW, tileH, elevStep } = getIsoMetrics(settings);
  const { x, y } = isoToScreen(cell.ix, cell.iy, cell.iz, settings);

  const hw = tileW / 2;
  const hh = tileH / 2;
  const bodyH = Math.max(4, elevStep * def.heightRatio);

  // Top diamond sits raised by bodyH so taller blocks/pillars rise upward cleanly
  const topY = y - (bodyH - elevStep * 0.25);

  ctx.save();
  ctx.globalAlpha *= alpha;

  // Left extruded face
  ctx.beginPath();
  ctx.moveTo(x - hw, topY);
  ctx.lineTo(x, topY + hh);
  ctx.lineTo(x, topY + hh + bodyH);
  ctx.lineTo(x - hw, topY + bodyH);
  ctx.closePath();
  ctx.fillStyle = def.leftColor;
  ctx.fill();
  ctx.strokeStyle = def.strokeColor;
  ctx.lineWidth = 1;
  ctx.stroke();

  // Right extruded face
  ctx.beginPath();
  ctx.moveTo(x + hw, topY);
  ctx.lineTo(x, topY + hh);
  ctx.lineTo(x, topY + hh + bodyH);
  ctx.lineTo(x + hw, topY + bodyH);
  ctx.closePath();
  ctx.fillStyle = def.rightColor;
  ctx.fill();
  ctx.stroke();

  // Top diamond face
  ctx.beginPath();
  ctx.moveTo(x, topY - hh);
  ctx.lineTo(x + hw, topY);
  ctx.lineTo(x, topY + hh);
  ctx.lineTo(x - hw, topY);
  ctx.closePath();
  ctx.fillStyle = def.topColor;
  ctx.fill();
  ctx.stroke();

  // Subtle inner diamond highlight / rune accent
  ctx.beginPath();
  ctx.moveTo(x, topY - hh * 0.62);
  ctx.lineTo(x + hw * 0.62, topY);
  ctx.lineTo(x, topY + hh * 0.62);
  ctx.lineTo(x - hw * 0.62, topY);
  ctx.closePath();
  if (cell.tileId === 'energy_conduit' || cell.tileId === 'water') {
    ctx.strokeStyle = def.topAccent;
    ctx.lineWidth = 1.5;
    ctx.stroke();
  } else {
    ctx.fillStyle = def.topAccent;
    ctx.globalAlpha *= 0.28;
    ctx.fill();
  }

  ctx.restore();
}

/**
 * Exports the Isometric scene into standard Tiled JSON (.tmj) compatible with Phaser's load.tilemapTiledJSON().
 */
export function serializeTiledIsoJSON(scene: SceneDocument): string {
  const { tileW, tileH, cols, rows } = getIsoMetrics(scene.settings);
  const tiles = scene.isoTiles ?? {};

  const elevSet = new Set<number>([0]);
  for (const cell of Object.values(tiles)) {
    elevSet.add(cell.iz);
  }
  const elevations = Array.from(elevSet).sort((a, b) => a - b);

  const layers: Record<string, unknown>[] = elevations.map((z, idx) => {
    const data = new Array<number>(cols * rows).fill(0);
    for (const cell of Object.values(tiles)) {
      if (cell.iz !== z) continue;
      if (cell.ix >= 0 && cell.ix < cols && cell.iy >= 0 && cell.iy < rows) {
        const def = ISO_TILE_MAP.get(cell.tileId);
        data[cell.iy * cols + cell.ix] = def?.gid ?? 1;
      }
    }
    return {
      id: idx + 1,
      name: `Elevation_Z${z}`,
      type: 'tilelayer',
      visible: !(scene.hiddenElevations ?? []).includes(z),
      opacity: 1,
      width: cols,
      height: rows,
      x: 0,
      y: 0,
      offsety: -z * (scene.settings.isoElevationStep ?? 24),
      data,
    };
  });

  layers.push({
    id: elevations.length + 1,
    name: 'GameObjects',
    type: 'objectgroup',
    visible: true,
    opacity: 1,
    objects: scene.objects.map((obj, idx) => ({
      id: idx + 1,
      name: obj.label,
      type: obj.type,
      x: obj.x,
      y: obj.y,
      width: obj.width,
      height: obj.height,
      properties: obj.isoCoords
        ? [
            { name: 'isoX', type: 'int', value: obj.isoCoords.ix },
            { name: 'isoY', type: 'int', value: obj.isoCoords.iy },
            { name: 'isoZ', type: 'int', value: obj.isoCoords.iz },
          ]
        : [],
    })),
  });

  return JSON.stringify(
    {
      compressionlevel: -1,
      height: rows,
      width: cols,
      infinite: false,
      orientation: 'isometric',
      renderorder: 'right-down',
      tiledversion: '1.11.0',
      tileheight: tileH,
      tilewidth: tileW,
      type: 'map',
      version: '1.10',
      tilesets: [
        {
          firstgid: 1,
          name: 'iso_palette',
          tilewidth: tileW,
          tileheight: tileH,
          tilecount: ISO_TILE_PALETTE.length,
          columns: ISO_TILE_PALETTE.length,
          tiles: ISO_TILE_PALETTE.map((t) => ({
            id: t.gid - 1,
            type: t.id,
            properties: [{ name: 'solid', type: 'bool', value: t.solid }],
          })),
        },
      ],
      layers,
    },
    null,
    2
  );
}
