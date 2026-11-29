import type {
  AssetPackDocument,
  AssetPackItem,
  Phaser4Filter,
  SceneDocument,
  SceneGameObject,
  SpriteAnimation,
} from './types';
import { computeIsoDepth, drawIsoPrismTile, getIsoMetrics, isoToScreen } from './isometric';

export interface AssetLookup {
  byKey: Map<string, AssetPackItem>;
  images: Map<string, HTMLImageElement>;
}

const imageElementCache = new Map<string, HTMLImageElement>();

export function buildAssetLookup(
  pack: AssetPackDocument,
  onImageLoad?: () => void
): AssetLookup {
  const byKey = new Map<string, AssetPackItem>();
  const images = new Map<string, HTMLImageElement>();

  for (const sec of pack.sections) {
    for (const file of sec.files) {
      byKey.set(file.key, file);
      if (file.type === 'image' || file.type === 'spritesheet') {
        let img = imageElementCache.get(file.url);
        if (!img && typeof Image !== 'undefined') {
          img = new Image();
          img.crossOrigin = 'anonymous';
          img.onload = () => onImageLoad?.();
          img.src = file.url;
          imageElementCache.set(file.url, img);
        }
        if (img) {
          images.set(file.key, img);
        }
      }
    }
  }
  return { byKey, images };
}

export function buildCanvasFilterString(filters: Phaser4Filter[]): string {
  const parts: string[] = [];
  for (const f of filters) {
    if (!f.active) continue;
    switch (f.type) {
      case 'Blur':
        parts.push(`blur(${Math.max(0.5, (f.strength ?? 1.5) * 2.2)}px)`);
        break;
      case 'ColorMatrix': {
        if (f.preset === 'grayscale') parts.push('grayscale(100%)');
        else if (f.preset === 'sepia') parts.push('sepia(85%)');
        else if (f.preset === 'negative') parts.push('invert(100%)');
        else if (f.preset === 'vintage') parts.push('sepia(45%) contrast(1.1) brightness(0.95)');
        else if (f.preset === 'kodachrome') parts.push('contrast(1.25) saturate(1.35)');
        else if (f.preset === 'technicolor') parts.push('saturate(1.65) hue-rotate(-12deg)');
        else if (f.preset === 'night') parts.push('brightness(0.65) contrast(1.15) hue-rotate(190deg) saturate(0.8)');
        if (f.hue) parts.push(`hue-rotate(${f.hue}deg)`);
        if (f.brightness && f.brightness !== 1) parts.push(`brightness(${f.brightness})`);
        break;
      }
      case 'Bokeh':
        parts.push(`blur(${Math.max(0.5, (f.radius ?? 0.5) * 3)}px) contrast(${1 + (f.contrast ?? 0.25)})`);
        break;
      default:
        break;
    }
  }
  return parts.length > 0 ? parts.join(' ') : 'none';
}

function applyNativeShadowFilter(ctx: CanvasRenderingContext2D, filters: Phaser4Filter[]): void {
  for (const f of filters) {
    if (!f.active) continue;
    if (f.type === 'Glow') {
      ctx.shadowColor = f.color ?? '#38bdf8';
      ctx.shadowBlur = Math.max(4, (f.outerStrength ?? 4) * 3.5);
      ctx.shadowOffsetX = 0;
      ctx.shadowOffsetY = 0;
      return;
    }
    if (f.type === 'Bloom') {
      ctx.shadowColor = f.color ?? '#fde047';
      ctx.shadowBlur = Math.max(4, (f.blurStrength ?? 1.2) * 8);
      ctx.shadowOffsetX = 0;
      ctx.shadowOffsetY = 0;
      return;
    }
    if (f.type === 'Shadow') {
      ctx.shadowColor = f.color ?? '#020617';
      ctx.shadowBlur = Math.max(3, (f.power ?? 1) * 5);
      ctx.shadowOffsetX = f.offsetX ?? 4;
      ctx.shadowOffsetY = f.offsetY ?? 8;
      return;
    }
  }
}

