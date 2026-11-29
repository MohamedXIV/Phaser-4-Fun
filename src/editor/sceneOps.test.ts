import test from 'node:test';
import assert from 'node:assert/strict';
import { createDefaultProject } from './defaultProject';
import {
  addFilterToObject,
  addObjectToTree,
  alignSelectedObjects,
  createGameObject,
  createLayerWithObjects,
  deleteFilterFromTree,
  deleteObjectsFromTree,
  findFilterById,
  findObjectById,
  flattenObjects,
  moveObjectInRenderList,
  packObjectsInContainer,
  reorderObjectRelative,
  reparentObjects,
  snapCoordinate,
  ungroupContainerOrLayer,
} from './sceneOps';
import {
  captureTransformSnapshots,
  computeRotatedLocalTransforms,
  computeScaledLocalTransforms,
  computeSelectionPivot,
  getObjectWorldPose,
  mergeMarqueeSelection,
  selectObjectsInMarquee,
  worldPoseToLocal,
} from './transformMath';
import {
  computeIsoDepth,
  eraseIsoTile,
  floodFillIsoTiles,
  isoKey,
  isoToScreen,
  paintIsoTile,
  screenToIso,
  serializeTiledIsoJSON,
} from './isometric';
import { compileSceneToCode, serializeAssetPackJSON } from './compiler';
import { executeMcpTool } from './mcpServer';

test('snapCoordinate snaps cleanly when enabled and rounds when disabled', () => {
  assert.equal(snapCoordinate(39, 16, true), 32);
  assert.equal(snapCoordinate(41, 16, true), 48);
  assert.equal(snapCoordinate(41.4, 16, false), 41);
});

test('add, pack into container, ungroup, move in render list, and delete objects', () => {
  const project = createDefaultProject();
  const level1 = project.scenes.find((s) => s.id === 'scene-level1')!;
  const initialCount = flattenObjects(level1.objects).length;

  const newRect = createGameObject('Rectangle', { id: 'test-rect', label: 'testRect', x: 200, y: 200 });
  const withAdded = addObjectToTree(level1.objects, newRect);
  assert.equal(flattenObjects(withAdded).length, initialCount + 1);
  assert.equal(findObjectById(withAdded, 'test-rect')?.label, 'testRect');

  const moved = moveObjectInRenderList(withAdded, 'test-rect', 'bottom');
  assert.equal(moved[0].id, 'test-rect');

  const packed = packObjectsInContainer(moved, ['obj-coin-1', 'obj-coin-2'], 'coinGroup');
  const container = findObjectById(packed.objects, packed.containerId);
  assert.ok(container);
  assert.equal(container.type, 'Container');
  assert.equal(container.children?.length, 2);

  // Verify world positions were preserved after packing
  const coin1Pose = getObjectWorldPose(packed.objects, 'obj-coin-1');
  assert.ok(coin1Pose);
  assert.ok(Math.abs(coin1Pose.x - 320) <= 1);
  assert.ok(Math.abs(coin1Pose.y - 432) <= 1);

  // Ungroup preserves world pose and removes container
  const ungrouped = ungroupContainerOrLayer(packed.objects, packed.containerId);
  assert.equal(findObjectById(ungrouped.objects, packed.containerId), null);
  assert.equal(ungrouped.releasedIds.length, 2);
  const releasedPose = getObjectWorldPose(ungrouped.objects, 'obj-coin-1');
  assert.ok(releasedPose && Math.abs(releasedPose.x - 320) <= 1);

  const afterDelete = deleteObjectsFromTree(packed.objects, new Set([packed.containerId]));
  assert.equal(findObjectById(afterDelete, packed.containerId), null);
});

