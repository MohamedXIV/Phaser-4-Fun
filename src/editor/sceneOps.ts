import type {
  ArcadeBodyConfig,
  Phaser4Filter,
  Phaser4FilterType,
  PhaserObjectType,
  SceneDocument,
  SceneGameObject,
} from './types';
import {
  getObjectWorldBounds,
  getObjectWorldPose,
  identityMat,
  worldPoseToLocal,
} from './transformMath';

let idCounter = 1000;
export function genId(prefix: string): string {
  idCounter += 1;
  return `${prefix}-${Date.now().toString(36)}-${idCounter.toString(36)}`;
}

export function snapCoordinate(value: number, gridSize: number, enabled: boolean): number {
  if (!enabled || gridSize <= 1) return Math.round(value);
  return Math.round(value / gridSize) * gridSize;
}

export function createDefaultArcadeBody(
  bodyType: 'dynamic' | 'static' = 'dynamic',
  width = 64,
  height = 64
): ArcadeBodyConfig {
  return {
    enabled: true,
    bodyType,
    isCircle: false,
    radius: Math.round(Math.min(width, height) / 2),
    width,
    height,
    offsetX: 0,
    offsetY: 0,
    velocityX: 0,
    velocityY: 0,
    gravityY: bodyType === 'dynamic' ? 900 : 0,
    bounceX: 0.1,
    bounceY: 0.1,
    immovable: bodyType === 'static',
    collideWorldBounds: bodyType === 'dynamic',
    allowGravity: bodyType === 'dynamic',
    dragX: bodyType === 'dynamic' ? 240 : 0,
    dragY: 0,
  };
}

export function createDefaultFilter(type: Phaser4FilterType): Phaser4Filter {
  const base: Phaser4Filter = {
    id: genId('flt'),
    type,
    label: `${type.charAt(0).toLowerCase()}${type.slice(1)}Filter`,
    scope: 'METHOD',
    slot: 'internal',
    active: true,
  };

  switch (type) {
    case 'Bloom':
      return { ...base, color: '#fde047', offsetX: 1, offsetY: 1, blurStrength: 1.2, strength: 1.4, steps: 4 };
    case 'Glow':
      return { ...base, color: '#38bdf8', outerStrength: 4, innerStrength: 1, knockout: false };
    case 'Blur':
      return { ...base, quality: 1, offsetX: 2, offsetY: 2, strength: 1.5, color: '#ffffff', steps: 4 };
    case 'Shadow':
      return { ...base, color: '#020617', offsetX: 4, offsetY: 8, decay: 0.12, power: 1.3, samples: 6, intensity: 0.7 };
    case 'ColorMatrix':
      return { ...base, preset: 'sepia', hue: 0, saturate: 0, brightness: 1 };
    case 'Pixelate':
      return { ...base, amount: 4 };
    case 'Vignette':
      return { ...base, slot: 'external', radius: 0.75, strength: 0.45 };
    case 'Barrel':
      return { ...base, amount: 1.15 };
    case 'Bokeh':
      return { ...base, radius: 0.5, amount: 1, contrast: 0.25 };
    case 'Displacement':
      return { ...base, textureKey: 'stone_tile', offsetX: 0.02, offsetY: 0.02 };
  }
}