export function drawNineSlice(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  dx: number,
  dy: number,
  dw: number,
  dh: number,
  left: number,
  right: number,
  top: number,
  bottom: number
): void {
  const sw = img.naturalWidth || 96;
  const sh = img.naturalHeight || 96;
  const l = Math.min(left, sw / 2, dw / 2);
  const r = Math.min(right, sw / 2, dw / 2);
  const t = Math.min(top, sh / 2, dh / 2);
  const b = Math.min(bottom, sh / 2, dh / 2);
  const scw = Math.max(1, sw - l - r);
  const sch = Math.max(1, sh - t - b);
  const dcw = Math.max(1, dw - l - r);
  const dch = Math.max(1, dh - t - b);

  // Corners
  ctx.drawImage(img, 0, 0, l, t, dx, dy, l, t);
  ctx.drawImage(img, sw - r, 0, r, t, dx + dw - r, dy, r, t);
  ctx.drawImage(img, 0, sh - b, l, b, dx, dy + dh - b, l, b);
  ctx.drawImage(img, sw - r, sh - b, r, b, dx + dw - r, dy + dh - b, r, b);
  // Edges
  ctx.drawImage(img, l, 0, scw, t, dx + l, dy, dcw, t);
  ctx.drawImage(img, l, sh - b, scw, b, dx + l, dy + dh - b, dcw, b);
  ctx.drawImage(img, 0, t, l, sch, dx, dy + t, l, dch);
  ctx.drawImage(img, sw - r, t, r, sch, dx + dw - r, dy + t, r, dch);
  // Center
  ctx.drawImage(img, l, t, scw, sch, dx + l, dy + t, dcw, dch);
}