test('2D affine matrix propagation: Container transforms children, Layer passes identity', () => {
  const childA = createGameObject('Rectangle', { id: 'childA', x: 50, y: 0, angle: 0, scaleX: 1, scaleY: 1 });
  const container = createGameObject('Container', {
    id: 'cont1',
    x: 100,
    y: 100,
    angle: 90,
    scaleX: 2,
    scaleY: 2,
    children: [childA],
  });

  // 90deg clockwise rotation of (50, 0) scaled by 2 => (0, 100) + (100, 100) => (100, 200)
  const poseA = getObjectWorldPose([container], 'childA')!;
  assert.ok(Math.abs(poseA.x - 100) < 0.01);
  assert.ok(Math.abs(poseA.y - 200) < 0.01);
  assert.ok(Math.abs(poseA.angle - 90) < 0.01);
  assert.ok(Math.abs(poseA.scaleX - 2) < 0.01);

  // Layer ignores its own x/y and passes world space directly to children
  const childB = createGameObject('Rectangle', { id: 'childB', x: 350, y: 240, angle: 15 });
  const layer = createGameObject('Layer', {
    id: 'layer1',
    x: 500,
    y: 500,
    angle: 45,
    children: [childB],
  });
  const poseB = getObjectWorldPose([layer], 'childB')!;
  assert.equal(poseB.x, 350);
  assert.equal(poseB.y, 240);
  assert.ok(Math.abs(poseB.angle - 15) < 0.001);

  // Reparenting childA out of rotated/scaled container to root preserves exact world pose
  const reparented = reparentObjects([container], ['childA'], null);
  const movedChild = findObjectById(reparented, 'childA')!;
  assert.equal(movedChild.x, 100);
  assert.equal(movedChild.y, 200);
  assert.equal(movedChild.angle, 90);
  assert.equal(movedChild.scaleX, 2);

  // Cycle guard: cannot reparent container into its own descendant
  const unchanged = reparentObjects([container], ['cont1'], 'childA');
  assert.equal(unchanged.length, 1);
  assert.equal(unchanged[0].id, 'cont1');
});

test('reorderObjectRelative supports before, after, and inside drops', () => {
  const a = createGameObject('Rectangle', { id: 'a', x: 100, y: 100 });
  const b = createGameObject('Rectangle', { id: 'b', x: 200, y: 100 });
  const grp = createGameObject('Container', { id: 'grp', x: 300, y: 100, children: [] });

  const reordered = reorderObjectRelative([a, b, grp], 'b', 'a', 'before');
  assert.deepEqual(reordered.map((o) => o.id), ['b', 'a', 'grp']);

  const nested = reorderObjectRelative(reordered, 'a', 'grp', 'inside');
  assert.equal(nested.length, 2);
  const g = findObjectById(nested, 'grp')!;
  assert.equal(g.children?.length, 1);
  assert.equal(g.children?.[0].id, 'a');
  // Local x relative to grp(300, 100) should be -200
  assert.equal(g.children?.[0].x, -200);
});

test('Blender/Maya dynamic pivot rotation and scaling around arbitrary world pivot', () => {
  const a = createGameObject('Rectangle', { id: 'a', x: 200, y: 100, width: 40, height: 40 });
  const b = createGameObject('Rectangle', { id: 'b', x: 100, y: 200, width: 40, height: 40 });
  const objs = [a, b];

  const centerPivot = computeSelectionPivot(objs, ['a', 'b'], 'center');
  assert.equal(centerPivot.x, 150);
  assert.equal(centerPivot.y, 150);

  const originPivot = computeSelectionPivot(objs, ['a', 'b'], 'origin');
  assert.deepEqual(originPivot, { x: 0, y: 0 });

  // Rotate object 'a' (200, 100) by 90 degrees around custom pivot (100, 100) => (100, 200)
  const snaps = captureTransformSnapshots(objs, ['a']);
  const rotated = computeRotatedLocalTransforms(snaps, 100, 100, 90);
  assert.deepEqual(rotated.get('a'), { x: 100, y: 200, angle: 90 });

  // Scale object 'a' (200, 100) by 2x around custom pivot (100, 100) => (300, 100), scale 2
  const scaled = computeScaledLocalTransforms(snaps, 100, 100, 2, 2);
  assert.deepEqual(scaled.get('a'), { x: 300, y: 100, scaleX: 2, scaleY: 2 });

  // worldPoseToLocal round-trip check
  const local = worldPoseToLocal({ a: 1, b: 0, c: 0, d: 1, tx: 50, ty: 25 }, {
    x: 150,
    y: 75,
    angle: 30,
    scaleX: 1.5,
    scaleY: 1.5,
  });
  assert.equal(local.x, 100);
  assert.equal(local.y, 50);
});

