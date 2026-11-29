import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import {
  DockviewDefaultTab,
  DockviewReact,
  type DockviewApi,
  type DockviewReadyEvent,
  type IDockviewHeaderActionsProps,
  type IDockviewPanelHeaderProps,
  type IDockviewPanelProps,
} from 'dockview-react';
import {
  X,
  Layers,
  Package,
  Image as ImageIcon,
  Film,
  Puzzle,
  FileCode2,
  ExternalLink,
  PanelRightClose,
  Hexagon,
} from 'lucide-react';
import { createDefaultProject, createIsoTempleScene } from './editor/defaultProject';
import {
  addFilterToObject,
  addObjectToTree,
  alignSelectedObjects,
  cloneObjectDeep,
  createGameObject,
  createLayerWithObjects,
  deleteFilterFromTree,
  deleteObjectsFromTree,
  findFilterById,
  findObjectById,
  flattenObjects,
  genId,
  moveObjectInRenderList,
  packObjectsInContainer,
  reorderObjectRelative,
  reparentObjects,
  ungroupContainerOrLayer,
  updateFilterInTree,
  updateObjectInTree,
  type AlignMode,
} from './editor/sceneOps';
import {
  computeIsoDepth,
  eraseIsoTile,
  floodFillIsoTiles,
  getIsoMetrics,
  isoKey,
  isoToScreen,
  paintIsoTile,
  screenToIso,
  serializeTiledIsoJSON,
} from './editor/isometric';
import { computeSelectionPivot } from './editor/transformMath';
import { compileSceneToCode } from './editor/compiler';
import { executeMcpTool } from './editor/mcpServer';
import { WorkbenchContext, useWorkbench, type WorkbenchContextValue } from './editor/WorkbenchContext';
import type {
  CanvasTool,
  EditorTab,
  EditorTabKind,
  IsoTileTypeId,
  IsoTool,
  LayoutPresetId,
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
} from './editor/types';
import { TopToolbar } from './components/TopToolbar';
import { OutlinePanel, FilesPanel } from './components/LeftDock';
import { InspectorPanel } from './components/InspectorPanel';
import { SceneCanvas } from './components/SceneCanvas';
import { PlaytestCanvas } from './components/PlaytestCanvas';
import { BlocksPanel, McpPanel, CompilerOutputPanel } from './components/BottomDock';
import { AssetPackEditor } from './components/AssetPackEditor';
import { AnimationsEditor } from './components/AnimationsEditor';
import { ComponentsEditor } from './components/ComponentsEditor';
import { CodeViewer } from './components/CodeViewer';
import { ContextMenu, type ContextMenuState } from './components/ContextMenu';
import { ShortcutsModal } from './components/ShortcutsModal';

const STORAGE_KEY = 'phaser42_editor_workspace_v1';
const LAYOUT_STORAGE_KEY = 'phaser42_dockview_layout_v1';

function loadInitialProject(): WorkspaceProject {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as WorkspaceProject;
      if (parsed && Array.isArray(parsed.scenes) && parsed.scenes.length > 0 && parsed.assetPack) {
        // Ensure upgraded sample Isometric Temple scene exists for returning users
        const hasIsoTemple = parsed.scenes.some((s) => s.id === 'scene-iso-temple');
        if (!hasIsoTemple) {
          return {
            ...parsed,
            scenes: [...parsed.scenes, createIsoTempleScene()],
          };
        }
        return parsed;
      }
    }
  } catch {
    // fallback to default
  }
  return createDefaultProject();
}

function getTabIcon(kind: EditorTabKind, isIso?: boolean) {
  switch (kind) {
    case 'scene':
      return isIso ? (
        <Hexagon className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
      ) : (
        <Layers className="w-3.5 h-3.5 text-sky-400 shrink-0" />
      );
    case 'prefab':
      return <Package className="w-3.5 h-3.5 text-amber-400 shrink-0" />;
    case 'asset-pack':
      return <ImageIcon className="w-3.5 h-3.5 text-emerald-400 shrink-0" />;
    case 'animations':
      return <Film className="w-3.5 h-3.5 text-violet-400 shrink-0" />;
    case 'components':
      return <Puzzle className="w-3.5 h-3.5 text-cyan-400 shrink-0" />;
    case 'code':
      return <FileCode2 className="w-3.5 h-3.5 text-sky-300 shrink-0" />;
  }
}

// --- Stable Module-Level Dockview Panel Wrappers (live-synced via WorkbenchContext) ---

const ViewportDockPanel: React.FC<IDockviewPanelProps> = () => {
  const wb = useWorkbench();
  return (
    <div className="h-full w-full flex flex-col min-w-0 min-h-0 overflow-hidden bg-[#111317]">
      {/* Open Document Tabs */}
      <div
        role="tablist"
        aria-label="Open editor tabs"
        className="h-8 bg-[#181a20] border-b border-[#262932] flex items-center overflow-x-auto shrink-0 select-none"
      >
        {wb.openTabs.map((tab) => {
          const isActive = tab.id === wb.activeTab?.id && !wb.isPlaying;
          const sceneRef =
            tab.kind === 'scene'
              ? wb.project.scenes.find((s) => s.id === tab.targetId)
              : undefined;
          const isIsoTab = sceneRef?.settings.projection === 'isometric';
          return (
            <div
              key={tab.id}
              className={`group flex items-center gap-1.5 h-full px-3 border-r border-[#262932] text-xs transition-colors shrink-0 ${
                isActive
                  ? 'bg-[#111317] text-white border-t-2 border-t-sky-500'
                  : 'text-zinc-400 hover:bg-[#1f2229] hover:text-zinc-200'
              }`}
            >
              <button
                type="button"
                role="tab"
                aria-selected={isActive}
                onClick={() => wb.onActivateTab(tab)}
                className="flex items-center gap-1.5 whitespace-nowrap"
              >
                {getTabIcon(tab.kind, isIsoTab)}
                <span>{tab.title}</span>
              </button>
              {wb.openTabs.length > 1 && (
                <button
                  type="button"
                  onClick={() => wb.onCloseTab(tab.id)}
                  aria-label={`Close ${tab.title}`}
                  className="p-0.5 rounded text-zinc-500 hover:text-white hover:bg-[#2a2e38]"
                >
                  <X className="w-3 h-3" />
                </button>
              )}
            </div>
          );
        })}
      </div>

      {/* Main Viewport Content */}
      <div className="flex-1 flex flex-col min-h-0 overflow-hidden">
        {wb.isPlaying ? (
          <PlaytestCanvas
            project={wb.project}
            scene={wb.activeScene}
            showPhysics={wb.showPhysics}
            onStop={wb.onStopPlay}
          />
        ) : wb.activeTab?.kind === 'asset-pack' ? (
          <AssetPackEditor
            assetPack={wb.project.assetPack}
            onUpdateAssetPack={wb.onUpdateAssetPack}
            onAddTextureToScene={(key, isSheet) => {
              wb.onQuickAddTexture(key, isSheet);
              wb.onOpenTab(
                wb.activeScene.isPrefab ? 'prefab' : 'scene',
                wb.activeScene.id,
                `${wb.activeScene.name}.scene`
              );
            }}
          />
        ) : wb.activeTab?.kind === 'animations' ? (
          <AnimationsEditor
            assetPack={wb.project.assetPack}
            animations={wb.project.animations}
            onUpdateAnimations={wb.onUpdateAnimations}
          />
        ) : wb.activeTab?.kind === 'components' ? (
          <ComponentsEditor
            components={wb.project.userComponents}
            onUpdateComponents={wb.onUpdateComponents}
          />
        ) : wb.activeTab?.kind === 'code' ? (
          <CodeViewer
            project={wb.project}
            scene={wb.project.scenes.find((s) => s.id === wb.activeTab.targetId) ?? wb.activeScene}
          />
        ) : (
          <SceneCanvas
            project={wb.project}
            scene={wb.activeScene}
            selectedIds={wb.selectedObjectIds}
            activeTool={wb.activeTool}
            zoom={wb.zoom}
            showGrid={wb.showGrid}
            showPhysics={wb.showPhysics}
            animateSprites={wb.animateInEditor}
            frameRequestCounter={wb.frameRequestCounter}
            pivotState={wb.pivotState}
            onSetPivotPreset={wb.onSetPivotPreset}
            onSetPivotPosition={wb.onSetPivotPosition}
            onTogglePivotEditing={wb.onTogglePivotEditing}
            isoTool={wb.isoTool}
            isoBrushTile={wb.isoBrushTile}
            isoOnionSkin={wb.isoOnionSkin}
            onSetIsoTool={wb.onSetIsoTool}
            onSetActiveElevation={wb.onSetActiveElevation}
            onToggleHiddenElevation={wb.onToggleHiddenElevation}
            onSetIsoOnionSkin={wb.onSetIsoOnionSkin}
            onPaintIsoCell={wb.onPaintIsoCell}
            onExportTiledJSON={wb.onExportTiledJSON}
            onZoomChange={wb.onZoomChange}
            onSelectIds={wb.onSelectIds}
            onUpdateObject={wb.onUpdateObject}
            onBatchUpdateObjects={wb.onBatchUpdateObjects}
            onDropBlock={wb.onDropBlock}
            onOpenContextMenu={wb.onOpenContextMenu}
          />
        )}
      </div>
    </div>
  );
};