export function createGameObject(
  type: PhaserObjectType,
  overrides: Partial<SceneGameObject> = {}
): SceneGameObject {
  const id = overrides.id ?? genId('obj');
  const shortNum = Math.floor(Math.random() * 90 + 10);

  const base: SceneGameObject = {
    id,
    type,
    label: overrides.label ?? `${type.charAt(0).toLowerCase()}${type.slice(1)}${shortNum}`,
    scope: 'METHOD',
    x: type === 'Layer' ? 0 : 640,
    y: type === 'Layer' ? 0 : 360,
    width: 96,
    height: 96,
    scaleX: 1,
    scaleY: 1,
    angle: 0,
    originX: 0.5,
    originY: 0.5,
    flipX: false,
    flipY: false,
    visible: true,
    alpha: 1,
    depth: 5,
    scrollFactorX: 1,
    scrollFactorY: 1,
    tint: '#ffffff',
    tintFill: false,
    blendMode: 'NORMAL',
    locked: false,
    editorVisible: true,
    filters: [],
    components: [],
  };

  if (type === 'Text') {
    Object.assign(base, {
      width: 220,
      height: 36,
      text: 'New Text',
      fontFamily: 'Plus Jakarta Sans',
      fontSize: 28,
      fontColor: '#f8fafc',
      fontStyle: 'bold',
      strokeColor: '#0f172a',
      strokeThickness: 3,
      align: 'left',
    });
  } else if (type === 'Rectangle' || type === 'Ellipse' || type === 'Triangle') {
    Object.assign(base, {
      width: 128,
      height: 96,
      fillColor: '#38bdf8',
      fillAlpha: 0.85,
      isStroked: true,
      shapeStrokeColor: '#e0f2fe',
      lineWidth: 2,
    });
  } else if (type === 'TileSprite') {
    Object.assign(base, {
      width: 256,
      height: 64,
      textureKey: 'stone_tile',
      tilePositionX: 0,
      tilePositionY: 0,
      tileScaleX: 1,
      tileScaleY: 1,
    });
  } else if (type === 'NineSlice') {
    Object.assign(base, {
      width: 240,
      height: 112,
      textureKey: 'ui_panel',
      nineSliceLeft: 18,
      nineSliceRight: 18,
      nineSliceTop: 18,
      nineSliceBottom: 18,
    });
  } else if (type === 'Container' || type === 'Layer') {
    Object.assign(base, {
      width: 200,
      height: 160,
      children: [],
    });
  } else if (type === 'ArcadeImage' || type === 'ArcadeSprite') {
    Object.assign(base, {
      width: 64,
      height: 64,
      textureKey: type === 'ArcadeSprite' ? 'hero_sheet' : 'crate_prop',
      frame: 0,
      arcadeBody: createDefaultArcadeBody('dynamic', 64, 64),
    });
  } else if (type === 'Sprite') {
    Object.assign(base, {
      width: 64,
      height: 64,
      textureKey: 'hero_sheet',
      frame: 0,
    });
  } else if (type === 'Image') {
    Object.assign(base, {
      width: 96,
      height: 96,
      textureKey: 'crate_prop',
    });
  } else if (type === 'ParticleEmitter') {
    Object.assign(base, {
      width: 80,
      height: 80,
      blendMode: 'ADD',
      particleConfig: {
        textureKey: 'star_spark',
        frequency: 90,
        lifespan: 1200,
        speedMin: 30,
        speedMax: 90,
        scaleStart: 0.6,
        scaleEnd: 0,
        alphaStart: 1,
        alphaEnd: 0,
        gravityY: -20,
        tint: '#38bdf8',
        quantity: 1,
        emitting: true,
      },
    });
  }

  return { ...base, ...overrides };
}

export function flattenObjects(objects: SceneGameObject[]): SceneGameObject[] {
  const out: SceneGameObject[] = [];
  for (const obj of objects) {
    out.push(obj);
    if (obj.children && obj.children.length > 0) {
      out.push(...flattenObjects(obj.children));
    }
  }
  return out;
}

export function findObjectById(
  objects: SceneGameObject[],
  id: string
): SceneGameObject | null {
  for (const obj of objects) {
    if (obj.id === id) return obj;
    if (obj.children) {
      const found = findObjectById(obj.children, id);
      if (found) return found;
    }
  }
  return null;
}

export function isDescendant(
  objects: SceneGameObject[],
  ancestorId: string,
  candidateChildId: string
): boolean {
  const ancestor = findObjectById(objects, ancestorId);
  if (!ancestor || !ancestor.children) return false;
  return Boolean(findObjectById(ancestor.children, candidateChildId));
}