test('Isometric projection round-trip, tile paint/erase/fill, depth sorting, and Tiled .tmj export', () => {
  const project = createDefaultProject();
  const isoScene = project.scenes.find((s) => s.id === 'scene-iso-temple')!;
  assert.ok(isoScene);
  assert.equal(isoScene.settings.projection, 'isometric');

  // Exact round-trip isoToScreen <-> screenToIso across Z elevations
  for (const [ix, iy, iz] of [
    [0, 0, 0],
    [5, 3, 0],
    [7, 9, 1],
    [11, 2, 2],
  ]) {
    const scr = isoToScreen(ix, iy, iz, isoScene.settings);
    const back = screenToIso(scr.x, scr.y, iz, isoScene.settings);
    assert.equal(back.ix, ix);
    assert.equal(back.iy, iy);
  }

  // Painter's depth ordering
  assert.ok(computeIsoDepth(2, 2, 0) < computeIsoDepth(2, 2, 1));
  assert.ok(computeIsoDepth(2, 2, 1) < computeIsoDepth(3, 2, 0));

  // Paint, erase, flood fill
  let tiles = paintIsoTile({}, 1, 1, 0, 'temple_floor');
  assert.equal(tiles[isoKey(1, 1, 0)]?.tileId, 'temple_floor');
  tiles = eraseIsoTile(tiles, 1, 1, 0);
  assert.equal(tiles[isoKey(1, 1, 0)], undefined);

  const filled = floodFillIsoTiles({}, 0, 0, 0, 'moss_stone', 3, 3);
  assert.equal(Object.keys(filled).length, 9);

  // Tiled JSON export
  const tmj = JSON.parse(serializeTiledIsoJSON(isoScene));
  assert.equal(tmj.orientation, 'isometric');
  assert.equal(tmj.tilewidth, 64);
  assert.equal(tmj.tileheight, 32);
  assert.ok(tmj.layers.some((l: { name: string }) => l.name === 'Elevation_Z0'));
  assert.ok(tmj.layers.some((l: { name: string }) => l.name === 'Elevation_Z1'));

  // Isometric scene compiles with isoToScreen & computeIsoDepth helpers
  const compiledIso = compileSceneToCode(isoScene, project, 'TypeScript');
  assert.ok(compiledIso.includes('public isoToScreen('));
  assert.ok(compiledIso.includes('public screenToIso('));
  assert.ok(compiledIso.includes('this.isoTileLayer = this.add.layer();'));
});

test('Phaser 4.2 Layers and filters attach, locate, compile, and delete cleanly', () => {
  const project = createDefaultProject();
  const level1 = project.scenes.find((s) => s.id === 'scene-level1')!;

  // Built-in portalFxLayer compiles with Phaser 4.2 Layer + enableFilters
  const baseCode = compileSceneToCode(level1, project, 'TypeScript');
  assert.ok(baseCode.includes('const portalFxLayer = this.add.layer();'));
  assert.ok(baseCode.includes('portalFxLayer.enableFilters();'));
  assert.ok(baseCode.includes('portalFxLayer.add(exitPortal);'));

  const { objects: withLayer, layerId } = createLayerWithObjects(level1.objects, ['obj-crate-1'], 'cratesLayer');
  const layerNode = findObjectById(withLayer, layerId);
  assert.equal(layerNode?.type, 'Layer');
  assert.equal(layerNode?.children?.length, 1);

  const { objects, filter } = addFilterToObject(level1.objects, 'obj-crate-1', 'Pixelate');
  const located = findFilterById(objects, filter.id);
  assert.ok(located);
  assert.equal(located.object.id, 'obj-crate-1');
  assert.equal(located.filter.type, 'Pixelate');

  const updatedScene = { ...level1, objects };
  const tsCode = compileSceneToCode(updatedScene, project, 'TypeScript');
  assert.ok(tsCode.includes('supplyCrate.enableFilters();'));
  assert.ok(tsCode.includes('supplyCrate.filters.internal.addPixelate(4)'));
  assert.ok(tsCode.includes('export default class Level1 extends Phaser.Scene'));
  assert.ok(tsCode.includes('/* START-USER-CODE */'));

  const jsCode = compileSceneToCode(updatedScene, project, 'JavaScript');
  assert.ok(!jsCode.includes('!: Phaser.'));

  const afterDel = deleteFilterFromTree(objects, filter.id);
  assert.equal(findFilterById(afterDel, filter.id), null);
});

test('alignSelectedObjects centers single and multiple objects', () => {
  const objs = [
    createGameObject('Rectangle', { id: 'a', x: 100, y: 100, width: 40, height: 40 }),
    createGameObject('Rectangle', { id: 'b', x: 300, y: 200, width: 40, height: 40 }),
  ];
  const aligned = alignSelectedObjects(objs, ['a', 'b'], 'centerH', 1280, 720);
  assert.equal(findObjectById(aligned, 'a')?.x, 200);
  assert.equal(findObjectById(aligned, 'b')?.x, 200);
});