const OutlineDockPanel: React.FC<IDockviewPanelProps> = () => {
  const wb = useWorkbench();
  return (
    <OutlinePanel
      activeScene={wb.activeScene}
      selectedObjectIds={wb.selectedObjectIds}
      selectedFilterId={wb.selectedFilterId}
      onSelectObject={wb.onSelectObject}
      onSelectFilter={wb.onSelectFilter}
      onToggleVisibility={wb.onToggleVisibility}
      onToggleLock={wb.onToggleLock}
      onMoveRenderOrder={wb.onMoveRenderOrder}
      onReorderRelative={wb.onReorderRelative}
      onReparentToRoot={wb.onReparentToRoot}
      onPackInContainer={wb.onPackInContainer}
      onUngroupSelection={wb.onUngroupSelection}
      onCreateLayer={wb.onCreateLayer}
      onOpenContextMenu={wb.onOpenContextMenu}
    />
  );
};

const FilesDockPanel: React.FC<IDockviewPanelProps> = () => {
  const wb = useWorkbench();
  return (
    <FilesPanel
      project={wb.project}
      activeScene={wb.activeScene}
      onOpenTab={wb.onOpenTab}
      onNewScene={wb.onNewScene}
      onNewPrefab={wb.onNewPrefab}
    />
  );
};

const InspectorDockPanel: React.FC<IDockviewPanelProps> = () => {
  const wb = useWorkbench();
  return (
    <InspectorPanel
      project={wb.project}
      activeScene={wb.activeScene}
      selectedObject={wb.selectedObject}
      selectedFilterInfo={wb.selectedFilterInfo}
      onUpdateObject={(id, patch) => wb.onUpdateObject(id, patch, true)}
      onAddFilter={wb.onAddFilter}
      onUpdateFilter={wb.onUpdateFilter}
      onDeleteFilter={wb.onDeleteFilter}
      onSelectFilter={wb.onSelectFilter}
      onUpdateSceneSettings={wb.onUpdateSceneSettings}
      onUpdatePrefabProperties={wb.onUpdatePrefabProperties}
      onExportTiledJSON={wb.onExportTiledJSON}
    />
  );
};

const BlocksDockPanel: React.FC<IDockviewPanelProps> = () => {
  const wb = useWorkbench();
  return (
    <BlocksPanel
      project={wb.project}
      isIsometric={wb.activeScene.settings.projection === 'isometric'}
      isoBrushTile={wb.isoBrushTile}
      onSelectIsoTile={(tileId) => {
        wb.onSetIsoBrushTile(tileId);
        wb.onSetIsoTool('brush');
      }}
      onQuickAddObject={wb.onQuickAddObject}
      onQuickAddTexture={wb.onQuickAddTexture}
      onQuickAddPrefab={wb.onQuickAddPrefab}
      onQuickAddFilter={wb.onQuickAddFilter}
    />
  );
};

const McpDockPanel: React.FC<IDockviewPanelProps> = () => {
  const wb = useWorkbench();
  return <McpPanel mcpLogs={wb.mcpLogs} onExecuteMcpTool={wb.onExecuteMcpTool} />;
};

const OutputDockPanel: React.FC<IDockviewPanelProps> = () => {
  const wb = useWorkbench();
  return (
    <CompilerOutputPanel
      compilerMessages={wb.compilerMessages}
      onOpenCodeTab={wb.onOpenCodeTab}
    />
  );
};

const DOCK_COMPONENTS: Record<string, React.FunctionComponent<IDockviewPanelProps>> = {
  viewport: ViewportDockPanel,
  outline: OutlineDockPanel,
  files: FilesDockPanel,
  inspector: InspectorDockPanel,
  blocks: BlocksDockPanel,
  mcp: McpDockPanel,
  output: OutputDockPanel,
};

const DockTab: React.FC<IDockviewPanelHeaderProps> = (props) => (
  <DockviewDefaultTab {...props} hideClose={props.api.id === 'viewport'} />
);

// Custom Dockview Header Action Button: Pop Out any panel into a Floating Window or Dock Back
const PanelHeaderActions: React.FC<IDockviewHeaderActionsProps> = ({
  activePanel,
  containerApi,
  group,
}) => {
  if (!activePanel || activePanel.id === 'viewport') return null;
  const isFloating = group.api.location.type === 'floating';

  const handleToggleFloat = () => {
    if (isFloating) {
      const viewportPanel = containerApi.getPanel('viewport');
      if (viewportPanel) {
        const direction =
          activePanel.id === 'inspector'
            ? 'right'
            : activePanel.id === 'outline' || activePanel.id === 'files'
              ? 'left'
              : 'bottom';
        activePanel.api.moveTo({
          group: viewportPanel.group,
          position: direction,
        });
        requestAnimationFrame(() => {
          if (direction === 'right') {
            activePanel.group.api.setSize({ width: 310 });
          } else if (direction === 'left') {
            activePanel.group.api.setSize({ width: 256 });
          } else {
            activePanel.group.api.setSize({ height: 206 });
          }
          const outlinePanel = containerApi.getPanel('outline');
          if (outlinePanel && outlinePanel.group.api.location.type === 'grid') {
            outlinePanel.group.api.setSize({ width: 256 });
          }
        });
      }
    } else {
      const offset = activePanel.id === 'inspector' ? 48 : activePanel.id === 'outline' ? 24 : 72;
      containerApi.addFloatingGroup(activePanel, {
        x: Math.max(80, Math.min(window.innerWidth - 420, window.innerWidth - 440 - offset)),
        y: 78 + offset,
        width: activePanel.id === 'mcp' ? 680 : 360,
        height: activePanel.id === 'blocks' || activePanel.id === 'mcp' ? 320 : 520,
      });
      requestAnimationFrame(() => {
        const outlinePanel = containerApi.getPanel('outline');
        if (outlinePanel && outlinePanel.group.api.location.type === 'grid') {
          outlinePanel.group.api.setSize({ width: 256 });
        }
      });
    }
  };

  return (
    <div className="flex items-center px-1 h-full">
      <button
        type="button"
        onClick={handleToggleFloat}
        aria-label={isFloating ? `Dock ${activePanel.title} back` : `Pop out ${activePanel.title} as floating window`}
        title={isFloating ? 'Dock panel back into workspace' : 'Pop out as floating window'}
        className="p-1 rounded text-zinc-400 hover:text-sky-300 hover:bg-[#2a2e38] transition-colors"
      >
        {isFloating ? (
          <PanelRightClose className="w-3.5 h-3.5" />
        ) : (
          <ExternalLink className="w-3.5 h-3.5" />
        )}
      </button>
    </div>
  );
};