export function findFilterById(
  objects: SceneGameObject[],
  filterId: string
): { object: SceneGameObject; filter: Phaser4Filter } | null {
  for (const obj of objects) {
    const flt = obj.filters.find((f) => f.id === filterId);
    if (flt) return { object: obj, filter: flt };
    if (obj.children) {
      const found = findFilterById(obj.children, filterId);
      if (found) return found;
    }
  }
  return null;
}

export function findParentId(
  objects: SceneGameObject[],
  targetId: string,
  parentId: string | null = null
): string | null | undefined {
  for (const obj of objects) {
    if (obj.id === targetId) return parentId;
    if (obj.children) {
      const found = findParentId(obj.children, targetId, obj.id);
      if (found !== undefined) return found;
    }
  }
  return undefined;
}

export function getWorldTransform(
  objects: SceneGameObject[],
  targetId: string
): { x: number; y: number } | null {
  const pose = getObjectWorldPose(objects, targetId);
  return pose ? { x: pose.x, y: pose.y } : null;
}

export function updateObjectInTree(
  objects: SceneGameObject[],
  id: string,
  updater: (obj: SceneGameObject) => SceneGameObject
): SceneGameObject[] {
  return objects.map((obj) => {
    if (obj.id === id) return updater(obj);
    if (obj.children) {
      return { ...obj, children: updateObjectInTree(obj.children, id, updater) };
    }
    return obj;
  });
}

export function addObjectToTree(
  objects: SceneGameObject[],
  newObj: SceneGameObject,
  parentId?: string | null
): SceneGameObject[] {
  if (!parentId) return [...objects, newObj];
  return objects.map((obj) => {
    if (obj.id === parentId) {
      return { ...obj, children: [...(obj.children ?? []), newObj] };
    }
    if (obj.children) {
      return { ...obj, children: addObjectToTree(obj.children, newObj, parentId) };
    }
    return obj;
  });
}

export function deleteObjectsFromTree(
  objects: SceneGameObject[],
  idsToDelete: Set<string>
): SceneGameObject[] {
  const result: SceneGameObject[] = [];
  for (const obj of objects) {
    if (idsToDelete.has(obj.id)) continue;
    if (obj.children) {
      result.push({ ...obj, children: deleteObjectsFromTree(obj.children, idsToDelete) });
    } else {
      result.push(obj);
    }
  }
  return result;
}

export function moveObjectInRenderList(
  objects: SceneGameObject[],
  objectId: string,
  direction: 'up' | 'down' | 'top' | 'bottom'
): SceneGameObject[] {
  const idx = objects.findIndex((o) => o.id === objectId);
  if (idx !== -1) {
    const copy = [...objects];
    const [item] = copy.splice(idx, 1);
    if (direction === 'up') {
      copy.splice(Math.min(copy.length, idx + 1), 0, item);
    } else if (direction === 'down') {
      copy.splice(Math.max(0, idx - 1), 0, item);
    } else if (direction === 'top') {
      copy.push(item);
    } else {
      copy.unshift(item);
    }
    return copy;
  }
  return objects.map((obj) =>
    obj.children
      ? { ...obj, children: moveObjectInRenderList(obj.children, objectId, direction) }
      : obj
  );
}

/**
 * Reparents objects into a Container/Layer or back to scene root (null),
 * preserving exact world position, rotation, and scale via 2D affine matrix math.
 */