test('MCP tools mutate live scene, create layers, group objects, paint iso tiles, and query asset packs', () => {
  let project = createDefaultProject();
  const sceneId = 'scene-level1';

  const resAdd = executeMcpTool(project, sceneId, 'scene-add-game-objects', {
    objects: [{ type: 'Text', label: 'mcpTitle', x: 640, y: 80, text: 'Phaser 4.2 Live' }],
  });
  assert.equal(resAdd.ok, true);
  project = resAdd.project;

  const sceneAfterAdd = project.scenes.find((s) => s.id === sceneId)!;
  assert.ok(findObjectById(sceneAfterAdd.objects, (resAdd.output as { added: { id: string }[] }).added[0].id));

  const resLayer = executeMcpTool(project, sceneId, 'scene-create-layer', {
    label: 'mcpFxLayer',
    targets: ['mcpTitle'],
  });
  assert.equal(resLayer.ok, true);
  project = resLayer.project;

  const resGroup = executeMcpTool(project, sceneId, 'scene-group-objects', {
    label: 'mcpCoins',
    targets: ['coinGem1', 'coinGem2'],
  });
  assert.equal(resGroup.ok, true);
  project = resGroup.project;

  const resIsoProj = executeMcpTool(project, 'scene-iso-temple', 'scene-set-projection-mode', {
    projection: 'isometric',
    tileWidth: 64,
    tileHeight: 32,
  });
  assert.equal(resIsoProj.ok, true);
  project = resIsoProj.project;

  const resPaint = executeMcpTool(project, 'scene-iso-temple', 'iso-paint-tiles', {
    tiles: [{ ix: 2, iy: 2, iz: 2, tileId: 'pillar' }],
  });
  assert.equal(resPaint.ok, true);
  project = resPaint.project;

  const resFilter = executeMcpTool(project, sceneId, 'scene-add-filter', {
    target: 'mcpTitle',
    filterType: 'Glow',
    color: '#38bdf8',
  });
  assert.equal(resFilter.ok, true);
  project = resFilter.project;

  const resPrefab = executeMcpTool(project, sceneId, 'ide-create-new-prefab-scene', {
    name: 'LaserGate',
    textureKey: 'portal_rune',
  });
  assert.equal(resPrefab.ok, true);
  project = resPrefab.project;
  assert.ok(project.scenes.some((s) => s.name === 'LaserGate' && s.isPrefab));

  const resFont = executeMcpTool(project, sceneId, 'assets-add-google-font-to-asset-pack', {
    fontFamily: 'Orbitron',
    section: 'preload',
  });
  assert.equal(resFont.ok, true);
  const packJson = serializeAssetPackJSON(resFont.project.assetPack);
  assert.ok(packJson.includes('Orbitron'));
});

test('Rectangular marquee selection handles AABB intersection, backdrop skip, containment, nested groups, and merge modes', () => {
  const project = createDefaultProject();
  const level1 = project.scenes.find((s) => s.id === 'scene-level1')!;

  // Dragging over left floating platform & two coins should select them, NOT the full-canvas skyBackdrop
  const hits = selectObjectsInMarquee(
    level1.objects,
    { x1: 240, y1: 360, x2: 560, y2: 520 },
    'intersect'
  );
  assert.ok(hits.includes('obj-coin-1'));
  assert.ok(hits.includes('obj-coin-2'));
  assert.ok(hits.includes('obj-plat-mid-left'));
  assert.ok(!hits.includes('obj-sky'), 'Full-canvas backdrop enclosing marquee must not be selected');

  // Strict containment ('contain') selects fully enclosed coins, excludes partially intersecting platform
  const contained = selectObjectsInMarquee(
    level1.objects,
    { x1: 280, y1: 390, x2: 460, y2: 480 },
    'contain'
  );
  assert.ok(contained.includes('obj-coin-1'));
  assert.ok(contained.includes('obj-coin-2'));
  assert.ok(!contained.includes('obj-plat-mid-left'));

  // Nested children inside world-space Layer (portalFxLayer) are selectable by world bounds
  const portalHits = selectObjectsInMarquee(
    level1.objects,
    { x1: 1000, y1: 420, x2: 1220, y2: 640 },
    'intersect'
  );
  assert.ok(portalHits.includes('obj-portal'));
  assert.ok(!portalHits.includes('obj-portal-layer'));

  // Locked or hidden objects are excluded
  const withLocked = level1.objects.map((o) =>
    o.id === 'obj-coin-1' ? { ...o, locked: true } : o.id === 'obj-coin-2' ? { ...o, visible: false } : o
  );
  const filteredHits = selectObjectsInMarquee(
    withLocked,
    { x1: 240, y1: 360, x2: 560, y2: 520 },
    'intersect'
  );
  assert.ok(!filteredHits.includes('obj-coin-1'));
  assert.ok(!filteredHits.includes('obj-coin-2'));

  // Merge modes: replace, add (Shift), toggle (Ctrl/Cmd)
  assert.deepEqual(mergeMarqueeSelection(['a', 'b'], ['b', 'c'], 'replace'), ['b', 'c']);
  assert.deepEqual(mergeMarqueeSelection(['a', 'b'], ['b', 'c'], 'add'), ['a', 'b', 'c']);
  assert.deepEqual(mergeMarqueeSelection(['a', 'b'], ['b', 'c'], 'toggle'), ['a', 'c']);
});