function buildDockviewPreset(api: DockviewApi, preset: LayoutPresetId) {
  api.clear();

  api.addPanel({
    id: 'viewport',
    component: 'viewport',
    title: 'Scene Viewport',
  });

  if (preset === 'default') {
    api.addPanel({
      id: 'outline',
      component: 'outline',
      title: 'Outline',
      position: { referencePanel: 'viewport', direction: 'left' },
      initialWidth: 256,
    });
    api.addPanel({
      id: 'files',
      component: 'files',
      title: 'Files',
      position: { referencePanel: 'outline', direction: 'below' },
      initialHeight: 240,
    });
    api.addPanel({
      id: 'inspector',
      component: 'inspector',
      title: 'Inspector',
      position: { referencePanel: 'viewport', direction: 'right' },
      initialWidth: 310,
    });
    api.addPanel({
      id: 'blocks',
      component: 'blocks',
      title: 'Blocks',
      position: { referencePanel: 'viewport', direction: 'below' },
      initialHeight: 206,
    });
    api.addPanel({
      id: 'mcp',
      component: 'mcp',
      title: 'Phaser MCP',
      position: { referencePanel: 'blocks', direction: 'within' },
    });
    api.addPanel({
      id: 'output',
      component: 'output',
      title: 'Compiler Output',
      position: { referencePanel: 'blocks', direction: 'within' },
    });
    api.getPanel('blocks')?.api.setActive();
  } else if (preset === 'level-design') {
    api.addPanel({
      id: 'outline',
      component: 'outline',
      title: 'Outline',
      position: { referencePanel: 'viewport', direction: 'left' },
      initialWidth: 235,
    });
    api.addPanel({
      id: 'files',
      component: 'files',
      title: 'Files',
      position: { referencePanel: 'outline', direction: 'within' },
    });
    api.addPanel({
      id: 'inspector',
      component: 'inspector',
      title: 'Inspector',
      position: { referencePanel: 'viewport', direction: 'right' },
      initialWidth: 290,
    });
    api.addPanel({
      id: 'blocks',
      component: 'blocks',
      title: 'Blocks',
      position: { referencePanel: 'viewport', direction: 'below' },
      initialHeight: 165,
    });
    api.addPanel({
      id: 'mcp',
      component: 'mcp',
      title: 'Phaser MCP',
      position: { referencePanel: 'blocks', direction: 'within' },
    });
    api.addPanel({
      id: 'output',
      component: 'output',
      title: 'Compiler Output',
      position: { referencePanel: 'blocks', direction: 'within' },
    });
    api.getPanel('outline')?.api.setActive();
    api.getPanel('blocks')?.api.setActive();
  } else {
    // Isometric 2.5D Studio preset
    api.addPanel({
      id: 'outline',
      component: 'outline',
      title: 'Outline',
      position: { referencePanel: 'viewport', direction: 'left' },
      initialWidth: 240,
    });
    api.addPanel({
      id: 'files',
      component: 'files',
      title: 'Files',
      position: { referencePanel: 'outline', direction: 'below' },
      initialHeight: 200,
    });
    api.addPanel({
      id: 'inspector',
      component: 'inspector',
      title: 'Inspector',
      position: { referencePanel: 'viewport', direction: 'right' },
      initialWidth: 296,
    });
    api.addPanel({
      id: 'blocks',
      component: 'blocks',
      title: 'Iso Tiles & Blocks',
      position: { referencePanel: 'viewport', direction: 'below' },
      initialHeight: 196,
    });
    api.addPanel({
      id: 'mcp',
      component: 'mcp',
      title: 'Phaser MCP',
      position: { referencePanel: 'blocks', direction: 'within' },
    });
    api.addPanel({
      id: 'output',
      component: 'output',
      title: 'Compiler Output',
      position: { referencePanel: 'blocks', direction: 'within' },
    });
    api.getPanel('blocks')?.api.setActive();
  }

  api.getPanel('viewport')?.api.setActive();
}