export function drawSceneGameObject(
  ctx: CanvasRenderingContext2D,
  obj: SceneGameObject,
  lookup: AssetLookup,
  animations: SpriteAnimation[],
  elapsedSec: number,
  animateSprites: boolean,
  showPhysics: boolean
): void {
  if (obj.editorVisible === false || !obj.visible) return;

  ctx.save();
  // Phaser 4.2 Layer is a pure world-space grouping & filter container (identity transform)
  if (obj.type !== 'Layer') {
    ctx.translate(obj.x, obj.y);
    ctx.rotate((obj.angle * Math.PI) / 180);
    ctx.scale(obj.scaleX * (obj.flipX ? -1 : 1), obj.scaleY * (obj.flipY ? -1 : 1));
  }
  ctx.globalAlpha = Math.max(0, Math.min(1, ctx.globalAlpha * obj.alpha));

  if (obj.blendMode === 'ADD') ctx.globalCompositeOperation = 'lighter';
  else if (obj.blendMode === 'MULTIPLY') ctx.globalCompositeOperation = 'multiply';
  else if (obj.blendMode === 'SCREEN') ctx.globalCompositeOperation = 'screen';

  const filterStr = buildCanvasFilterString(obj.filters);
  if (filterStr !== 'none') {
    ctx.filter = filterStr;
  }
  applyNativeShadowFilter(ctx, obj.filters);

  const pixelateFlt = obj.filters.find((f) => f.active && f.type === 'Pixelate');
  if (pixelateFlt) {
    ctx.imageSmoothingEnabled = false;
  }

  const ox = -obj.width * obj.originX;
  const oy = -obj.height * obj.originY;

  if (obj.type === 'Container' || obj.type === 'Layer') {
    if (obj.children) {
      for (const ch of obj.children) {
        drawSceneGameObject(ctx, ch, lookup, animations, elapsedSec, animateSprites, showPhysics);
      }
    }
  } else if (obj.type === 'Text') {
    const fontStyle = obj.fontStyle === 'normal' || !obj.fontStyle ? '' : `${obj.fontStyle} `;
    ctx.font = `${fontStyle}${obj.fontSize ?? 24}px "${obj.fontFamily ?? 'Plus Jakarta Sans'}", sans-serif`;
    ctx.textBaseline = 'top';
    ctx.textAlign = obj.align ?? 'left';
    const textX = obj.align === 'center' ? ox + obj.width / 2 : obj.align === 'right' ? ox + obj.width : ox;
    if ((obj.strokeThickness ?? 0) > 0) {
      ctx.lineWidth = obj.strokeThickness ?? 2;
      ctx.strokeStyle = obj.strokeColor ?? '#000000';
      ctx.lineJoin = 'round';
      ctx.strokeText(obj.text ?? '', textX, oy);
    }
    ctx.fillStyle = obj.fontColor ?? '#ffffff';
    ctx.fillText(obj.text ?? '', textX, oy);
  } else if (obj.type === 'Rectangle') {
    ctx.fillStyle = obj.fillColor ?? '#38bdf8';
    ctx.save();
    ctx.globalAlpha *= obj.fillAlpha ?? 1;
    ctx.fillRect(ox, oy, obj.width, obj.height);
    ctx.restore();
    if (obj.isStroked) {
      ctx.strokeStyle = obj.shapeStrokeColor ?? '#ffffff';
      ctx.lineWidth = obj.lineWidth ?? 2;
      ctx.strokeRect(ox, oy, obj.width, obj.height);
    }
  } else if (obj.type === 'Ellipse') {
    ctx.beginPath();
    ctx.ellipse(ox + obj.width / 2, oy + obj.height / 2, obj.width / 2, obj.height / 2, 0, 0, Math.PI * 2);
    ctx.save();
    ctx.fillStyle = obj.fillColor ?? '#38bdf8';
    ctx.globalAlpha *= obj.fillAlpha ?? 1;
    ctx.fill();
    ctx.restore();
    if (obj.isStroked) {
      ctx.strokeStyle = obj.shapeStrokeColor ?? '#ffffff';
      ctx.lineWidth = obj.lineWidth ?? 2;
      ctx.stroke();
    }
  } else if (obj.type === 'Triangle') {
    ctx.beginPath();
    ctx.moveTo(ox + obj.width / 2, oy);
    ctx.lineTo(ox + obj.width, oy + obj.height);
    ctx.lineTo(ox, oy + obj.height);
    ctx.closePath();
    ctx.save();
    ctx.fillStyle = obj.fillColor ?? '#38bdf8';
    ctx.globalAlpha *= obj.fillAlpha ?? 1;
    ctx.fill();
    ctx.restore();
    if (obj.isStroked) {
      ctx.strokeStyle = obj.shapeStrokeColor ?? '#ffffff';
      ctx.lineWidth = obj.lineWidth ?? 2;
      ctx.stroke();
    }
  } else if (obj.type === 'ParticleEmitter') {
    const pc = obj.particleConfig;
    const pImg = pc ? lookup.images.get(pc.textureKey) : undefined;
    const count = 12;
    for (let i = 0; i < count; i += 1) {
      const phase = ((elapsedSec * 0.9 + i / count) % 1 + 1) % 1;
      const angle = (i * 2.39996) + elapsedSec * 0.4;
      const dist = phase * ((pc?.speedMax ?? 75) * 0.75);
      const px = Math.cos(angle) * dist;
      const py = Math.sin(angle) * dist + (pc?.gravityY ?? 0) * phase * phase * 0.4;
      const sc = (pc?.scaleStart ?? 0.6) * (1 - phase) + (pc?.scaleEnd ?? 0) * phase;
      const al = (pc?.alphaStart ?? 1) * (1 - phase) + (pc?.alphaEnd ?? 0) * phase;
      ctx.save();
      ctx.globalAlpha = Math.max(0, al);
      const sz = Math.max(4, 30 * sc);
      if (pImg && pImg.complete && pImg.naturalWidth > 0) {
        ctx.drawImage(pImg, px - sz / 2, py - sz / 2, sz, sz);
      } else {
        ctx.fillStyle = pc?.tint ?? '#7dd3fc';
        ctx.beginPath();
        ctx.arc(px, py, sz / 3, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
  } else if (obj.type === 'TileSprite') {
    const img = obj.textureKey ? lookup.images.get(obj.textureKey) : undefined;
    if (img && img.complete && img.naturalWidth > 0) {
      ctx.save();
      ctx.beginPath();
      ctx.rect(ox, oy, obj.width, obj.height);
      ctx.clip();
      const tileW = Math.max(16, 64 * (obj.tileScaleX ?? 1));
      const tileH = Math.max(16, 64 * (obj.tileScaleY ?? 1));
      const startX = ox - ((obj.tilePositionX ?? 0) % tileW);
      const startY = oy - ((obj.tilePositionY ?? 0) % tileH);
      for (let tx = startX - tileW; tx < ox + obj.width + tileW; tx += tileW) {
        for (let ty = startY - tileH; ty < oy + obj.height + tileH; ty += tileH) {
          ctx.drawImage(img, tx, ty, tileW, tileH);
        }
      }
      ctx.restore();
    } else {
      ctx.fillStyle = '#334155';
      ctx.fillRect(ox, oy, obj.width, obj.height);
    }
  } else if (obj.type === 'NineSlice') {
    const img = obj.textureKey ? lookup.images.get(obj.textureKey) : undefined;
    if (img && img.complete && img.naturalWidth > 0) {
      drawNineSlice(
        ctx,
        img,
        ox,
        oy,
        obj.width,
        obj.height,
        obj.nineSliceLeft ?? 16,
        obj.nineSliceRight ?? 16,
        obj.nineSliceTop ?? 16,
        obj.nineSliceBottom ?? 16
      );
    } else {
      ctx.fillStyle = '#1e293b';
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 2;
      ctx.fillRect(ox, oy, obj.width, obj.height);
      ctx.strokeRect(ox, oy, obj.width, obj.height);
    }
  } else {
    // Image, Sprite, ArcadeImage, ArcadeSprite, PrefabInstance
    const texKey = obj.textureKey ?? 'crate_prop';
    const asset = lookup.byKey.get(texKey);
    const img = lookup.images.get(texKey);

    if (img && img.complete && img.naturalWidth > 0) {
      if (asset?.type === 'spritesheet' && asset.frameWidth && asset.frameHeight) {
        let frameIndex = obj.frame ?? 0;
        if (animateSprites && obj.animationKey) {
          const anim = animations.find((a) => a.key === obj.animationKey);
          if (anim && anim.frames.length > 0) {
            const rawIdx = Math.floor(Math.max(0, elapsedSec) * anim.frameRate);
            const idx = ((rawIdx % anim.frames.length) + anim.frames.length) % anim.frames.length;
            frameIndex = anim.frames[idx]?.frame ?? frameIndex;
          }
        }
        const cols = Math.max(1, Math.floor(img.naturalWidth / asset.frameWidth));
        const sx = (frameIndex % cols) * asset.frameWidth;
        const sy = Math.floor(frameIndex / cols) * asset.frameHeight;
        ctx.drawImage(
          img,
          sx,
          sy,
          asset.frameWidth,
          asset.frameHeight,
          ox,
          oy,
          obj.width,
          obj.height
        );
      } else {
        ctx.drawImage(img, ox, oy, obj.width, obj.height);
      }
    } else {
      ctx.fillStyle = '#334155';
      ctx.fillRect(ox, oy, obj.width, obj.height);
      ctx.strokeStyle = '#64748b';
      ctx.strokeRect(ox, oy, obj.width, obj.height);
    }
  }

  // Vignette external filter visual overlay
  const vignette = obj.filters.find((f) => f.active && f.type === 'Vignette');
  if (vignette) {
    ctx.filter = 'none';
    const cx = ox + obj.width / 2;
    const cy = oy + obj.height / 2;
    const maxR = Math.hypot(obj.width, obj.height) * 0.55;
    const innerR = maxR * Math.max(0.1, Math.min(0.95, vignette.radius ?? 0.75));
    const grad = ctx.createRadialGradient(cx, cy, innerR * 0.65, cx, cy, maxR);
    grad.addColorStop(0, 'rgba(0,0,0,0)');
    grad.addColorStop(1, `rgba(2,6,23,${Math.min(0.9, vignette.strength ?? 0.4)})`);
    ctx.fillStyle = grad;
    ctx.fillRect(ox, oy, obj.width, obj.height);
  }

  // Arcade Physics Debug Overlay
  if (showPhysics && obj.arcadeBody?.enabled) {
    ctx.filter = 'none';
    ctx.shadowBlur = 0;
    ctx.shadowColor = 'transparent';
    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = 1;
    const ab = obj.arcadeBody;
    ctx.strokeStyle = ab.bodyType === 'static' ? '#a855f7' : '#22c55e';
    ctx.fillStyle = ab.bodyType === 'static' ? 'rgba(168,85,247,0.12)' : 'rgba(34,197,94,0.12)';
    ctx.lineWidth = 1.5 / Math.max(0.25, Math.abs(obj.scaleX));
    if (ab.isCircle) {
      ctx.beginPath();
      ctx.arc(ox + ab.offsetX + ab.radius, oy + ab.offsetY + ab.radius, ab.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    } else {
      ctx.fillRect(ox + ab.offsetX, oy + ab.offsetY, ab.width, ab.height);
      ctx.strokeRect(ox + ab.offsetX, oy + ab.offsetY, ab.width, ab.height);
    }
  }

  ctx.restore();
}

export function drawIsometricScene(
  ctx: CanvasRenderingContext2D,
  scene: SceneDocument,
  lookup: AssetLookup,
  animations: SpriteAnimation[],
  elapsedSec: number,
  animateSprites: boolean,
  showPhysics: boolean,
  activeElevation: number,
  onionSkin: boolean,
  hoverCell: { ix: number; iy: number; iz: number } | null
): void {
  const { settings } = scene;
  const { tileW, tileH, cols, rows } = getIsoMetrics(settings);
  const hw = tileW / 2;
  const hh = tileH / 2;
  const hidden = new Set(scene.hiddenElevations ?? []);

  // 1. Draw base 2:1 diamond isometric grid at activeElevation
  ctx.save();
  ctx.lineWidth = 1;
  ctx.strokeStyle = activeElevation === 0 ? 'rgba(148,163,184,0.18)' : 'rgba(56,189,248,0.22)';
  for (let ix = 0; ix <= cols; ix += 1) {
    const start = isoToScreen(ix - 0.5, -0.5, activeElevation, settings);
    const end = isoToScreen(ix - 0.5, rows - 0.5, activeElevation, settings);
    ctx.beginPath();
    ctx.moveTo(start.x, start.y);
    ctx.lineTo(end.x, end.y);
    ctx.stroke();
  }
  for (let iy = 0; iy <= rows; iy += 1) {
    const start = isoToScreen(-0.5, iy - 0.5, activeElevation, settings);
    const end = isoToScreen(cols - 0.5, iy - 0.5, activeElevation, settings);
    ctx.beginPath();
    ctx.moveTo(start.x, start.y);
    ctx.lineTo(end.x, end.y);
    ctx.stroke();
  }
  ctx.restore();

  // 2. Collect all visible tiles + top-level objects into a single painter's depth-sorted queue
  type DrawItem =
    | { kind: 'tile'; depth: number; iz: number; cell: NonNullable<SceneDocument['isoTiles']>[string] }
    | { kind: 'obj'; depth: number; iz: number; obj: SceneGameObject };

  const queue: DrawItem[] = [];
  const tiles = scene.isoTiles ?? {};
  for (const cell of Object.values(tiles)) {
    if (hidden.has(cell.iz)) continue;
    queue.push({
      kind: 'tile',
      depth: computeIsoDepth(cell.ix, cell.iy, cell.iz, 0),
      iz: cell.iz,
      cell,
    });
  }

  for (const obj of scene.objects) {
    const iz = obj.isoCoords?.iz ?? 0;
    const depth = obj.isoCoords
      ? computeIsoDepth(obj.isoCoords.ix, obj.isoCoords.iy, obj.isoCoords.iz, 5)
      : obj.depth * 100;
    queue.push({ kind: 'obj', depth, iz, obj });
  }

  queue.sort((a, b) => a.depth - b.depth);

  // 3. Render interleaved tiles & objects with optional Z-elevation Onion Skin dimming
  for (const item of queue) {
    const dimAlpha =
      onionSkin && item.iz !== activeElevation
        ? item.iz > activeElevation
          ? 0.28
          : 0.58
        : 1;

    if (item.kind === 'tile') {
      drawIsoPrismTile(ctx, item.cell, settings, dimAlpha);
    } else {
      ctx.save();
      ctx.globalAlpha *= dimAlpha;
      drawSceneGameObject(ctx, item.obj, lookup, animations, elapsedSec, animateSprites, showPhysics);
      ctx.restore();
    }
  }

  // 4. Hover cell highlight diamond on active elevation
  if (
    hoverCell &&
    hoverCell.ix >= 0 &&
    hoverCell.ix < cols &&
    hoverCell.iy >= 0 &&
    hoverCell.iy < rows
  ) {
    const pt = isoToScreen(hoverCell.ix, hoverCell.iy, hoverCell.iz, settings);
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(pt.x, pt.y - hh);
    ctx.lineTo(pt.x + hw, pt.y);
    ctx.lineTo(pt.x, pt.y + hh);
    ctx.lineTo(pt.x - hw, pt.y);
    ctx.closePath();
    ctx.fillStyle = 'rgba(56,189,248,0.22)';
    ctx.fill();
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.font = '600 11px "JetBrains Mono", monospace';
    ctx.fillStyle = '#e0f2fe';
    ctx.textAlign = 'center';
    ctx.fillText(`(${hoverCell.ix}, ${hoverCell.iy}, Z${hoverCell.iz})`, pt.x, pt.y - hh - 6);
    ctx.restore();
  }
}
