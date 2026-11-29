import React, { createContext, useContext } from 'react';
import type {
  CanvasTool,
  EditorTab,
  EditorTabKind,
  IsoTileTypeId,
  IsoTool,
  McpToolExecutionLog,
  Phaser4Filter,
  Phaser4FilterType,
  PhaserObjectType,
  PivotPreset,
  PivotState,
  SceneDocument,
  SceneGameObject,
  SceneSettings,
  UserPropertyDef,
  WorkspaceProject,
} from './types';

export interface WorkbenchContextValue {
  project: WorkspaceProject;
  activeScene: SceneDocument;
  openTabs: EditorTab[];
  activeTab: EditorTab;
  selectedObjectIds: string[];
  selectedFilterId: string | null;
  selectedObject: SceneGameObject | null;
  selectedFilterInfo: { object: SceneGameObject; filter: Phaser4Filter } | null;
  activeTool: CanvasTool;
  zoom: number;
  showGrid: boolean;
  showPhysics: boolean;
  animateInEditor: boolean;
  isPlaying: boolean;
  frameRequestCounter: number;

  // Dynamic World Pivot
  pivotState: PivotState;
  onSetPivotPreset: (preset: PivotPreset) => void;
  onSetPivotPosition: (x: number, y: number) => void;
  onTogglePivotEditing: () => void;

  // Isometric 2.5D Studio
  isoTool: IsoTool;
  isoBrushTile: IsoTileTypeId;
  isoOnionSkin: boolean;
  onSetIsoTool: (tool: IsoTool) => void;
  onSetIsoBrushTile: (tileId: IsoTileTypeId) => void;
  onSetIsoOnionSkin: (val: boolean) => void;
  onSetActiveElevation: (z: number) => void;
  onToggleHiddenElevation: (z: number) => void;
  onPaintIsoCell: (ix: number, iy: number, iz: number, mode: 'brush' | 'eraser' | 'fill' | 'eyedropper') => void;
  onExportTiledJSON: () => void;

  // Tabs & Navigation
  onOpenTab: (kind: EditorTabKind, targetId: string, title: string) => void;
  onCloseTab: (id: string) => void;
  onActivateTab: (tab: EditorTab) => void;

  // Hierarchy & Selection
  onSelectObject: (id: string, additive: boolean) => void;
  onSelectIds: (ids: string[]) => void;
  onSelectFilter: (objectId: string, filterId: string) => void;
  onToggleVisibility: (id: string) => void;
  onToggleLock: (id: string) => void;
  onMoveRenderOrder: (id: string, dir: 'up' | 'down') => void;
  onReorderRelative: (sourceId: string, targetId: string, pos: 'before' | 'after' | 'inside') => void;
  onReparentToRoot: (sourceId: string) => void;
  onPackInContainer: () => void;
  onUngroupSelection: () => void;
  onCreateLayer: () => void;
  onOpenContextMenu: (e: React.MouseEvent, targetId: string | null) => void;

  // Object & Scene Mutations
  onUpdateObject: (id: string, patch: Partial<SceneGameObject>, recordHistory?: boolean) => void;
  onBatchUpdateObjects: (patches: Map<string, Partial<SceneGameObject>>, recordHistory?: boolean) => void;
  onDropBlock: (payload: { kind: string; value: string }, worldX: number, worldY: number) => void;
  onZoomChange: (zoom: number) => void;
  onStopPlay: () => void;
  onAddFilter: (objectId: string, type: Phaser4FilterType) => void;
  onUpdateFilter: (filterId: string, patch: Partial<Phaser4Filter>) => void;
  onDeleteFilter: (filterId: string) => void;
  onUpdateSceneSettings: (patch: Partial<SceneSettings>) => void;
  onUpdatePrefabProperties: (props: UserPropertyDef[]) => void;

  // Editors & Project Mutations
  onUpdateAssetPack: (nextPack: WorkspaceProject['assetPack']) => void;
  onUpdateAnimations: (nextAnims: WorkspaceProject['animations']) => void;
  onUpdateComponents: (nextComps: WorkspaceProject['userComponents']) => void;
  onNewScene: () => void;
  onNewPrefab: () => void;

  // Blocks / MCP / Output
  mcpLogs: McpToolExecutionLog[];
  compilerMessages: string[];
  onQuickAddObject: (type: PhaserObjectType) => void;
  onQuickAddTexture: (textureKey: string, isSpritesheet: boolean) => void;
  onQuickAddPrefab: (prefabId: string) => void;
  onQuickAddFilter: (filterType: Phaser4FilterType) => void;
  onExecuteMcpTool: (toolName: string, args: Record<string, unknown>) => void;
  onOpenCodeTab: () => void;

  // Dockview Pop-Out action
  onFloatPanel: (panelId: string) => void;
}

export const WorkbenchContext = createContext<WorkbenchContextValue | null>(null);

export function useWorkbench(): WorkbenchContextValue {
  const ctx = useContext(WorkbenchContext);
  if (!ctx) throw new Error('useWorkbench must be used inside WorkbenchContext.Provider');
  return ctx;
}