export function reparentObjects(
  objects: SceneGameObject[],
  objectIds: string[],
  targetParentId: string | null
): SceneGameObject[] {
  const idSet = new Set(objectIds);
  if (targetParentId && idSet.has(targetParentId)) return objects;

  // Guard against reparenting an ancestor into one of its own descendants
  if (targetParentId) {
    for (const id of objectIds) {
      if (isDescendant(objects, id, targetParentId)) {
        return objects;
      }
    }
  }

  // Only extract top-most selected nodes so children stay inside selected Containers
  const extracted: SceneGameObject[] = [];
  const collect = (list: SceneGameObject[]) => {
    for (const o of list) {
      if (idSet.has(o.id)) {
        extracted.push(o);
      } else if (o.children) {
        collect(o.children);
      }
    }
  };
  collect(objects);
  if (extracted.length === 0) return objects;

  const targetPose = targetParentId ? getObjectWorldPose(objects, targetParentId) : null;
  const targetWorldMatrix = targetPose ? targetPose.worldMatrix : identityMat();

  const adjusted = extracted.map((o) => {
    if (o.type === 'Layer') return o;
    const ownPose = getObjectWorldPose(objects, o.id);
    if (!ownPose) return o;
    const local = worldPoseToLocal(targetWorldMatrix, {
      x: ownPose.x,
      y: ownPose.y,
      angle: ownPose.angle,
      scaleX: ownPose.scaleX,
      scaleY: ownPose.scaleY,
    });
    return {
      ...o,
      x: Math.round(local.x),
      y: Math.round(local.y),
      angle: Math.round(local.angle * 10) / 10,
      scaleX: Math.round(local.scaleX * 1000) / 1000,
      scaleY: Math.round(local.scaleY * 1000) / 1000,
    };
  });

  const extractedIds = new Set(extracted.map((e) => e.id));
  let next = deleteObjectsFromTree(objects, extractedIds);
  for (const item of adjusted) {
    next = addObjectToTree(next, item, targetParentId);
  }
  return next;
}

/**
 * Direct Outline drag-and-drop: insert sourceId before/after targetId (sharing targetId's parent),
 * or inside targetId (when targetId is a Container or Layer), preserving world pose.
 */
export function reorderObjectRelative(
  objects: SceneGameObject[],
  sourceId: string,
  targetId: string,
  position: 'before' | 'after' | 'inside'
): SceneGameObject[] {
  if (sourceId === targetId) return objects;
  if (isDescendant(objects, sourceId, targetId)) return objects;

  const sourceObj = findObjectById(objects, sourceId);
  const targetObj = findObjectById(objects, targetId);
  if (!sourceObj || !targetObj) return objects;

  if (position === 'inside') {
    if (targetObj.type !== 'Container' && targetObj.type !== 'Layer') {
      return objects;
    }
    return reparentObjects(objects, [sourceId], targetId);
  }

  const targetParentId = findParentId(objects, targetId) ?? null;
  const targetParentPose = targetParentId ? getObjectWorldPose(objects, targetParentId) : null;
  const targetParentMat = targetParentPose ? targetParentPose.worldMatrix : identityMat();

  let adjustedSource = sourceObj;
  if (sourceObj.type !== 'Layer') {
    const ownPose = getObjectWorldPose(objects, sourceId);
    if (ownPose) {
      const local = worldPoseToLocal(targetParentMat, {
        x: ownPose.x,
        y: ownPose.y,
        angle: ownPose.angle,
        scaleX: ownPose.scaleX,
        scaleY: ownPose.scaleY,
      });
      adjustedSource = {
        ...sourceObj,
        x: Math.round(local.x),
        y: Math.round(local.y),
        angle: Math.round(local.angle * 10) / 10,
        scaleX: Math.round(local.scaleX * 1000) / 1000,
        scaleY: Math.round(local.scaleY * 1000) / 1000,
      };
    }
  }

  const pruned = deleteObjectsFromTree(objects, new Set([sourceId]));

  const insertRelative = (list: SceneGameObject[]): SceneGameObject[] => {
    const idx = list.findIndex((o) => o.id === targetId);
    if (idx !== -1) {
      const copy = [...list];
      const insertAt = position === 'before' ? idx : idx + 1;
      copy.splice(insertAt, 0, adjustedSource);
      return copy;
    }
    return list.map((o) => (o.children ? { ...o, children: insertRelative(o.children) } : o));
  };

  return insertRelative(pruned);
}

/**
 * Groups selected objects into a new Phaser.GameObjects.Container (Ctrl+G),
 * centered at their world bounding box while preserving every child's exact world pose.
 */