export default function App() {
  const [project, setProject] = useState<WorkspaceProject>(() => loadInitialProject());
  const [historyPast, setHistoryPast] = useState<WorkspaceProject[]>([]);
  const [historyFuture, setHistoryFuture] = useState<WorkspaceProject[]>([]);

  const initialScene = project.scenes.find((s) => !s.isPrefab) ?? project.scenes[0];
  const [openTabs, setOpenTabs] = useState<EditorTab[]>(() => [
    { id: `tab-scene-${initialScene.id}`, kind: 'scene', title: `${initialScene.name}.scene`, targetId: initialScene.id },
    { id: `tab-code-${initialScene.id}`, kind: 'code', title: `${initialScene.name}.ts`, targetId: initialScene.id },
  ]);
  const [activeTabId, setActiveTabId] = useState<string>(`tab-scene-${initialScene.id}`);
  const [activeSceneId, setActiveSceneId] = useState<string>(initialScene.id);

  const [selectedObjectIds, setSelectedObjectIds] = useState<string[]>(['obj-player']);
  const [selectedFilterId, setSelectedFilterId] = useState<string | null>(null);
  const [activeTool, setActiveTool] = useState<CanvasTool>('select');
  const [zoom, setZoom] = useState<number>(0.75);
  const [showGrid, setShowGrid] = useState<boolean>(true);
  const [showPhysics, setShowPhysics] = useState<boolean>(true);
  const [animateInEditor, setAnimateInEditor] = useState<boolean>(false);
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [frameRequestCounter, setFrameRequestCounter] = useState<number>(0);

  // Blender / Maya Dynamic World Pivot
  const [pivotState, setPivotState] = useState<PivotState>({
    mode: 'center',
    x: 640,
    y: 360,
    editing: false,
  });

  // Isometric 2.5D Studio state
  const [isoTool, setIsoTool] = useState<IsoTool>('none');
  const [isoBrushTile, setIsoBrushTile] = useState<IsoTileTypeId>('moss_stone');
  const [isoOnionSkin, setIsoOnionSkin] = useState<boolean>(true);

  // Context Menu & Shortcuts Modal & Status Announcer
  const [contextMenu, setContextMenu] = useState<ContextMenuState | null>(null);
  const [shortcutsOpen, setShortcutsOpen] = useState<boolean>(false);
  const [statusAnnouncement, setStatusAnnouncement] = useState<string>('');

  const [mcpLogs, setMcpLogs] = useState<McpToolExecutionLog[]>([]);
  const [compilerMessages, setCompilerMessages] = useState<string[]>([
    `[Phaser 4.2 Compiler] Ready · Target Phaser 4.2.0 (TypeScript / ES6)`,
    `[Phaser 4.2 Compiler] Loaded ${initialScene.path} (${flattenObjects(initialScene.objects).length} objects)`,
  ]);
  const [toast, setToast] = useState<string | null>(null);
  const [createDialog, setCreateDialog] = useState<{ open: boolean; isPrefab: boolean; name: string; error: string }>({
    open: false,
    isPrefab: false,
    name: '',
    error: '',
  });

  const dockApiRef = useRef<DockviewApi | null>(null);

  // Persist workspace automatically
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(project));
    } catch {
      // ignore storage quota
    }
  }, [project]);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    setStatusAnnouncement(msg);
    window.setTimeout(() => {
      setToast((curr) => (curr === msg ? null : curr));
    }, 2400);
  }, []);

  const commitProject = useCallback(
    (updater: (prev: WorkspaceProject) => WorkspaceProject, recordHistory = true) => {
      setProject((prev) => {
        const next = updater(prev);
        if (next === prev) return prev;
        if (recordHistory) {
          setHistoryPast((past) => [...past.slice(-29), prev]);
          setHistoryFuture([]);
        }
        return next;
      });
    },
    []
  );

  const activeScene = useMemo(
    () => project.scenes.find((s) => s.id === activeSceneId) ?? project.scenes[0],
    [project.scenes, activeSceneId]
  );

  const activeTab = useMemo(
    () => openTabs.find((t) => t.id === activeTabId) ?? openTabs[0],
    [openTabs, activeTabId]
  );

  // Keep dynamic world pivot synced with selection when mode !== 'custom'
  useEffect(() => {
    if (pivotState.mode === 'custom' || selectedObjectIds.length === 0) return;
    const pt = computeSelectionPivot(activeScene.objects, selectedObjectIds, pivotState.mode);
    setPivotState((prev) =>
      prev.x === pt.x && prev.y === pt.y ? prev : { ...prev, x: pt.x, y: pt.y }
    );
  }, [activeScene.objects, selectedObjectIds, pivotState.mode]);

  const updateActiveScene = useCallback(
    (updater: (scene: SceneDocument) => SceneDocument, recordHistory = true) => {
      commitProject(
        (prev) => ({
          ...prev,
          scenes: prev.scenes.map((s) => (s.id === activeScene.id ? updater(s) : s)),
        }),
        recordHistory
      );
    },
    [activeScene.id, commitProject]
  );

  const handleOpenTab = useCallback((kind: EditorTabKind, targetId: string, title: string) => {
    const id = `tab-${kind}-${targetId}`;
    setOpenTabs((prev) => (prev.some((t) => t.id === id) ? prev : [...prev, { id, kind, title, targetId }]));
    setActiveTabId(id);
    if (kind === 'scene' || kind === 'prefab') {
      setActiveSceneId(targetId);
      setSelectedObjectIds([]);
      setSelectedFilterId(null);
      setIsPlaying(false);
    }
    dockApiRef.current?.getPanel('viewport')?.api.setActive();
  }, []);

  const handleActivateTab = useCallback((tab: EditorTab) => {
    setIsPlaying(false);
    setActiveTabId(tab.id);
    if (tab.kind === 'scene' || tab.kind === 'prefab') {
      setActiveSceneId(tab.targetId);
    }
  }, []);

  const handleCloseTab = useCallback(
    (id: string) => {
      setOpenTabs((prev) => {
        if (prev.length <= 1) return prev;
        const next = prev.filter((t) => t.id !== id);
        if (activeTabId === id) {
          const fallback = next[next.length - 1];
          setActiveTabId(fallback.id);
          if (fallback.kind === 'scene' || fallback.kind === 'prefab') {
            setActiveSceneId(fallback.targetId);
          }
        }
        return next;
      });
    },
    [activeTabId]
  );

  // Undo / Redo
  const handleUndo = useCallback(() => {
    setHistoryPast((past) => {
      if (past.length === 0) return past;
      const previous = past[past.length - 1];
      setProject((curr) => {
        setHistoryFuture((f) => [curr, ...f]);
        return previous;
      });
      return past.slice(0, -1);
    });
  }, []);

  const handleRedo = useCallback(() => {
    setHistoryFuture((future) => {
      if (future.length === 0) return future;
      const nextProj = future[0];
      setProject((curr) => {
        setHistoryPast((p) => [...p, curr]);
        return nextProj;
      });
      return future.slice(1);
    });
  }, []);

  // Object Selection & Mutation Handlers
  const handleSelectObject = useCallback((id: string, additive: boolean) => {
    setSelectedFilterId(null);
    setSelectedObjectIds((prev) =>
      additive ? (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]) : [id]
    );
  }, []);

  const handleSelectIds = useCallback((ids: string[]) => {
    setSelectedObjectIds(ids);
    setSelectedFilterId(null);
  }, []);

  const handleSelectFilter = useCallback((objectId: string, filterId: string) => {
    setSelectedObjectIds([objectId]);
    setSelectedFilterId(filterId);
  }, []);

  const handleUpdateObject = useCallback(
    (id: string, patch: Partial<SceneGameObject>, recordHistory = true) => {
      updateActiveScene(
        (sc) => ({
          ...sc,
          objects: updateObjectInTree(sc.objects, id, (o) => ({ ...o, ...patch })),
        }),
        recordHistory
      );
    },
    [updateActiveScene]
  );

  const handleBatchUpdateObjects = useCallback(
    (patches: Map<string, Partial<SceneGameObject>>, recordHistory = true) => {
      if (patches.size === 0) return;
      updateActiveScene(
        (sc) => {
          let nextObjects = sc.objects;
          patches.forEach((patch, id) => {
            nextObjects = updateObjectInTree(nextObjects, id, (o) => ({ ...o, ...patch }));
          });
          return { ...sc, objects: nextObjects };
        },
        recordHistory
      );
    },
    [updateActiveScene]
  );

  const handleDeleteSelection = useCallback(() => {
    if (selectedFilterId) {
      updateActiveScene((sc) => ({
        ...sc,
        objects: deleteFilterFromTree(sc.objects, selectedFilterId),
      }));
      setSelectedFilterId(null);
      return;
    }
    if (selectedObjectIds.length === 0) return;
    updateActiveScene((sc) => ({
      ...sc,
      objects: deleteObjectsFromTree(sc.objects, new Set(selectedObjectIds)),
    }));
    setSelectedObjectIds([]);
  }, [selectedFilterId, selectedObjectIds, updateActiveScene]);

  const handleDuplicateSelection = useCallback(() => {
    if (selectedObjectIds.length === 0) return;
    const newIds: string[] = [];
    updateActiveScene((sc) => {
      let nextObjects = sc.objects;
      for (const id of selectedObjectIds) {
        const orig = findObjectById(sc.objects, id);
        if (!orig) continue;
        const copy = cloneObjectDeep(orig, 24, 24);
        newIds.push(copy.id);
        nextObjects = addObjectToTree(nextObjects, copy);
      }
      return { ...sc, objects: nextObjects };
    });
    if (newIds.length > 0) setSelectedObjectIds(newIds);
  }, [selectedObjectIds, updateActiveScene]);

  // Real Unity-style Hierarchy, Grouping, Ungrouping & Phaser 4.2 Layers
  const handlePackInContainer = useCallback(() => {
    if (selectedObjectIds.length === 0) return;
    let newContainerId = '';
    updateActiveScene((sc) => {
      const packed = packObjectsInContainer(
        sc.objects,
        selectedObjectIds,
        `container${sc.objects.length + 1}`
      );
      newContainerId = packed.containerId;
      return { ...sc, objects: packed.objects };
    });
    if (newContainerId) {
      setSelectedObjectIds([newContainerId]);
      showToast('Grouped selection into Container (world pose preserved)');
    }
  }, [selectedObjectIds, updateActiveScene, showToast]);

  const handleUngroupSelection = useCallback(() => {
    if (selectedObjectIds.length === 0) return;
    const target = findObjectById(activeScene.objects, selectedObjectIds[0]);
    if (!target || (target.type !== 'Container' && target.type !== 'Layer')) return;
    let promoted: string[] = [];
    updateActiveScene((sc) => {
      const res = ungroupContainerOrLayer(sc.objects, target.id);
      promoted = res.releasedIds;
      return { ...sc, objects: res.objects };
    });
    setSelectedObjectIds(promoted);
    showToast(`Ungrouped ${target.label} (${promoted.length} children promoted)`);
  }, [selectedObjectIds, activeScene.objects, updateActiveScene, showToast]);

  const handleCreateLayer = useCallback(() => {
    let createdLayerId = '';
    updateActiveScene((sc) => {
      const res = createLayerWithObjects(
        sc.objects,
        selectedObjectIds,
        `layer${sc.objects.length + 1}`
      );
      createdLayerId = res.layerId;
      return { ...sc, objects: res.objects };
    });
    if (createdLayerId) {
      setSelectedObjectIds([createdLayerId]);
      showToast(
        selectedObjectIds.length > 0
          ? `Wrapped ${selectedObjectIds.length} objects in Phaser 4.2 Layer`
          : 'Created new Phaser 4.2 Layer'
      );
    }
  }, [selectedObjectIds, updateActiveScene, showToast]);

  const handleReorderRelative = useCallback(
    (sourceId: string, targetId: string, pos: 'before' | 'after' | 'inside') => {
      updateActiveScene((sc) => ({
        ...sc,
        objects: reorderObjectRelative(sc.objects, sourceId, targetId, pos),
      }));
      showToast(pos === 'inside' ? 'Reparented object in hierarchy' : 'Updated render order');
    },
    [updateActiveScene, showToast]
  );

  const handleReparentToRoot = useCallback(
    (sourceId: string) => {
      updateActiveScene((sc) => ({
        ...sc,
        objects: reparentObjects(sc.objects, [sourceId], null),
      }));
      showToast('Moved object to Scene root');
    },
    [updateActiveScene, showToast]
  );

  const handleMoveSelectionToLayer = useCallback(
    (layerId: string | null) => {
      if (selectedObjectIds.length === 0) return;
      updateActiveScene((sc) => ({
        ...sc,
        objects: reparentObjects(sc.objects, selectedObjectIds, layerId),
      }));
      showToast(layerId ? 'Moved selection to Layer' : 'Moved selection to Scene root');
    },
    [selectedObjectIds, updateActiveScene, showToast]
  );

  const handleAlign = useCallback(
    (mode: AlignMode) => {
      if (selectedObjectIds.length === 0) return;
      updateActiveScene((sc) => ({
        ...sc,
        objects: alignSelectedObjects(
          sc.objects,
          selectedObjectIds,
          mode,
          sc.settings.borderWidth,
          sc.settings.borderHeight
        ),
      }));
    },
    [selectedObjectIds, updateActiveScene]
  );

  // Dynamic World Pivot controls
  const handleSetPivotPreset = useCallback(
    (preset: PivotPreset) => {
      const pt = computeSelectionPivot(activeScene.objects, selectedObjectIds, preset, {
        x: pivotState.x,
        y: pivotState.y,
      });
      setPivotState((prev) => ({ ...prev, mode: preset, x: pt.x, y: pt.y }));
      showToast(`World pivot set to ${preset}`);
    },
    [activeScene.objects, selectedObjectIds, pivotState.x, pivotState.y, showToast]
  );

  const handleSetPivotPosition = useCallback((x: number, y: number) => {
    setPivotState((prev) => ({ ...prev, mode: 'custom', x: Math.round(x), y: Math.round(y) }));
  }, []);

  const handleTogglePivotEditing = useCallback(() => {
    setPivotState((prev) => {
      const nextEditing = !prev.editing;
      showToast(nextEditing ? 'Pivot Edit active — drag amber crosshair on canvas' : 'Exited Pivot Edit');
      return { ...prev, editing: nextEditing };
    });
  }, [showToast]);

  // Isometric 2.5D Studio Handlers
  const handleToggleProjection = useCallback(() => {
    const nextProj = activeScene.settings.projection === 'isometric' ? 'orthographic' : 'isometric';
    updateActiveScene((sc) => ({
      ...sc,
      settings: {
        ...sc.settings,
        projection: nextProj,
        isoTileWidth: sc.settings.isoTileWidth ?? 64,
        isoTileHeight: sc.settings.isoTileHeight ?? 32,
        isoElevationStep: sc.settings.isoElevationStep ?? 24,
        isoCols: sc.settings.isoCols ?? 12,
        isoRows: sc.settings.isoRows ?? 12,
      },
      isoTiles: sc.isoTiles ?? {},
      activeElevation: sc.activeElevation ?? 0,
    }));
    showToast(
      nextProj === 'isometric'
        ? 'Switched to Isometric 2.5D Level Studio'
        : 'Switched to Orthographic 2D Mode'
    );
  }, [activeScene.settings.projection, updateActiveScene, showToast]);

  const handleSetActiveElevation = useCallback(
    (z: number) => {
      const clamped = Math.max(0, Math.min(8, z));
      updateActiveScene((sc) => ({ ...sc, activeElevation: clamped }), false);
    },
    [updateActiveScene]
  );

  const handleToggleHiddenElevation = useCallback(
    (z: number) => {
      updateActiveScene((sc) => {
        const curr = new Set(sc.hiddenElevations ?? []);
        if (curr.has(z)) curr.delete(z);
        else curr.add(z);
        return { ...sc, hiddenElevations: Array.from(curr) };
      }, false);
    },
    [updateActiveScene]
  );

  const handlePaintIsoCell = useCallback(
    (ix: number, iy: number, iz: number, mode: 'brush' | 'eraser' | 'fill' | 'eyedropper') => {
      if (mode === 'eyedropper') {
        const existing = activeScene.isoTiles?.[isoKey(ix, iy, iz)];
        if (existing) {
          setIsoBrushTile(existing.tileId);
          setIsoTool('brush');
          showToast(`Picked isometric tile "${existing.tileId}"`);
        }
        return;
      }
      updateActiveScene((sc) => {
        const currentTiles = sc.isoTiles ?? {};
        const { cols, rows } = getIsoMetrics(sc.settings);
        let nextTiles = currentTiles;
        if (mode === 'brush') {
          nextTiles = paintIsoTile(currentTiles, ix, iy, iz, isoBrushTile);
        } else if (mode === 'eraser') {
          nextTiles = eraseIsoTile(currentTiles, ix, iy, iz);
        } else if (mode === 'fill') {
          nextTiles = floodFillIsoTiles(currentTiles, ix, iy, iz, isoBrushTile, cols, rows);
        }
        return { ...sc, isoTiles: nextTiles };
      }, mode === 'fill');
    },
    [activeScene.isoTiles, isoBrushTile, updateActiveScene, showToast]
  );

  const handleExportTiledJSON = useCallback(() => {
    const tmj = serializeTiledIsoJSON(activeScene);
    const blob = new Blob([tmj], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${activeScene.name}.tmj`;
    a.click();
    URL.revokeObjectURL(url);
    showToast(`Exported Tiled Isometric Map (${activeScene.name}.tmj)`);
  }, [activeScene, showToast]);

  // Add Objects / Textures / Prefabs / Filters
  const addObjAt = useCallback(
    (newObj: SceneGameObject) => {
      updateActiveScene((sc) => {
        let objToAdd = newObj;
        if (sc.settings.projection === 'isometric' && newObj.type !== 'Layer') {
          const iz = sc.activeElevation ?? 0;
          const iso = screenToIso(newObj.x, newObj.y, iz, sc.settings);
          const { cols, rows } = getIsoMetrics(sc.settings);
          const ix = Math.max(0, Math.min(cols - 1, iso.ix));
          const iy = Math.max(0, Math.min(rows - 1, iso.iy));
          const pt = isoToScreen(ix, iy, iz, sc.settings);
          objToAdd = {
            ...newObj,
            x: Math.round(pt.x),
            y: Math.round(pt.y - 12),
            isoCoords: { ix, iy, iz },
            depth: computeIsoDepth(ix, iy, iz, 5),
          };
        }
        return {
          ...sc,
          objects: addObjectToTree(sc.objects, objToAdd),
        };
      });
      setSelectedObjectIds([newObj.id]);
      setSelectedFilterId(null);
    },
    [updateActiveScene]
  );

  const handleQuickAddObject = useCallback(
    (type: PhaserObjectType, x?: number, y?: number) => {
      if (activeTab?.kind !== 'scene' && activeTab?.kind !== 'prefab') {
        handleOpenTab(activeScene.isPrefab ? 'prefab' : 'scene', activeScene.id, `${activeScene.name}.scene`);
      }
      const cx = x ?? Math.round(activeScene.settings.borderWidth / 2);
      const cy = y ?? Math.round(activeScene.settings.borderHeight / 2);
      const obj = createGameObject(type, { x: cx, y: cy });
      addObjAt(obj);
      showToast(`Added ${obj.label} (${type})`);
    },
    [activeTab?.kind, activeScene, handleOpenTab, addObjAt, showToast]
  );

  const handleQuickAddTexture = useCallback(
    (textureKey: string, isSpritesheet: boolean, x?: number, y?: number) => {
      if (activeTab?.kind !== 'scene' && activeTab?.kind !== 'prefab') {
        handleOpenTab(activeScene.isPrefab ? 'prefab' : 'scene', activeScene.id, `${activeScene.name}.scene`);
      }
      const cx = x ?? Math.round(activeScene.settings.borderWidth / 2);
      const cy = y ?? Math.round(activeScene.settings.borderHeight / 2);
      const asset = project.assetPack.sections
        .flatMap((s) => s.files)
        .find((f) => f.key === textureKey);
      const w = asset?.frameWidth ?? Math.min(256, asset?.width ?? 96);
      const h = asset?.frameHeight ?? Math.min(256, asset?.height ?? 96);
      const obj = createGameObject(isSpritesheet ? 'Sprite' : 'Image', {
        label: `${textureKey}_${Math.floor(Math.random() * 90 + 10)}`,
        x: cx,
        y: cy,
        width: w,
        height: h,
        textureKey,
        frame: 0,
      });
      addObjAt(obj);
      showToast(`Added ${textureKey} to ${activeScene.name}`);
    },
    [activeTab?.kind, activeScene, project.assetPack, handleOpenTab, addObjAt, showToast]
  );

  const handleQuickAddPrefab = useCallback(
    (prefabId: string, x?: number, y?: number) => {
      if (activeTab?.kind !== 'scene' && activeTab?.kind !== 'prefab') {
        handleOpenTab(activeScene.isPrefab ? 'prefab' : 'scene', activeScene.id, `${activeScene.name}.scene`);
      }
      const prefab = project.scenes.find((s) => s.id === prefabId);
      if (!prefab) return;
      const root = prefab.objects[0];
      const cx = x ?? Math.round(activeScene.settings.borderWidth / 2);
      const cy = y ?? Math.round(activeScene.settings.borderHeight / 2);
      const defaults: Record<string, string | number | boolean> = {};
      for (const p of prefab.prefabUserProperties) defaults[p.name] = p.defaultValue;

      const inst = createGameObject('PrefabInstance', {
        label: `${prefab.name.charAt(0).toLowerCase()}${prefab.name.slice(1)}_${Math.floor(Math.random() * 90 + 10)}`,
        prefabId: prefab.id,
        prefabProps: defaults,
        x: cx,
        y: cy,
        width: root?.width ?? 48,
        height: root?.height ?? 48,
        textureKey: root?.textureKey ?? 'coin_sheet',
        frame: root?.frame ?? 0,
        animationKey: root?.animationKey,
        animationPlayOnAwake: root?.animationPlayOnAwake,
        filters: root ? root.filters.map((f) => ({ ...f, id: genId('flt') })) : [],
        arcadeBody: root?.arcadeBody ? { ...root.arcadeBody } : undefined,
        components: root
          ? root.components.map((c) => ({ ...c, id: genId('att'), properties: { ...c.properties } }))
          : [],
      });
      addObjAt(inst);
      showToast(`Instantiated Prefab ${prefab.name}`);
    },
    [activeTab?.kind, project.scenes, activeScene, handleOpenTab, addObjAt, showToast]
  );

  const handleAddFilter = useCallback(
    (objectId: string, filterType: Phaser4FilterType) => {
      let createdFilterId = '';
      updateActiveScene((sc) => {
        const res = addFilterToObject(sc.objects, objectId, filterType);
        createdFilterId = res.filter.id;
        return { ...sc, objects: res.objects };
      });
      if (createdFilterId) {
        setSelectedObjectIds([objectId]);
        setSelectedFilterId(createdFilterId);
        showToast(`Attached Phaser 4.2 ${filterType} filter`);
      }
    },
    [updateActiveScene, showToast]
  );

  const handleDropBlock = useCallback(
    (payload: { kind: string; value: string }, worldX: number, worldY: number) => {
      if (payload.kind === 'object') {
        handleQuickAddObject(payload.value as PhaserObjectType, worldX, worldY);
      } else if (payload.kind === 'texture') {
        const asset = project.assetPack.sections
          .flatMap((s) => s.files)
          .find((f) => f.key === payload.value);
        handleQuickAddTexture(payload.value, asset?.type === 'spritesheet', worldX, worldY);
      } else if (payload.kind === 'prefab') {
        handleQuickAddPrefab(payload.value, worldX, worldY);
      }
    },
    [handleQuickAddObject, handleQuickAddTexture, handleQuickAddPrefab, project.assetPack]
  );

  // Compile Action
  const handleCompile = useCallback(() => {
    const code = compileSceneToCode(activeScene, project);
    const ext = activeScene.settings.compilerOutputLanguage === 'TypeScript' ? 'ts' : 'js';
    const lineCount = code.split('\n').length;
    const timestamp = new Date().toLocaleTimeString();
    setCompilerMessages((prev) => [
      `[${timestamp}] Compiled ${activeScene.path} → ${activeScene.name}.${ext} (${lineCount} lines, 0 errors)`,
      ...prev.slice(0, 19),
    ]);
    handleOpenTab('code', activeScene.id, `${activeScene.name}.${ext}`);
    showToast(`Compiled ${activeScene.name}.${ext} (${lineCount} lines)`);
  }, [activeScene, project, handleOpenTab, showToast]);

  // MCP Tool Execution
  const handleExecuteMcpTool = useCallback(
    (toolName: string, args: Record<string, unknown>) => {
      const res = executeMcpTool(project, activeScene.id, toolName, args);
      const log: McpToolExecutionLog = {
        id: genId('mcp'),
        timestamp: new Date().toLocaleTimeString(),
        toolName,
        args,
        ok: res.ok,
        result: res.output,
      };
      setMcpLogs((prev) => [log, ...prev.slice(0, 24)]);
      if (res.ok && res.project !== project) {
        commitProject(() => res.project, true);
      }
      if (res.createdSceneId) {
        const created = res.project.scenes.find((s) => s.id === res.createdSceneId);
        if (created) {
          handleOpenTab(created.isPrefab ? 'prefab' : 'scene', created.id, `${created.name}.scene`);
        }
      }
      showToast(res.ok ? `MCP ${toolName} succeeded` : `MCP ${toolName} failed`);
    },
    [project, activeScene.id, commitProject, handleOpenTab, showToast]
  );

  // Dockview Layout Presets & Floating Pop-Out Windows
  const handleApplyLayoutPreset = useCallback(
    (preset: LayoutPresetId) => {
      const api = dockApiRef.current;
      if (!api) return;
      buildDockviewPreset(api, preset);
      if (preset === 'isometric') {
        const isoScene = project.scenes.find((s) => s.settings.projection === 'isometric');
        if (isoScene) {
          handleOpenTab('scene', isoScene.id, `${isoScene.name}.scene`);
        }
      }
      showToast(`Applied ${preset} Dockview layout`);
    },
    [project.scenes, handleOpenTab, showToast]
  );

  const handleFloatPanel = useCallback(
    (panelId: string) => {
      const api = dockApiRef.current;
      if (!api) return;
      let panel = api.getPanel(panelId);
      if (!panel) {
        const titles: Record<string, string> = {
          outline: 'Outline',
          files: 'Files',
          inspector: 'Inspector',
          blocks: 'Blocks',
          mcp: 'Phaser MCP',
          output: 'Compiler Output',
        };
        panel = api.addPanel({
          id: panelId,
          component: panelId,
          title: titles[panelId] ?? panelId,
        });
      }
      const x = panelId === 'inspector' ? Math.max(80, window.innerWidth - 420) : 140;
      const y = 84;
      const width = panelId === 'mcp' ? 680 : 360;
      const height = panelId === 'blocks' || panelId === 'mcp' ? 320 : 520;
      api.addFloatingGroup(panel, { x, y, width, height });
      showToast(`Popped out ${panel.title} floating window`);
    },
    [showToast]
  );

  const handleDockReady = useCallback((event: DockviewReadyEvent) => {
    const api = event.api;
    dockApiRef.current = api;

    let restored = false;
    try {
      const saved = localStorage.getItem(LAYOUT_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        api.fromJSON(parsed);
        if (api.getPanel('viewport') && api.getPanel('inspector') && api.getPanel('outline')) {
          restored = true;
        }
      }
    } catch {
      restored = false;
    }

    if (!restored) {
      buildDockviewPreset(api, 'default');
    }

    api.onDidLayoutChange(() => {
      try {
        localStorage.setItem(LAYOUT_STORAGE_KEY, JSON.stringify(api.toJSON()));
      } catch {
        // ignore quota errors
      }
    });
  }, []);

  // New Scene / Prefab Dialog Submit
  const handleCreateSceneOrPrefab = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = createDialog.name.trim().replace(/[^a-zA-Z0-9_]/g, '');
    if (!clean) {
      setCreateDialog((d) => ({ ...d, error: 'Enter a valid class name (letters, numbers, underscore).' }));
      return;
    }
    const id = genId(createDialog.isPrefab ? 'prefab' : 'scene');
    const newDoc: SceneDocument = {
      id,
      name: clean,
      path: `${createDialog.isPrefab ? 'prefabs' : 'scenes'}/${clean}.scene`,
      isPrefab: createDialog.isPrefab,
      prefabUserProperties: createDialog.isPrefab
        ? [{ name: 'speed', label: 'Speed', type: 'number', defaultValue: 120 }]
        : [],
      settings: {
        sceneKey: clean,
        borderWidth: createDialog.isPrefab ? 256 : 1280,
        borderHeight: createDialog.isPrefab ? 256 : 720,
        backgroundColor: '#0e1726',
        snapEnabled: true,
        snapWidth: 16,
        snapHeight: 16,
        compilerOutputLanguage: 'TypeScript',
        superClassName: createDialog.isPrefab ? 'Phaser.GameObjects.Sprite' : 'Phaser.Scene',
        exportClass: true,
        autoCompile: true,
        createMethodName: 'editorCreate',
        preloadMethodName: 'editorPreload',
        generateAwakeHandler: !createDialog.isPrefab,
        projection: 'orthographic',
      },
      objects: createDialog.isPrefab
        ? [createGameObject('Sprite', { label: `${clean.charAt(0).toLowerCase()}${clean.slice(1)}Root`, scope: 'CLASS', x: 128, y: 128, textureKey: 'hero_sheet' })]
        : [createGameObject('Text', { label: 'titleText', scope: 'CLASS', x: 640, y: 360, text: clean, fontSize: 36 })],
      lists: [],
      userCode: createDialog.isPrefab
        ? `  // Custom ${clean} prefab code`
        : `  create(): void {\n    this.editorCreate();\n  }`,
    };
    commitProject((prev) => ({ ...prev, scenes: [...prev.scenes, newDoc] }));
    handleOpenTab(createDialog.isPrefab ? 'prefab' : 'scene', id, `${clean}.scene`);
    setCreateDialog({ open: false, isPrefab: false, name: '', error: '' });
    showToast(`Created ${newDoc.path}`);
  };

  // Export / Import Project Bundle
  const handleExportBundle = () => {
    const blob = new Blob([JSON.stringify(project, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${project.name}.phaser4.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast(`Exported ${project.name}.phaser4.json`);
  };

  const handleImportBundle = (jsonText: string) => {
    try {
      const parsed = JSON.parse(jsonText) as WorkspaceProject;
      if (!parsed || !Array.isArray(parsed.scenes) || parsed.scenes.length === 0) {
        showToast('Invalid project bundle JSON');
        return;
      }
      commitProject(() => parsed);
      const first = parsed.scenes[0];
      setActiveSceneId(first.id);
      setOpenTabs([{ id: `tab-scene-${first.id}`, kind: first.isPrefab ? 'prefab' : 'scene', title: `${first.name}.scene`, targetId: first.id }]);
      setActiveTabId(`tab-scene-${first.id}`);
      showToast(`Imported project "${parsed.name}"`);
    } catch {
      showToast('Failed to parse project JSON');
    }
  };

  const handleResetDemo = () => {
    const fresh = createDefaultProject();
    localStorage.removeItem(STORAGE_KEY);
    localStorage.removeItem(LAYOUT_STORAGE_KEY);
    commitProject(() => fresh, false);
    setHistoryPast([]);
    setHistoryFuture([]);
    const lvl1 = fresh.scenes.find((s) => !s.isPrefab) ?? fresh.scenes[0];
    setActiveSceneId(lvl1.id);
    setOpenTabs([
      { id: `tab-scene-${lvl1.id}`, kind: 'scene', title: `${lvl1.name}.scene`, targetId: lvl1.id },
      { id: `tab-code-${lvl1.id}`, kind: 'code', title: `${lvl1.name}.ts`, targetId: lvl1.id },
    ]);
    setActiveTabId(`tab-scene-${lvl1.id}`);
    setSelectedObjectIds(['obj-player']);
    setSelectedFilterId(null);
    setIsPlaying(false);
    if (dockApiRef.current) {
      buildDockviewPreset(dockApiRef.current, 'default');
    }
    showToast('Reset to default Phaser 4.2 project & layout');
  };

  // Global IDE Keyboard Shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (isPlaying) return;
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;

      const key = e.key.toLowerCase();
      const isIso = activeScene.settings.projection === 'isometric';

      if (e.key === '?') {
        e.preventDefault();
        setShortcutsOpen((v) => !v);
      } else if ((e.metaKey || e.ctrlKey) && key === 'z') {
        e.preventDefault();
        if (e.shiftKey) handleRedo();
        else handleUndo();
      } else if ((e.metaKey || e.ctrlKey) && key === 'y') {
        e.preventDefault();
        handleRedo();
      } else if ((e.metaKey || e.ctrlKey) && key === 'd') {
        e.preventDefault();
        handleDuplicateSelection();
      } else if ((e.metaKey || e.ctrlKey) && key === 'g') {
        e.preventDefault();
        if (e.shiftKey) handleUngroupSelection();
        else handlePackInContainer();
      } else if (e.key === 'Delete' || e.key === 'Backspace') {
        e.preventDefault();
        handleDeleteSelection();
      } else if (key === 't' && !e.ctrlKey && !e.metaKey) {
        setActiveTool('select');
        if (isIso) setIsoTool('none');
      } else if (key === 'm' && !e.ctrlKey && !e.metaKey) {
        setActiveTool('marquee');
        if (isIso) setIsoTool('none');
      } else if (key === 's' && !e.ctrlKey && !e.metaKey) {
        setActiveTool('scale');
      } else if (key === 'r' && !e.ctrlKey && !e.metaKey) {
        setActiveTool('rotate');
      } else if (key === 'o' && !e.ctrlKey && !e.metaKey) {
        setActiveTool('origin');
      } else if (key === 'h' && !e.ctrlKey && !e.metaKey) {
        setActiveTool('pan');
      } else if ((key === 'd' || key === 'p') && !e.ctrlKey && !e.metaKey) {
        e.preventDefault();
        handleTogglePivotEditing();
      } else if (key === 'f' && !e.ctrlKey && !e.metaKey) {
        e.preventDefault();
        setFrameRequestCounter((c) => c + 1);
      } else if (isIso && key === 'b' && !e.ctrlKey && !e.metaKey) {
        setIsoTool('brush');
      } else if (isIso && key === 'e' && !e.ctrlKey && !e.metaKey) {
        setIsoTool('eraser');
      } else if (isIso && key === 'g' && !e.ctrlKey && !e.metaKey) {
        setIsoTool('fill');
      } else if (isIso && key === 'i' && !e.ctrlKey && !e.metaKey) {
        setIsoTool('eyedropper');
      } else if (isIso && e.key === '[') {
        handleSetActiveElevation((activeScene.activeElevation ?? 0) - 1);
      } else if (isIso && e.key === ']') {
        handleSetActiveElevation((activeScene.activeElevation ?? 0) + 1);
      } else if (e.key === 'Escape') {
        if (shortcutsOpen) setShortcutsOpen(false);
        else if (contextMenu) setContextMenu(null);
        else if (pivotState.editing) setPivotState((p) => ({ ...p, editing: false }));
        else {
          setSelectedObjectIds([]);
          setSelectedFilterId(null);
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    isPlaying,
    activeScene.settings.projection,
    activeScene.activeElevation,
    shortcutsOpen,
    contextMenu,
    pivotState.editing,
    handleUndo,
    handleRedo,
    handleDuplicateSelection,
    handleDeleteSelection,
    handlePackInContainer,
    handleUngroupSelection,
    handleTogglePivotEditing,
    handleSetActiveElevation,
  ]);

  const selectedObject =
    selectedObjectIds.length > 0 ? findObjectById(activeScene.objects, selectedObjectIds[0]) : null;
  const selectedFilterInfo = selectedFilterId
    ? findFilterById(activeScene.objects, selectedFilterId)
    : null;
  const canUngroup = selectedObject?.type === 'Container' || selectedObject?.type === 'Layer';
  const sceneLayers = useMemo(
    () => flattenObjects(activeScene.objects).filter((o) => o.type === 'Layer'),
    [activeScene.objects]
  );

  const handleOpenContextMenu = useCallback((e: React.MouseEvent, targetId: string | null) => {
    setContextMenu({ x: e.clientX, y: e.clientY, targetId });
  }, []);

  const workbenchValue: WorkbenchContextValue = useMemo(
    () => ({
      project,
      activeScene,
      openTabs,
      activeTab,
      selectedObjectIds,
      selectedFilterId,
      selectedObject,
      selectedFilterInfo,
      activeTool,
      zoom,
      showGrid,
      showPhysics,
      animateInEditor,
      isPlaying,
      frameRequestCounter,
      pivotState,
      onSetPivotPreset: handleSetPivotPreset,
      onSetPivotPosition: handleSetPivotPosition,
      onTogglePivotEditing: handleTogglePivotEditing,
      isoTool,
      isoBrushTile,
      isoOnionSkin,
      onSetIsoTool: setIsoTool,
      onSetIsoBrushTile: setIsoBrushTile,
      onSetIsoOnionSkin: setIsoOnionSkin,
      onSetActiveElevation: handleSetActiveElevation,
      onToggleHiddenElevation: handleToggleHiddenElevation,
      onPaintIsoCell: handlePaintIsoCell,
      onExportTiledJSON: handleExportTiledJSON,
      onOpenTab: handleOpenTab,
      onCloseTab: handleCloseTab,
      onActivateTab: handleActivateTab,
      onSelectObject: handleSelectObject,
      onSelectIds: handleSelectIds,
      onSelectFilter: handleSelectFilter,
      onToggleVisibility: (id) => {
        const obj = findObjectById(activeScene.objects, id);
        if (obj) handleUpdateObject(id, { editorVisible: obj.editorVisible === false ? true : false });
      },
      onToggleLock: (id) => {
        const obj = findObjectById(activeScene.objects, id);
        if (obj) handleUpdateObject(id, { locked: !obj.locked });
      },
      onMoveRenderOrder: (id, dir) =>
        updateActiveScene((sc) => ({
          ...sc,
          objects: moveObjectInRenderList(sc.objects, id, dir),
        })),
      onReorderRelative: handleReorderRelative,
      onReparentToRoot: handleReparentToRoot,
      onPackInContainer: handlePackInContainer,
      onUngroupSelection: handleUngroupSelection,
      onCreateLayer: handleCreateLayer,
      onOpenContextMenu: handleOpenContextMenu,
      onUpdateObject: handleUpdateObject,
      onBatchUpdateObjects: handleBatchUpdateObjects,
      onDropBlock: handleDropBlock,
      onZoomChange: setZoom,
      onStopPlay: () => setIsPlaying(false),
      onAddFilter: handleAddFilter,
      onUpdateFilter: (filterId, patch) =>
        updateActiveScene((sc) => ({
          ...sc,
          objects: updateFilterInTree(sc.objects, filterId, (f) => ({ ...f, ...patch })),
        })),
      onDeleteFilter: (filterId) => {
        updateActiveScene((sc) => ({
          ...sc,
          objects: deleteFilterFromTree(sc.objects, filterId),
        }));
        if (selectedFilterId === filterId) setSelectedFilterId(null);
      },
      onUpdateSceneSettings: (patch: Partial<SceneSettings>) =>
        updateActiveScene((sc) => ({
          ...sc,
          settings: { ...sc.settings, ...patch },
        })),
      onUpdatePrefabProperties: (props: UserPropertyDef[]) =>
        updateActiveScene((sc) => ({
          ...sc,
          prefabUserProperties: props,
        })),
      onUpdateAssetPack: (nextPack) =>
        commitProject((prev) => ({ ...prev, assetPack: nextPack })),
      onUpdateAnimations: (nextAnims) =>
        commitProject((prev) => ({ ...prev, animations: nextAnims })),
      onUpdateComponents: (nextComps) =>
        commitProject((prev) => ({ ...prev, userComponents: nextComps })),
      onNewScene: () => setCreateDialog({ open: true, isPrefab: false, name: 'Level2', error: '' }),
      onNewPrefab: () => setCreateDialog({ open: true, isPrefab: true, name: 'EnemyPrefab', error: '' }),
      mcpLogs,
      compilerMessages,
      onQuickAddObject: handleQuickAddObject,
      onQuickAddTexture: handleQuickAddTexture,
      onQuickAddPrefab: handleQuickAddPrefab,
      onQuickAddFilter: (filterType) => {
        const targetId = selectedObjectIds[0] ?? activeScene.objects[0]?.id;
        if (targetId) handleAddFilter(targetId, filterType);
      },
      onExecuteMcpTool: handleExecuteMcpTool,
      onOpenCodeTab: handleCompile,
      onFloatPanel: handleFloatPanel,
    }),
    [
      project,
      activeScene,
      openTabs,
      activeTab,
      selectedObjectIds,
      selectedFilterId,
      selectedObject,
      selectedFilterInfo,
      activeTool,
      zoom,
      showGrid,
      showPhysics,
      animateInEditor,
      isPlaying,
      frameRequestCounter,
      pivotState,
      handleSetPivotPreset,
      handleSetPivotPosition,
      handleTogglePivotEditing,
      isoTool,
      isoBrushTile,
      isoOnionSkin,
      handleSetActiveElevation,
      handleToggleHiddenElevation,
      handlePaintIsoCell,
      handleExportTiledJSON,
      handleOpenTab,
      handleCloseTab,
      handleActivateTab,
      handleSelectObject,
      handleSelectIds,
      handleSelectFilter,
      handleUpdateObject,
      updateActiveScene,
      handleReorderRelative,
      handleReparentToRoot,
      handlePackInContainer,
      handleUngroupSelection,
      handleCreateLayer,
      handleOpenContextMenu,
      handleBatchUpdateObjects,
      handleDropBlock,
      handleAddFilter,
      commitProject,
      mcpLogs,
      compilerMessages,
      handleQuickAddObject,
      handleQuickAddTexture,
      handleQuickAddPrefab,
      handleExecuteMcpTool,
      handleCompile,
      handleFloatPanel,
    ]
  );

  const contextTargetObj = contextMenu?.targetId
    ? findObjectById(activeScene.objects, contextMenu.targetId)
    : selectedObject;

  return (
    <div className="h-screen w-screen flex flex-col bg-[#141518] text-zinc-100 overflow-hidden">
      <TopToolbar
        projectName={project.name}
        activeSceneName={`${activeScene.name}.scene`}
        projection={activeScene.settings.projection ?? 'orthographic'}
        onToggleProjection={handleToggleProjection}
        activeTool={activeTool}
        onSelectTool={setActiveTool}
        pivotEditing={pivotState.editing}
        onTogglePivotEdit={handleTogglePivotEditing}
        canUndo={historyPast.length > 0}
        canRedo={historyFuture.length > 0}
        onUndo={handleUndo}
        onRedo={handleRedo}
        hasSelection={selectedObjectIds.length > 0 || Boolean(selectedFilterId)}
        selectionCount={selectedObjectIds.length}
        canUngroup={canUngroup}
        onDuplicate={handleDuplicateSelection}
        onDelete={handleDeleteSelection}
        onPackInContainer={handlePackInContainer}
        onUngroup={handleUngroupSelection}
        onCreateLayer={handleCreateLayer}
        onAlign={handleAlign}
        snapEnabled={activeScene.settings.snapEnabled}
        onToggleSnap={() =>
          updateActiveScene((sc) => ({
            ...sc,
            settings: { ...sc.settings, snapEnabled: !sc.settings.snapEnabled },
          }))
        }
        showGrid={showGrid}
        onToggleGrid={() => setShowGrid((v) => !v)}
        showPhysics={showPhysics}
        onTogglePhysics={() => setShowPhysics((v) => !v)}
        animateInEditor={animateInEditor}
        onToggleAnimate={() => setAnimateInEditor((v) => !v)}
        zoom={zoom}
        onZoomChange={setZoom}
        isPlaying={isPlaying}
        onTogglePlay={() => setIsPlaying((p) => !p)}
        onCompile={handleCompile}
        onNewScene={() => setCreateDialog({ open: true, isPrefab: false, name: 'Level2', error: '' })}
        onNewPrefab={() => setCreateDialog({ open: true, isPrefab: true, name: 'EnemyPrefab', error: '' })}
        onExportBundle={handleExportBundle}
        onImportBundle={handleImportBundle}
        onResetDemo={handleResetDemo}
        onApplyLayoutPreset={handleApplyLayoutPreset}
        onFloatPanel={handleFloatPanel}
        onOpenShortcuts={() => setShortcutsOpen(true)}
      />

      {/* Dockable & Floating IDE Workbench */}
      <WorkbenchContext.Provider value={workbenchValue}>
        <div className="flex-1 flex min-h-0 overflow-hidden relative">
          <DockviewReact
            className="dockview-theme-phaser flex-1 min-h-0"
            components={DOCK_COMPONENTS}
            defaultTabComponent={DockTab}
            rightHeaderActionsComponent={PanelHeaderActions}
            proportionalLayout={false}
            onReady={handleDockReady}
          />
        </div>
      </WorkbenchContext.Provider>

      {/* Right-Click Context Menu */}
      <ContextMenu
        menu={contextMenu}
        selectedIds={selectedObjectIds}
        targetObj={contextTargetObj}
        layers={sceneLayers}
        pivotEditing={pivotState.editing}
        onClose={() => setContextMenu(null)}
        onGroup={handlePackInContainer}
        onUngroup={handleUngroupSelection}
        onCreateLayer={handleCreateLayer}
        onMoveToLayer={handleMoveSelectionToLayer}
        onDuplicate={handleDuplicateSelection}
        onDelete={handleDeleteSelection}
        onTogglePivotEdit={handleTogglePivotEditing}
        onFrameScene={() => setFrameRequestCounter((c) => c + 1)}
      />

      {/* Keyboard Shortcuts Reference Modal (?) */}
      <ShortcutsModal open={shortcutsOpen} onClose={() => setShortcutsOpen(false)} />

      {/* New Scene / Prefab Modal */}
      {createDialog.open && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="create-dialog-title"
          className="fixed inset-0 bg-black/60 flex items-center justify-center z-50 p-4"
        >
          <form
            onSubmit={handleCreateSceneOrPrefab}
            className="w-full max-w-sm bg-[#1f2229] border border-[#323642] rounded-lg shadow-2xl p-5 space-y-4"
          >
            <h2 id="create-dialog-title" className="text-sm font-semibold text-zinc-100">
              {createDialog.isPrefab ? 'Create New Prefab (.scene)' : 'Create New Scene (.scene)'}
            </h2>
            <label className="flex flex-col gap-1.5">
              <span className="text-xs text-zinc-400">Class Name</span>
              <input
                type="text"
                autoFocus
                value={createDialog.name}
                onChange={(e) => setCreateDialog((d) => ({ ...d, name: e.target.value, error: '' }))}
                placeholder={createDialog.isPrefab ? 'EnemyPrefab' : 'Level2'}
                className="bg-[#141518] border border-[#2d313c] rounded px-3 py-1.5 text-xs font-mono text-zinc-100 focus:outline-none focus:border-sky-500"
              />
              {createDialog.error && <span className="text-xs text-rose-400">{createDialog.error}</span>}
            </label>
            <div className="flex justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setCreateDialog({ open: false, isPrefab: false, name: '', error: '' })}
                className="px-3 py-1.5 rounded text-xs font-medium bg-[#272b35] hover:bg-[#323746] text-zinc-300"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-3 py-1.5 rounded text-xs font-semibold bg-sky-600 hover:bg-sky-500 text-white"
              >
                Create
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Subtle Transient Action Toast */}
      {toast && (
        <div
          role="status"
          className="fixed top-13 left-1/2 -translate-x-1/2 px-3 py-1.5 rounded bg-[#232732] border border-sky-500/40 text-xs text-zinc-100 shadow-lg z-40 pointer-events-none whitespace-nowrap"
        >
          {toast}
        </div>
      )}

      {/* Visually-hidden Accessibility Live Region */}
      <div className="sr-only" aria-live="polite" aria-atomic="true">
        {statusAnnouncement}
      </div>
    </div>
  );
}
