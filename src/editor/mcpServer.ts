import {
  addFilterToObject,
  addObjectToTree,
  createGameObject,
  createLayerWithObjects,
  deleteObjectsFromTree,
  flattenObjects,
  genId,
  moveObjectInRenderList,
  packObjectsInContainer,
  reparentObjects,
  updateObjectInTree,
} from './sceneOps';
import { paintIsoTile } from './isometric';
import { compileSceneToCode } from './compiler';
import type {
  IsoTileTypeId,
  Phaser4FilterType,
  PhaserObjectType,
  SceneDocument,
  SceneProjection,
  WorkspaceProject,
} from './types';

export interface McpToolDefinition {
  name: string;
  category: 'Scene' | 'Prefab' | 'Assets' | 'Compiler' | 'Isometric';
  description: string;
  exampleArgs: Record<string, unknown>;
}

export const PHASER_MCP_TOOLS: McpToolDefinition[] = [
  {
    name: 'scene-get-hierarchy',
    category: 'Scene',
    description: 'Returns the display tree, coordinates, filters, and physics metadata of the active scene.',
    exampleArgs: {},
  },
  {
    name: 'scene-add-game-objects',
    category: 'Scene',
    description: 'Adds one or more Game Objects (Image, Sprite, Text, Rectangle, TileSprite, ParticleEmitter, Layer, etc.) to the active scene.',
    exampleArgs: {
      objects: [
        {
          type: 'Sprite',
          label: 'mcpHeroClone',
          x: 520,
          y: 340,
          textureKey: 'hero_sheet',
          frame: 0,
        },
      ],
    },
  },
  {
    name: 'scene-update-game-object',
    category: 'Scene',
    description: 'Updates transform, display, tint, text, or depth properties on an existing Game Object by id or label.',
    exampleArgs: {
      target: 'playerHero',
      patch: { x: 240, y: 520, scaleX: 1.4, scaleY: 1.4 },
    },
  },
  {
    name: 'scene-delete-game-objects',
    category: 'Scene',
    description: 'Deletes specified Game Objects from the active scene by id or label.',
    exampleArgs: {
      targets: ['mcpHeroClone'],
    },
  },
  {
    name: 'scene-pack-objects-in-container',
    category: 'Scene',
    description: 'Groups specified Game Objects into a new Phaser.GameObjects.Container sized to enclose them.',
    exampleArgs: {
      targets: ['coinGem1', 'coinGem2'],
      containerLabel: 'coinsCluster',
    },
  },
  {
    name: 'scene-create-layer',
    category: 'Scene',
    description: 'Creates a Phaser 4.2 Layer (world-space pass-through group with layer-wide filters) and optionally moves targets into it.',
    exampleArgs: {
      label: 'fxOverlayLayer',
      targets: ['supplyCrate'],
    },
  },
  {
    name: 'scene-group-objects',
    category: 'Scene',
    description: 'Unity-style grouping of specified objects into a Container while preserving exact world pose.',
    exampleArgs: {
      targets: ['coinGem1', 'coinGem2'],
      label: 'collectibleGroup',
    },
  },
  {
    name: 'scene-move-game-objects-to-parent',
    category: 'Scene',
    description: 'Reparents objects into a Container/Layer or back to scene root (parentTarget: null) while preserving world pose.',
    exampleArgs: {
      targets: ['supplyCrate'],
      parentTarget: null,
    },
  },
  {
    name: 'scene-move-game-object-in-render-list',
    category: 'Scene',
    description: 'Moves a Game Object up, down, to top, or to bottom of its render list.',
    exampleArgs: {
      target: 'supplyCrate',
      direction: 'top',
    },
  },
  {
    name: 'scene-add-filter',
    category: 'Scene',
    description: 'Attaches a Phaser 4.2 unified Filter (Bloom, Glow, Blur, Shadow, ColorMatrix, Pixelate, Vignette, Barrel, Bokeh) to a Game Object or Layer.',
    exampleArgs: {
      target: 'supplyCrate',
      filterType: 'Glow',
      color: '#f59e0b',
    },
  },
  {
    name: 'scene-set-projection-mode',
    category: 'Isometric',
    description: 'Switches the active scene between 2D orthographic and 2.5D isometric projection with configurable tile size.',
    exampleArgs: {
      projection: 'isometric',
      tileWidth: 64,
      tileHeight: 32,
      elevationStep: 24,
    },
  },
  {
    name: 'iso-paint-tiles',
    category: 'Isometric',
    description: 'Paints one or more extruded 2.5D isometric tiles at (ix, iy, iz) coordinates in the active scene.',
    exampleArgs: {
      tiles: [
        { ix: 4, iy: 4, iz: 0, tileId: 'temple_floor' },
        { ix: 4, iy: 4, iz: 1, tileId: 'pillar' },
      ],
    },
  },
  {
    name: 'ide-create-new-prefab-scene',
    category: 'Prefab',
    description: 'Creates a new reusable Prefab scene file inside prefabs/ with a base Sprite/Image root.',
    exampleArgs: {
      name: 'EnergyOrbPrefab',
      textureKey: 'portal_rune',
    },
  },
  {
    name: 'assets-get-available-asset-packs',
    category: 'Assets',
    description: 'Lists all Asset Pack manifest sections and file counts in the current project.',
    exampleArgs: {},
  },
  {
    name: 'assets-get-available-textures',
    category: 'Assets',
    description: 'Lists all loaded image and spritesheet texture keys with dimensions and frame metadata.',
    exampleArgs: {},
  },
  {
    name: 'assets-get-available-animations',
    category: 'Assets',
    description: 'Lists all sprite animations registered in assets/animations.json.',
    exampleArgs: {},
  },
  {
    name: 'assets-add-google-font-to-asset-pack',
    category: 'Assets',
    description: 'Adds a Google Font entry into the preload section of assets/asset-pack.json.',
    exampleArgs: {
      fontFamily: 'Orbitron',
      section: 'preload',
    },
  },
  {
    name: 'compiler-compile-scene',
    category: 'Compiler',
    description: 'Compiles the active scene into Phaser 4.2+ TypeScript or JavaScript source code.',
    exampleArgs: {
      language: 'TypeScript',
    },
  },
];