export function packObjectsInContainer(
  objects: SceneGameObject[],
  objectIds: string[],
  containerLabel = 'containerGroup'
): { objects: SceneGameObject[]; containerId: string } {
  const idSet = new Set(objectIds);
  // Only select top-most non-Layer nodes
  const selected: SceneGameObject[] = [];
  const collect = (list: SceneGameObject[]) => {
    for (const o of list) {
      if (idSet.has(o.id) && o.type !== 'Layer') {
        selected.push(o);
      } else if (o.children) {
        collect(o.children);
      }
    }
  };
  collect(objects);

  if (selected.length === 0) {
    return { objects, containerId: '' };
  }

  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;

  const posed = selected.map((o) => {
    const pose = getObjectWorldPose(objects, o.id);
    const bounds = getObjectWorldBounds(objects, o);
    minX = Math.min(minX, bounds.minX);
    maxX = Math.max(maxX, bounds.maxX);
    minY = Math.min(minY, bounds.minY);
    maxY = Math.max(maxY, bounds.maxY);
    return {
      obj: o,
      world: pose ?? { x: o.x, y: o.y, angle: o.angle, scaleX: o.scaleX, scaleY: o.scaleY },
    };
  });

  const cx = Math.round((minX + maxX) / 2);
  const cy = Math.round((minY + maxY) / 2);

  // Place new container inside the common parent of the first selected object if any
  const firstParentId = findParentId(objects, selected[0].id) ?? null;
  const parentPose = firstParentId ? getObjectWorldPose(objects, firstParentId) : null;
  const parentMat = parentPose ? parentPose.worldMatrix : identityMat();
  const containerLocal = worldPoseToLocal(parentMat, {
    x: cx,
    y: cy,
    angle: 0,
    scaleX: 1,
    scaleY: 1,
  });

  const containerId = genId('container');
  const containerWorldMat = { a: 1, b: 0, c: 0, d: 1, tx: cx, ty: cy };

  const children: SceneGameObject[] = posed.map(({ obj, world }) => {
    const local = worldPoseToLocal(containerWorldMat, world);
    return {
      ...obj,
      x: Math.round(local.x),
      y: Math.round(local.y),
      angle: Math.round(local.angle * 10) / 10,
      scaleX: Math.round(local.scaleX * 1000) / 1000,
      scaleY: Math.round(local.scaleY * 1000) / 1000,
    };
  });

  const container = createGameObject('Container', {
    id: containerId,
    label: containerLabel,
    scope: 'CLASS',
    x: Math.round(containerLocal.x),
    y: Math.round(containerLocal.y),
    angle: Math.round(containerLocal.angle * 10) / 10,
    scaleX: Math.round(containerLocal.scaleX * 1000) / 1000,
    scaleY: Math.round(containerLocal.scaleY * 1000) / 1000,
    width: Math.max(64, Math.round(maxX - minX)),
    height: Math.max(64, Math.round(maxY - minY)),
    children,
  });

  const selectedIds = new Set(selected.map((s) => s.id));
  const pruned = deleteObjectsFromTree(objects, selectedIds);
  const next = addObjectToTree(pruned, container, firstParentId);
  return { objects: next, containerId };
}

/**
 * Ungroups a Container or Layer (Ctrl+Shift+G), promoting all its children into its parent
 * while preserving their exact world position, rotation, and scale.
 */
