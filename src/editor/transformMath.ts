import type { PivotPreset, SceneGameObject } from './types';

export interface Mat2D {
  a: number;
  b: number;
  c: number;
  d: number;
  tx: number;
  ty: number;
}

export interface WorldPose {
  x: number;
  y: number;
  angle: number;
  scaleX: number;
  scaleY: number;
  worldMatrix: Mat2D;
  parentMatrix: Mat2D;
}

const DEG2RAD = Math.PI / 180;
const RAD2DEG = 180 / Math.PI;

export function identityMat(): Mat2D {
  return { a: 1, b: 0, c: 0, d: 1, tx: 0, ty: 0 };
}

export function composeLocalMat(
  x: number,
  y: number,
  angleDeg: number,
  scaleX: number,
  scaleY: number
): Mat2D {
  const rad = angleDeg * DEG2RAD;
  const cos = Math.cos(rad);
  const sin = Math.sin(rad);
  return {
    a: cos * scaleX,
    b: sin * scaleX,
    c: -sin * scaleY,
    d: cos * scaleY,
    tx: x,
    ty: y,
  };
}

export function multiplyMat(m1: Mat2D, m2: Mat2D): Mat2D {
  return {
    a: m1.a * m2.a + m1.c * m2.b,
    b: m1.b * m2.a + m1.d * m2.b,
    c: m1.a * m2.c + m1.c * m2.d,
    d: m1.b * m2.c + m1.d * m2.d,
    tx: m1.a * m2.tx + m1.c * m2.ty + m1.tx,
    ty: m1.b * m2.tx + m1.d * m2.ty + m1.ty,
  };
}

export function invertMat(m: Mat2D): Mat2D {
  const det = m.a * m.d - m.b * m.c;
  if (Math.abs(det) < 1e-8) return identityMat();
  const invDet = 1 / det;
  return {
    a: m.d * invDet,
    b: -m.b * invDet,
    c: -m.c * invDet,
    d: m.a * invDet,
    tx: (m.c * m.ty - m.d * m.tx) * invDet,
    ty: (m.b * m.tx - m.a * m.ty) * invDet,
  };
}

export function applyMatToPoint(m: Mat2D, x: number, y: number): { x: number; y: number } {
  return {
    x: m.a * x + m.c * y + m.tx,
    y: m.b * x + m.d * y + m.ty,
  };
}

export function decomposeMat(m: Mat2D): {
  x: number;
  y: number;
  angle: number;
  scaleX: number;
  scaleY: number;
} {
  const scaleX = Math.hypot(m.a, m.b) || 1;
  const det = m.a * m.d - m.b * m.c;
  const scaleY = (det < 0 ? -1 : 1) * (Math.hypot(m.c, m.d) || 1);
  const angle = Math.atan2(m.b, m.a) * RAD2DEG;
  return {
    x: m.tx,
    y: m.ty,
    angle,
    scaleX,
    scaleY,
  };
}

/**
 * Recursively computes an object's world pose & matrix.
 * Matches Phaser 4.2 runtime semantics:
 *  - Container parents propagate full 2D affine transforms (position, rotation, scale) to children.
 *  - Layer parents do NOT transform child coordinates (identity matrix pass-through).
 */
export function getObjectWorldPose(
  objects: SceneGameObject[],
  targetId: string,
  parentMatrix: Mat2D = identityMat()
): WorldPose | null {
  for (const obj of objects) {
    const localMat =
      obj.type === 'Layer'
        ? identityMat()
        : composeLocalMat(obj.x, obj.y, obj.angle, obj.scaleX, obj.scaleY);
    const worldMatrix = multiplyMat(parentMatrix, localMat);
    if (obj.id === targetId) {
      const dec = decomposeMat(worldMatrix);
      return {
        ...dec,
        worldMatrix,
        parentMatrix,
      };
    }
    if (obj.children && obj.children.length > 0) {
      const found = getObjectWorldPose(obj.children, targetId, worldMatrix);
      if (found) return found;
    }
  }
  return null;
}

export function worldPoseToLocal(
  parentWorldMatrix: Mat2D,
  world: { x: number; y: number; angle: number; scaleX: number; scaleY: number }
): { x: number; y: number; angle: number; scaleX: number; scaleY: number } {
  const worldMat = composeLocalMat(world.x, world.y, world.angle, world.scaleX, world.scaleY);
  const localMat = multiplyMat(invertMat(parentWorldMatrix), worldMat);
  const dec = decomposeMat(localMat);
  return {
    x: Math.round(dec.x * 100) / 100,
    y: Math.round(dec.y * 100) / 100,
    angle: Math.round(dec.angle * 100) / 100,
    scaleX: Math.round(dec.scaleX * 1000) / 1000,
    scaleY: Math.round(dec.scaleY * 1000) / 1000,
  };
}