function resolveObjectId(scene: SceneDocument, idOrLabel: string): string | null {
  const flat = flattenObjects(scene.objects);
  const found = flat.find((o) => o.id === idOrLabel || o.label === idOrLabel);
  return found ? found.id : null;
}

export interface McpExecutionResult {
  ok: boolean;
  project: WorkspaceProject;
  output: unknown;
  createdSceneId?: string;
}

export function executeMcpTool(
  project: WorkspaceProject,
  activeSceneId: string,
  toolName: string,
  args: Record<string, unknown>
): McpExecutionResult {
  const sceneIdx = project.scenes.findIndex((s) => s.id === activeSceneId);
  const activeScene = sceneIdx >= 0 ? project.scenes[sceneIdx] : project.scenes[0];

  const replaceActiveScene = (nextScene: SceneDocument): WorkspaceProject => ({
    ...project,
    scenes: project.scenes.map((s) => (s.id === nextScene.id ? nextScene : s)),
  });

  try {
    switch (toolName) {
      case 'scene-get-hierarchy': {
        return {
          ok: true,
          project,
          output: {
            scene: activeScene.path,
            sceneKey: activeScene.settings.sceneKey,
            dimensions: {
              width: activeScene.settings.borderWidth,
              height: activeScene.settings.borderHeight,
            },
            objectCount: flattenObjects(activeScene.objects).length,
            objects: activeScene.objects.map((o) => ({
              id: o.id,
              label: o.label,
              type: o.type,
              x: o.x,
              y: o.y,
              filters: o.filters.map((f) => `${f.type} (${f.slot})`),
              children: o.children?.map((c) => ({ id: c.id, label: c.label, type: c.type })),
            })),
          },
        };
      }

      case 'scene-add-game-objects': {
        const list = Array.isArray(args.objects) ? args.objects : [args];
        let nextObjects = activeScene.objects;
        const added: { id: string; label: string; type: string }[] = [];
        for (const item of list) {
          if (!item || typeof item !== 'object') continue;
          const rec = item as Record<string, unknown>;
          const type = (rec.type as PhaserObjectType) || 'Image';
          const obj = createGameObject(type, {
            label: typeof rec.label === 'string' ? rec.label : undefined,
            x: typeof rec.x === 'number' ? rec.x : 640,
            y: typeof rec.y === 'number' ? rec.y : 360,
            textureKey: typeof rec.textureKey === 'string' ? rec.textureKey : undefined,
            frame: typeof rec.frame === 'number' ? rec.frame : undefined,
            text: typeof rec.text === 'string' ? rec.text : undefined,
          });
          nextObjects = addObjectToTree(nextObjects, obj);
          added.push({ id: obj.id, label: obj.label, type: obj.type });
        }
        return {
          ok: true,
          project: replaceActiveScene({ ...activeScene, objects: nextObjects }),
          output: { addedCount: added.length, added },
        };
      }

      case 'scene-update-game-object': {
        const target = String(args.target ?? '');
        const patch = (args.patch as Record<string, unknown>) ?? {};
        const targetId = resolveObjectId(activeScene, target);
        if (!targetId) {
          return { ok: false, project, output: { error: `Object "${target}" not found in ${activeScene.name}` } };
        }
        const nextObjects = updateObjectInTree(activeScene.objects, targetId, (o) => ({
          ...o,
          ...(typeof patch.x === 'number' ? { x: patch.x } : {}),
          ...(typeof patch.y === 'number' ? { y: patch.y } : {}),
          ...(typeof patch.scaleX === 'number' ? { scaleX: patch.scaleX } : {}),
          ...(typeof patch.scaleY === 'number' ? { scaleY: patch.scaleY } : {}),
          ...(typeof patch.angle === 'number' ? { angle: patch.angle } : {}),
          ...(typeof patch.alpha === 'number' ? { alpha: patch.alpha } : {}),
          ...(typeof patch.depth === 'number' ? { depth: patch.depth } : {}),
          ...(typeof patch.text === 'string' ? { text: patch.text } : {}),
          ...(typeof patch.tint === 'string' ? { tint: patch.tint } : {}),
          ...(typeof patch.visible === 'boolean' ? { visible: patch.visible } : {}),
        }));
        return {
          ok: true,
          project: replaceActiveScene({ ...activeScene, objects: nextObjects }),
          output: { updatedId: targetId, patch },
        };
      }

      case 'scene-delete-game-objects': {
        const targets = Array.isArray(args.targets) ? args.targets.map(String) : [];
        const ids = targets
          .map((t) => resolveObjectId(activeScene, t))
          .filter((id): id is string => Boolean(id));
        if (ids.length === 0) {
          return { ok: false, project, output: { error: 'No matching objects found to delete.' } };
        }
        const nextObjects = deleteObjectsFromTree(activeScene.objects, new Set(ids));
        return {
          ok: true,
          project: replaceActiveScene({ ...activeScene, objects: nextObjects }),
          output: { deletedCount: ids.length, deletedIds: ids },
        };
      }

      case 'scene-pack-objects-in-container': {
        const targets = Array.isArray(args.targets) ? args.targets.map(String) : [];
        const ids = targets
          .map((t) => resolveObjectId(activeScene, t))
          .filter((id): id is string => Boolean(id));
        if (ids.length === 0) {
          return { ok: false, project, output: { error: 'Provide at least one valid object id or label.' } };
        }
        const label = typeof args.containerLabel === 'string' ? args.containerLabel : 'packedContainer';
        const packed = packObjectsInContainer(activeScene.objects, ids, label);
        return {
          ok: true,
          project: replaceActiveScene({ ...activeScene, objects: packed.objects }),
          output: { containerId: packed.containerId, containerLabel: label, packedCount: ids.length },
        };
      }

      case 'scene-create-layer': {
        const label = typeof args.label === 'string' ? args.label : 'sceneLayer';
        const targets = Array.isArray(args.targets) ? args.targets.map(String) : [];
        const ids = targets
          .map((t) => resolveObjectId(activeScene, t))
          .filter((id): id is string => Boolean(id));
        const created = createLayerWithObjects(activeScene.objects, ids, label);
        return {
          ok: true,
          project: replaceActiveScene({ ...activeScene, objects: created.objects }),
          output: { layerId: created.layerId, label, movedCount: ids.length },
        };
      }

      case 'scene-group-objects': {
        const targets = Array.isArray(args.targets) ? args.targets.map(String) : [];
        const ids = targets
          .map((t) => resolveObjectId(activeScene, t))
          .filter((id): id is string => Boolean(id));
        if (ids.length === 0) {
          return { ok: false, project, output: { error: 'Provide at least one valid object id or label to group.' } };
        }
        const label = typeof args.label === 'string' ? args.label : 'objectGroup';
        const grouped = packObjectsInContainer(activeScene.objects, ids, label);
        return {
          ok: true,
          project: replaceActiveScene({ ...activeScene, objects: grouped.objects }),
          output: { containerId: grouped.containerId, label, groupedCount: ids.length },
        };
      }

      case 'scene-set-projection-mode': {
        const projection: SceneProjection = args.projection === 'isometric' ? 'isometric' : 'orthographic';
        const nextScene: SceneDocument = {
          ...activeScene,
          settings: {
            ...activeScene.settings,
            projection,
            isoTileWidth: typeof args.tileWidth === 'number' ? args.tileWidth : (activeScene.settings.isoTileWidth ?? 64),
            isoTileHeight: typeof args.tileHeight === 'number' ? args.tileHeight : (activeScene.settings.isoTileHeight ?? 32),
            isoElevationStep: typeof args.elevationStep === 'number' ? args.elevationStep : (activeScene.settings.isoElevationStep ?? 24),
            isoCols: typeof args.cols === 'number' ? args.cols : (activeScene.settings.isoCols ?? 12),
            isoRows: typeof args.rows === 'number' ? args.rows : (activeScene.settings.isoRows ?? 12),
          },
          isoTiles: activeScene.isoTiles ?? {},
          activeElevation: activeScene.activeElevation ?? 0,
        };
        return {
          ok: true,
          project: replaceActiveScene(nextScene),
          output: {
            scene: activeScene.path,
            projection,
            tileWidth: nextScene.settings.isoTileWidth,
            tileHeight: nextScene.settings.isoTileHeight,
          },
        };
      }

      case 'iso-paint-tiles': {
        const list = Array.isArray(args.tiles) ? args.tiles : [args];
        let nextTiles = { ...(activeScene.isoTiles ?? {}) };
        let painted = 0;
        for (const entry of list) {
          if (!entry || typeof entry !== 'object') continue;
          const rec = entry as Record<string, unknown>;
          const ix = typeof rec.ix === 'number' ? Math.round(rec.ix) : 0;
          const iy = typeof rec.iy === 'number' ? Math.round(rec.iy) : 0;
          const iz = typeof rec.iz === 'number' ? Math.round(rec.iz) : 0;
          const tileId = (typeof rec.tileId === 'string' ? rec.tileId : 'temple_floor') as IsoTileTypeId;
          nextTiles = paintIsoTile(nextTiles, ix, iy, iz, tileId);
          painted += 1;
        }
        return {
          ok: true,
          project: replaceActiveScene({
            ...activeScene,
            settings: { ...activeScene.settings, projection: 'isometric' },
            isoTiles: nextTiles,
          }),
          output: { paintedCount: painted, totalTiles: Object.keys(nextTiles).length },
        };
      }

      case 'scene-move-game-objects-to-parent': {
        const targets = Array.isArray(args.targets) ? args.targets.map(String) : [];
        const ids = targets
          .map((t) => resolveObjectId(activeScene, t))
          .filter((id): id is string => Boolean(id));
        const parentTarget = args.parentTarget ? resolveObjectId(activeScene, String(args.parentTarget)) : null;
        const nextObjects = reparentObjects(activeScene.objects, ids, parentTarget);
        return {
          ok: true,
          project: replaceActiveScene({ ...activeScene, objects: nextObjects }),
          output: { reparented: ids, parentId: parentTarget },
        };
      }

      case 'scene-move-game-object-in-render-list': {
        const targetId = resolveObjectId(activeScene, String(args.target ?? ''));
        if (!targetId) {
          return { ok: false, project, output: { error: 'Target object not found.' } };
        }
        const dir = (args.direction as 'up' | 'down' | 'top' | 'bottom') || 'top';
        const nextObjects = moveObjectInRenderList(activeScene.objects, targetId, dir);
        return {
          ok: true,
          project: replaceActiveScene({ ...activeScene, objects: nextObjects }),
          output: { objectId: targetId, direction: dir },
        };
      }

      case 'scene-add-filter': {
        const targetId = resolveObjectId(activeScene, String(args.target ?? ''));
        if (!targetId) {
          return { ok: false, project, output: { error: 'Target object not found.' } };
        }
        const filterType = (args.filterType as Phaser4FilterType) || 'Glow';
        const added = addFilterToObject(activeScene.objects, targetId, filterType);
        let nextObjects = added.objects;
        if (typeof args.color === 'string') {
          nextObjects = updateObjectInTree(nextObjects, targetId, (o) => ({
            ...o,
            filters: o.filters.map((f) => (f.id === added.filter.id ? { ...f, color: String(args.color) } : f)),
          }));
        }
        return {
          ok: true,
          project: replaceActiveScene({ ...activeScene, objects: nextObjects }),
          output: { objectId: targetId, filterId: added.filter.id, filterType },
        };
      }

      case 'ide-create-new-prefab-scene': {
        const rawName = String(args.name || 'NewPrefab').replace(/[^a-zA-Z0-9_]/g, '');
        const name = rawName || 'NewPrefab';
        const textureKey = typeof args.textureKey === 'string' ? args.textureKey : 'crate_prop';
        const newId = genId('prefab');
        const newPrefab: SceneDocument = {
          id: newId,
          name,
          path: `prefabs/${name}.scene`,
          isPrefab: true,
          prefabUserProperties: [
            { name: 'speed', label: 'Speed', type: 'number', defaultValue: 120 },
          ],
          settings: {
            sceneKey: name,
            borderWidth: 256,
            borderHeight: 256,
            backgroundColor: '#16181d',
            snapEnabled: true,
            snapWidth: 8,
            snapHeight: 8,
            compilerOutputLanguage: 'TypeScript',
            superClassName: 'Phaser.GameObjects.Image',
            exportClass: true,
            autoCompile: true,
            createMethodName: 'editorCreate',
            preloadMethodName: 'editorPreload',
            generateAwakeHandler: false,
          },
          objects: [
            createGameObject('Image', {
              label: `${name.charAt(0).toLowerCase()}${name.slice(1)}Root`,
              scope: 'CLASS',
              x: 128,
              y: 128,
              textureKey,
            }),
          ],
          lists: [],
          userCode: `  // Custom behavior for ${name}`,
        };
        return {
          ok: true,
          project: { ...project, scenes: [...project.scenes, newPrefab] },
          output: { createdPrefabId: newId, path: newPrefab.path },
          createdSceneId: newId,
        };
      }

      case 'assets-get-available-asset-packs': {
        return {
          ok: true,
          project,
          output: {
            path: project.assetPack.path,
            sections: project.assetPack.sections.map((s) => ({
              name: s.name,
              fileCount: s.files.length,
              keys: s.files.map((f) => f.key),
            })),
          },
        };
      }

      case 'assets-get-available-textures': {
        const textures = project.assetPack.sections.flatMap((s) =>
          s.files
            .filter((f) => f.type === 'image' || f.type === 'spritesheet')
            .map((f) => ({
              key: f.key,
              type: f.type,
              width: f.width,
              height: f.height,
              frameWidth: f.frameWidth,
              frameHeight: f.frameHeight,
              frameCount: f.frameCount,
            }))
        );
        return { ok: true, project, output: { count: textures.length, textures } };
      }

      case 'assets-get-available-animations': {
        return {
          ok: true,
          project,
          output: {
            count: project.animations.length,
            animations: project.animations.map((a) => ({
              key: a.key,
              frameRate: a.frameRate,
              frameCount: a.frames.length,
              repeat: a.repeat,
            })),
          },
        };
      }

      case 'assets-add-google-font-to-asset-pack': {
        const fontFamily = String(args.fontFamily || 'Orbitron').trim();
        const sectionName = String(args.section || 'preload');
        const url = `https://fonts.googleapis.com/css2?family=${encodeURIComponent(fontFamily)}:wght@400;700`;
        const sections = project.assetPack.sections.map((sec) => {
          if (sec.name !== sectionName) return sec;
          if (sec.files.some((f) => f.key === fontFamily)) return sec;
          return {
            ...sec,
            files: [
              ...sec.files,
              {
                id: genId('font'),
                key: fontFamily,
                type: 'googleFont' as const,
                fontFamily,
                url,
              },
            ],
          };
        });
        return {
          ok: true,
          project: {
            ...project,
            assetPack: { ...project.assetPack, sections },
          },
          output: { addedFont: fontFamily, section: sectionName, url },
        };
      }

      case 'compiler-compile-scene': {
        const lang = args.language === 'JavaScript' ? 'JavaScript' : 'TypeScript';
        const code = compileSceneToCode(activeScene, project, lang);
        return {
          ok: true,
          project,
          output: {
            scene: activeScene.path,
            language: lang,
            lines: code.split('\n').length,
            preview: code.slice(0, 420) + (code.length > 420 ? '\n...' : ''),
          },
        };
      }

      default:
        return { ok: false, project, output: { error: `Unknown MCP tool "${toolName}"` } };
    }
  } catch (err) {
    return {
      ok: false,
      project,
      output: { error: err instanceof Error ? err.message : String(err) },
    };
  }
}

export function generateMcpClientConfig(client: 'claude' | 'cursor' | 'windsurf'): string {
  const serverDef = {
    command: 'npx',
    args: ['-y', '@phaserjs/editor-mcp@latest', '--port', '1959'],
    env: {
      PHASER_EDITOR_VERSION: '4.2',
    },
  };

  if (client === 'cursor') {
    return JSON.stringify({ mcpServers: { 'phaser-editor': serverDef } }, null, 2);
  }
  if (client === 'windsurf') {
    return JSON.stringify({ mcpServers: { 'phaser-editor-v5': serverDef } }, null, 2);
  }
  return JSON.stringify({ mcpServers: { 'phaser-editor': serverDef } }, null, 2);
}