export function ungroupContainerOrLayer(
  objects: SceneGameObject[],
  groupId: string
): { objects: SceneGameObject[]; releasedIds: string[] } {
  const group = findObjectById(objects, groupId);
  if (!group || (group.type !== 'Container' && group.type !== 'Layer')) {
    return { objects, releasedIds: [] };
  }
  const children = group.children ?? [];
  const parentId = findParentId(objects, groupId) ?? null;
  const parentPose = parentId ? getObjectWorldPose(objects, parentId) : null;
  const parentMat = parentPose ? parentPose.worldMatrix : identityMat();

  const promoted = children.map((ch) => {
    if (ch.type === 'Layer') return ch;
    const pose = getObjectWorldPose(objects, ch.id);
    if (!pose) return ch;
    const local = worldPoseToLocal(parentMat, {
      x: pose.x,
      y: pose.y,
      angle: pose.angle,
      scaleX: pose.scaleX,
      scaleY: pose.scaleY,
    });
    return {
      ...ch,
      x: Math.round(local.x),
      y: Math.round(local.y),
      angle: Math.round(local.angle * 10) / 10,
      scaleX: Math.round(local.scaleX * 1000) / 1000,
      scaleY: Math.round(local.scaleY * 1000) / 1000,
    };
  });

  const replaceGroupWithChildren = (list: SceneGameObject[]): SceneGameObject[] => {
    const out: SceneGameObject[] = [];
    for (const o of list) {
      if (o.id === groupId) {
        out.push(...promoted);
      } else if (o.children) {
        out.push({ ...o, children: replaceGroupWithChildren(o.children) });
      } else {
        out.push(o);
      }
    }
    return out;
  };

  return {
    objects: replaceGroupWithChildren(objects),
    releasedIds: promoted.map((p) => p.id),
  };
}

/**
 * Creates a Phaser 4.2 Layer (`Phaser.GameObjects.Layer`) and optionally wraps selected objects inside it
 * while keeping their world coordinates intact (Layers use identity transform).
 */
export function createLayerWithObjects(
  objects: SceneGameObject[],
  objectIds: string[],
  layerLabel = 'sceneLayer'
): { objects: SceneGameObject[]; layerId: string } {
  const layerId = genId('layer');
  const layer = createGameObject('Layer', {
    id: layerId,
    label: layerLabel,
    scope: 'CLASS',
    x: 0,
    y: 0,
    depth: 10,
    children: [],
  });

  let next = [...objects, layer];
  const validIds = objectIds.filter((id) => {
    const obj = findObjectById(objects, id);
    return obj && obj.type !== 'Layer';
  });

  if (validIds.length > 0) {
    next = reparentObjects(next, validIds, layerId);
  }
  return { objects: next, layerId };
}

export function cloneObjectDeep(obj: SceneGameObject, offsetX = 24, offsetY = 24): SceneGameObject {
  return {
    ...obj,
    id: genId('obj'),
    label: `${obj.label}Copy`,
    x: obj.type === 'Layer' ? 0 : obj.x + offsetX,
    y: obj.type === 'Layer' ? 0 : obj.y + offsetY,
    filters: obj.filters.map((f) => ({ ...f, id: genId('flt') })),
    components: obj.components.map((c) => ({
      ...c,
      id: genId('att'),
      properties: { ...c.properties },
    })),
    arcadeBody: obj.arcadeBody ? { ...obj.arcadeBody } : undefined,
    particleConfig: obj.particleConfig ? { ...obj.particleConfig } : undefined,
    prefabProps: obj.prefabProps ? { ...obj.prefabProps } : undefined,
    isoCoords: obj.isoCoords ? { ...obj.isoCoords } : undefined,
    children: obj.children ? obj.children.map((ch) => cloneObjectDeep(ch, 0, 0)) : undefined,
  };
}

export type AlignMode = 'left' | 'centerH' | 'right' | 'top' | 'centerV' | 'bottom';