export function getObjectWorldBounds(
  objects: SceneGameObject[],
  obj: SceneGameObject
): { minX: number; maxX: number; minY: number; maxY: number } {
  const pose = getObjectWorldPose(objects, obj.id);
  const m = pose ? pose.worldMatrix : composeLocalMat(obj.x, obj.y, obj.angle, obj.scaleX, obj.scaleY);
  const ox = -obj.width * obj.originX;
  const oy = -obj.height * obj.originY;
  const pts = [
    applyMatToPoint(m, ox, oy),
    applyMatToPoint(m, ox + obj.width, oy),
    applyMatToPoint(m, ox + obj.width, oy + obj.height),
    applyMatToPoint(m, ox, oy + obj.height),
  ];
  return {
    minX: Math.min(...pts.map((p) => p.x)),
    maxX: Math.max(...pts.map((p) => p.x)),
    minY: Math.min(...pts.map((p) => p.y)),
    maxY: Math.max(...pts.map((p) => p.y)),
  };
}

export function computeSelectionPivot(
  objects: SceneGameObject[],
  selectedIds: string[],
  preset: PivotPreset,
  customPivot?: { x: number; y: number }
): { x: number; y: number } {
  if (preset === 'custom' && customPivot) {
    return { x: Math.round(customPivot.x), y: Math.round(customPivot.y) };
  }
  if (preset === 'origin') {
    return { x: 0, y: 0 };
  }
  if (selectedIds.length === 0) {
    return { x: 0, y: 0 };
  }

  if (preset === 'active') {
    const activeId = selectedIds[selectedIds.length - 1];
    const pose = getObjectWorldPose(objects, activeId);
    if (pose) return { x: Math.round(pose.x), y: Math.round(pose.y) };
  }

  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;

  const walk = (list: SceneGameObject[]) => {
    for (const o of list) {
      if (selectedIds.includes(o.id) && o.type !== 'Layer') {
        const b = getObjectWorldBounds(objects, o);
        minX = Math.min(minX, b.minX);
        maxX = Math.max(maxX, b.maxX);
        minY = Math.min(minY, b.minY);
        maxY = Math.max(maxY, b.maxY);
      }
      if (o.children) walk(o.children);
    }
  };
  walk(objects);

  if (!Number.isFinite(minX)) {
    const first = getObjectWorldPose(objects, selectedIds[0]);
    return first ? { x: Math.round(first.x), y: Math.round(first.y) } : { x: 0, y: 0 };
  }

  switch (preset) {
    case 'topLeft':
      return { x: Math.round(minX), y: Math.round(minY) };
    case 'topRight':
      return { x: Math.round(maxX), y: Math.round(minY) };
    case 'bottomLeft':
      return { x: Math.round(minX), y: Math.round(maxY) };
    case 'bottomRight':
      return { x: Math.round(maxX), y: Math.round(maxY) };
    case 'center':
    default:
      return { x: Math.round((minX + maxX) / 2), y: Math.round((minY + maxY) / 2) };
  }
}

export interface InitialTransformSnapshot {
  id: string;
  worldX: number;
  worldY: number;
  worldAngle: number;
  worldScaleX: number;
  worldScaleY: number;
  parentMatrix: Mat2D;
}

export function captureTransformSnapshots(
  objects: SceneGameObject[],
  selectedIds: string[]
): InitialTransformSnapshot[] {
  // Filter out descendants whose ancestor is also selected (avoids double-transforming children)
  const selectedSet = new Set(selectedIds);
  const effectiveIds: string[] = [];

  const collectTopSelected = (list: SceneGameObject[], ancestorSelected: boolean) => {
    for (const o of list) {
      const isSel = selectedSet.has(o.id);
      if (isSel && !ancestorSelected && o.type !== 'Layer') {
        effectiveIds.push(o.id);
      }
      if (o.children) {
        collectTopSelected(o.children, ancestorSelected || (isSel && o.type === 'Container'));
      }
    }
  };
  collectTopSelected(objects, false);

  const snaps: InitialTransformSnapshot[] = [];
  for (const id of effectiveIds) {
    const pose = getObjectWorldPose(objects, id);
    if (!pose) continue;
    snaps.push({
      id,
      worldX: pose.x,
      worldY: pose.y,
      worldAngle: pose.angle,
      worldScaleX: pose.scaleX,
      worldScaleY: pose.scaleY,
      parentMatrix: pose.parentMatrix,
    });
  }
  return snaps;
}

/**
 * Blender / Maya style group rotation around an arbitrary world pivot (pivotX, pivotY).
 */
export function computeRotatedLocalTransforms(
  snapshots: InitialTransformSnapshot[],
  pivotX: number,
  pivotY: number,
  deltaAngleDeg: number
): Map<string, { x: number; y: number; angle: number }> {
  const rad = deltaAngleDeg * DEG2RAD;
  const cos = Math.cos(rad);
  const sin = Math.sin(rad);
  const result = new Map<string, { x: number; y: number; angle: number }>();

  for (const snap of snapshots) {
    const dx = snap.worldX - pivotX;
    const dy = snap.worldY - pivotY;
    const nextWorldX = pivotX + dx * cos - dy * sin;
    const nextWorldY = pivotY + dx * sin + dy * cos;
    const nextWorldAngle = snap.worldAngle + deltaAngleDeg;

    const local = worldPoseToLocal(snap.parentMatrix, {
      x: nextWorldX,
      y: nextWorldY,
      angle: nextWorldAngle,
      scaleX: snap.worldScaleX,
      scaleY: snap.worldScaleY,
    });
    result.set(snap.id, {
      x: Math.round(local.x),
      y: Math.round(local.y),
      angle: Math.round(local.angle * 10) / 10,
    });
  }
  return result;
}