export function alignSelectedObjects(
  objects: SceneGameObject[],
  selectedIds: string[],
  mode: AlignMode,
  sceneWidth: number,
  sceneHeight: number
): SceneGameObject[] {
  if (selectedIds.length === 0) return objects;
  const idSet = new Set(selectedIds);
  const targets = flattenObjects(objects).filter((o) => idSet.has(o.id) && o.type !== 'Layer');
  if (targets.length === 0) return objects;

  const refMinX = targets.length === 1 ? 0 : Math.min(...targets.map((o) => o.x));
  const refMaxX = targets.length === 1 ? sceneWidth : Math.max(...targets.map((o) => o.x));
  const refMinY = targets.length === 1 ? 0 : Math.min(...targets.map((o) => o.y));
  const refMaxY = targets.length === 1 ? sceneHeight : Math.max(...targets.map((o) => o.y));
  const refMidX = Math.round((refMinX + refMaxX) / 2);
  const refMidY = Math.round((refMinY + refMaxY) / 2);

  let next = objects;
  for (const obj of targets) {
    next = updateObjectInTree(next, obj.id, (curr) => {
      if (mode === 'left') return { ...curr, x: Math.round(refMinX + (targets.length === 1 ? (curr.width * curr.scaleX) / 2 : 0)) };
      if (mode === 'right') return { ...curr, x: Math.round(refMaxX - (targets.length === 1 ? (curr.width * curr.scaleX) / 2 : 0)) };
      if (mode === 'centerH') return { ...curr, x: refMidX };
      if (mode === 'top') return { ...curr, y: Math.round(refMinY + (targets.length === 1 ? (curr.height * curr.scaleY) / 2 : 0)) };
      if (mode === 'bottom') return { ...curr, y: Math.round(refMaxY - (targets.length === 1 ? (curr.height * curr.scaleY) / 2 : 0)) };
      if (mode === 'centerV') return { ...curr, y: refMidY };
      return curr;
    });
  }
  return next;
}

export function addFilterToObject(
  objects: SceneGameObject[],
  objectId: string,
  filterType: Phaser4FilterType
): { objects: SceneGameObject[]; filter: Phaser4Filter } {
  const filter = createDefaultFilter(filterType);
  const next = updateObjectInTree(objects, objectId, (obj) => ({
    ...obj,
    filters: [...obj.filters, filter],
  }));
  return { objects: next, filter };
}

export function updateFilterInTree(
  objects: SceneGameObject[],
  filterId: string,
  updater: (flt: Phaser4Filter) => Phaser4Filter
): SceneGameObject[] {
  return objects.map((obj) => ({
    ...obj,
    filters: obj.filters.map((f) => (f.id === filterId ? updater(f) : f)),
    children: obj.children ? updateFilterInTree(obj.children, filterId, updater) : undefined,
  }));
}

export function deleteFilterFromTree(
  objects: SceneGameObject[],
  filterId: string
): SceneGameObject[] {
  return objects.map((obj) => ({
    ...obj,
    filters: obj.filters.filter((f) => f.id !== filterId),
    children: obj.children ? deleteFilterFromTree(obj.children, filterId) : undefined,
  }));
}

export function serializePhaserSceneJSON(scene: SceneDocument): string {
  const payload = {
    id: scene.id,
    sceneType: scene.isPrefab ? 'PREFAB' : 'SCENE',
    settings: {
      exportClass: scene.settings.exportClass,
      autoImport: true,
      createMethodName: scene.settings.createMethodName,
      sceneKey: scene.settings.sceneKey,
      compilerOutputLanguage: scene.settings.compilerOutputLanguage.toUpperCase(),
      borderWidth: scene.settings.borderWidth,
      borderHeight: scene.settings.borderHeight,
      snapEnabled: scene.settings.snapEnabled,
      snapWidth: scene.settings.snapWidth,
      snapHeight: scene.settings.snapHeight,
      backgroundColor: scene.settings.backgroundColor,
      projection: scene.settings.projection ?? 'orthographic',
      ...(scene.settings.projection === 'isometric'
        ? {
            isoTileWidth: scene.settings.isoTileWidth ?? 64,
            isoTileHeight: scene.settings.isoTileHeight ?? 32,
            isoElevationStep: scene.settings.isoElevationStep ?? 24,
            isoCols: scene.settings.isoCols ?? 12,
            isoRows: scene.settings.isoRows ?? 12,
          }
        : {}),
    },
    displayList: scene.objects,
    lists: scene.lists,
    ...(scene.settings.projection === 'isometric'
      ? { isoTiles: Object.values(scene.isoTiles ?? {}) }
      : {}),
    prefabProperties: scene.prefabUserProperties,
    meta: {
      app: 'Phaser 4.2 Editor',
      url: 'https://phaser.io/oss/docs/phaser-editor/',
      contentType: 'phasereditor2d.core.scene.SceneContentType',
      version: 5,
    },
  };
  return JSON.stringify(payload, null, 2);
}