/**
 * Blender / Maya style group scaling around an arbitrary world pivot (pivotX, pivotY).
 */
export function computeScaledLocalTransforms(
  snapshots: InitialTransformSnapshot[],
  pivotX: number,
  pivotY: number,
  factorX: number,
  factorY: number
): Map<string, { x: number; y: number; scaleX: number; scaleY: number }> {
  const clampedFX = Math.max(0.05, Math.min(20, factorX));
  const clampedFY = Math.max(0.05, Math.min(20, factorY));
  const result = new Map<string, { x: number; y: number; scaleX: number; scaleY: number }>();

  for (const snap of snapshots) {
    const nextWorldX = pivotX + (snap.worldX - pivotX) * clampedFX;
    const nextWorldY = pivotY + (snap.worldY - pivotY) * clampedFY;
    const nextWorldScaleX = snap.worldScaleX * clampedFX;
    const nextWorldScaleY = snap.worldScaleY * clampedFY;

    const local = worldPoseToLocal(snap.parentMatrix, {
      x: nextWorldX,
      y: nextWorldY,
      angle: snap.worldAngle,
      scaleX: nextWorldScaleX,
      scaleY: nextWorldScaleY,
    });
    result.set(snap.id, {
      x: Math.round(local.x),
      y: Math.round(local.y),
      scaleX: Math.round(local.scaleX * 100) / 100,
      scaleY: Math.round(local.scaleY * 100) / 100,
    });
  }
  return result;
}

export interface MarqueeRect {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
}

export type MarqueeMatchMode = 'intersect' | 'contain';
export type MarqueeMergeMode = 'replace' | 'add' | 'toggle';

/**
 * Finds all selectable Game Objects matched by a rectangular world-space marquee.
 * Uses full recursive 2D affine world bounds so children of rotated/scaled Containers
 * and world-space Layers match accurately.
 *
 * In 'intersect' mode, an object whose world AABB completely encloses the marquee
 * (e.g., an unlocked full-canvas sky backdrop) is skipped unless the marquee covers
 * at least 85% of that object's area, preventing accidental backdrop drags.
 */
export function selectObjectsInMarquee(
  objects: SceneGameObject[],
  rect: MarqueeRect,
  matchMode: MarqueeMatchMode = 'intersect'
): string[] {
  const minX = Math.min(rect.x1, rect.x2);
  const maxX = Math.max(rect.x1, rect.x2);
  const minY = Math.min(rect.y1, rect.y2);
  const maxY = Math.max(rect.y1, rect.y2);
  const marqueeArea = Math.max(1, (maxX - minX) * (maxY - minY));

  const hits: string[] = [];

  const walk = (list: SceneGameObject[], parentHidden: boolean, parentLocked: boolean) => {
    for (const obj of list) {
      const hidden = parentHidden || obj.editorVisible === false || !obj.visible;
      const locked = parentLocked || Boolean(obj.locked);
      if (hidden) continue;

      if (obj.type !== 'Layer' && obj.type !== 'Container' && !locked) {
        const b = getObjectWorldBounds(objects, obj);
        if (matchMode === 'contain') {
          if (b.minX >= minX && b.maxX <= maxX && b.minY >= minY && b.maxY <= maxY) {
            hits.push(obj.id);
          }
        } else {
          const intersects =
            b.maxX >= minX && b.minX <= maxX && b.maxY >= minY && b.minY <= maxY;
          if (intersects) {
            const completelyEnclosesMarquee =
              b.minX <= minX && b.maxX >= maxX && b.minY <= minY && b.maxY >= maxY;
            const objArea = Math.max(1, (b.maxX - b.minX) * (b.maxY - b.minY));
            if (!completelyEnclosesMarquee || marqueeArea / objArea >= 0.85) {
              hits.push(obj.id);
            }
          }
        }
      }

      if (obj.children && obj.children.length > 0) {
        walk(obj.children, hidden, locked);
      }
    }
  };

  walk(objects, false, false);
  return hits;
}

export function mergeMarqueeSelection(
  existingIds: string[],
  hitIds: string[],
  mergeMode: MarqueeMergeMode
): string[] {
  if (mergeMode === 'replace') {
    return [...hitIds];
  }
  if (mergeMode === 'add') {
    const seen = new Set(existingIds);
    const out = [...existingIds];
    for (const id of hitIds) {
      if (!seen.has(id)) {
        seen.add(id);
        out.push(id);
      }
    }
    return out;
  }
  // 'toggle': symmetric difference
  const hitSet = new Set(hitIds);
  const existingSet = new Set(existingIds);
  const out = existingIds.filter((id) => !hitSet.has(id));
  for (const id of hitIds) {
    if (!existingSet.has(id)) {
      out.push(id);
    }
  }
  return out;
}

