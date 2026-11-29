import React, { useState } from 'react';
import {
  ChevronRight,
  ChevronDown,
  Eye,
  EyeOff,
  Lock,
  Unlock,
  Image as ImageIcon,
  Type,
  Box,
  Layers,
  Sparkles,
  Package,
  FolderOpen,
  FileCode2,
  Film,
  Puzzle,
  Search,
  ArrowUp,
  ArrowDown,
  Wand2,
  Circle,
  Square,
  Triangle,
  List,
  Plus,
  FolderPlus,
  FolderMinus,
  Hexagon,
  Folder,
} from 'lucide-react';
import type {
  EditorTabKind,
  PhaserObjectType,
  SceneDocument,
  SceneGameObject,
  WorkspaceProject,
} from '../editor/types';

function getObjectIcon(type: PhaserObjectType) {
  switch (type) {
    case 'Image':
    case 'ArcadeImage':
    case 'TileSprite':
    case 'NineSlice':
      return <ImageIcon className="w-3.5 h-3.5 text-sky-400 shrink-0" />;
    case 'Sprite':
    case 'ArcadeSprite':
      return <Film className="w-3.5 h-3.5 text-emerald-400 shrink-0" />;
    case 'Text':
      return <Type className="w-3.5 h-3.5 text-zinc-300 shrink-0" />;
    case 'Container':
      return <Folder className="w-3.5 h-3.5 text-indigo-400 shrink-0" />;
    case 'Layer':
      return <Layers className="w-3.5 h-3.5 text-cyan-400 shrink-0" />;
    case 'PrefabInstance':
      return <Package className="w-3.5 h-3.5 text-amber-400 shrink-0" />;
    case 'ParticleEmitter':
      return <Sparkles className="w-3.5 h-3.5 text-cyan-300 shrink-0" />;
    case 'Ellipse':
      return <Circle className="w-3.5 h-3.5 text-violet-400 shrink-0" />;
    case 'Triangle':
      return <Triangle className="w-3.5 h-3.5 text-violet-400 shrink-0" />;
    case 'Rectangle':
      return <Square className="w-3.5 h-3.5 text-violet-400 shrink-0" />;
    default:
      return <Box className="w-3.5 h-3.5 text-zinc-400 shrink-0" />;
  }
}

export interface OutlinePanelProps {
  activeScene: SceneDocument;
  selectedObjectIds: string[];
  selectedFilterId: string | null;
  onSelectObject: (id: string, additive: boolean) => void;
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
}

export const OutlinePanel: React.FC<OutlinePanelProps> = ({
  activeScene,
  selectedObjectIds,
  selectedFilterId,
  onSelectObject,
  onSelectFilter,
  onToggleVisibility,
  onToggleLock,
  onMoveRenderOrder,
  onReorderRelative,
  onReparentToRoot,
  onPackInContainer,
  onUngroupSelection,
  onCreateLayer,
  onOpenContextMenu,
}) => {
  const [search, setSearch] = useState('');
  const [collapsedIds, setCollapsedIds] = useState<Set<string>>(new Set());
  const [dragSourceId, setDragSourceId] = useState<string | null>(null);
  const [dropHint, setDropHint] = useState<{ targetId: string; pos: 'before' | 'after' | 'inside' } | null>(null);
  const [rootDropActive, setRootDropActive] = useState(false);

  const toggleCollapse = (id: string) => {
    setCollapsedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const query = search.trim().toLowerCase();

  const renderTreeNodes = (nodes: SceneGameObject[], depth = 0) => {
    return nodes.map((obj) => {
      const isContainerOrLayer = obj.type === 'Container' || obj.type === 'Layer';
      const hasChildren = (obj.children && obj.children.length > 0) || obj.filters.length > 0;
      const isCollapsed = collapsedIds.has(obj.id);
      const isSelected = selectedObjectIds.includes(obj.id) && !selectedFilterId;
      const matchesSearch =
        !query ||
        obj.label.toLowerCase().includes(query) ||
        obj.type.toLowerCase().includes(query) ||
        obj.filters.some((f) => f.label.toLowerCase().includes(query) || f.type.toLowerCase().includes(query));

      if (!matchesSearch && !(obj.children && obj.children.length > 0)) {
        return null;
      }

      const isDropBefore = dropHint?.targetId === obj.id && dropHint.pos === 'before';
      const isDropAfter = dropHint?.targetId === obj.id && dropHint.pos === 'after';
      const isDropInside = dropHint?.targetId === obj.id && dropHint.pos === 'inside';

      return (
        <div
          key={obj.id}
          role="treeitem"
          aria-selected={isSelected}
          aria-expanded={hasChildren ? !isCollapsed : undefined}
        >
          <div
            draggable
            onDragStart={(e) => {
              setDragSourceId(obj.id);
              e.dataTransfer.setData('application/phaser-outline-id', obj.id);
              e.dataTransfer.effectAllowed = 'move';
            }}
            onDragEnd={() => {
              setDragSourceId(null);
              setDropHint(null);
              setRootDropActive(false);
            }}
            onDragOver={(e) => {
              if (!dragSourceId || dragSourceId === obj.id) return;
              e.preventDefault();
              e.dataTransfer.dropEffect = 'move';
              const rect = e.currentTarget.getBoundingClientRect();
              const ratio = (e.clientY - rect.top) / Math.max(1, rect.height);
              let pos: 'before' | 'after' | 'inside';
              if (isContainerOrLayer && ratio > 0.25 && ratio < 0.75) {
                pos = 'inside';
              } else if (ratio < 0.5) {
                pos = 'before';
              } else {
                pos = 'after';
              }
              setDropHint({ targetId: obj.id, pos });
            }}
            onDrop={(e) => {
              e.preventDefault();
              e.stopPropagation();
              const srcId = e.dataTransfer.getData('application/phaser-outline-id') || dragSourceId;
              if (srcId && srcId !== obj.id && dropHint?.targetId === obj.id) {
                onReorderRelative(srcId, obj.id, dropHint.pos);
              }
              setDragSourceId(null);
              setDropHint(null);
            }}
            onContextMenu={(e) => {
              e.preventDefault();
              if (!selectedObjectIds.includes(obj.id)) {
                onSelectObject(obj.id, false);
              }
              onOpenContextMenu(e, obj.id);
            }}
            className={`group relative flex items-center gap-1 pr-1.5 py-1 text-xs rounded transition-colors ${
              isDropInside
                ? 'bg-cyan-500/25 ring-1 ring-cyan-400 text-white'
                : isSelected
                  ? 'bg-sky-500/20 text-white'
                  : 'text-zinc-300 hover:bg-[#23262e]'
            } ${dragSourceId === obj.id ? 'opacity-45' : ''}`}
            style={{ paddingLeft: `${8 + depth * 14}px` }}
          >
            {isDropBefore && (
              <div className="pointer-events-none absolute left-2 right-2 top-0 h-0.5 bg-sky-400 rounded" />
            )}
            {isDropAfter && (
              <div className="pointer-events-none absolute left-2 right-2 bottom-0 h-0.5 bg-sky-400 rounded" />
            )}

            {hasChildren ? (
              <button
                type="button"
                onClick={() => toggleCollapse(obj.id)}
                aria-label={`Toggle ${obj.label} children`}
                className="p-0.5 text-zinc-500 hover:text-zinc-200"
              >
                {isCollapsed ? (
                  <ChevronRight className="w-3 h-3" />
                ) : (
                  <ChevronDown className="w-3 h-3" />
                )}
              </button>
            ) : (
              <span className="w-4 shrink-0" />
            )}

            <button
              type="button"
              onClick={(e) => onSelectObject(obj.id, e.shiftKey || e.metaKey || e.ctrlKey)}
              className="flex-1 flex items-center gap-1.5 text-left min-w-0 py-0.5"
            >
              {getObjectIcon(obj.type)}
              <span className="truncate font-medium">{obj.label}</span>
              <span className="text-[10px] text-zinc-500 font-mono shrink-0">
                {obj.type === 'PrefabInstance' ? 'Prefab' : obj.type}
              </span>
            </button>

            <div className="flex items-center gap-0.5 opacity-60 group-hover:opacity-100 shrink-0">
              <button
                type="button"
                onClick={() => onMoveRenderOrder(obj.id, 'up')}
                aria-label={`Move ${obj.label} forward`}
                title="Bring Forward"
                className="p-0.5 text-zinc-400 hover:text-white hidden group-hover:inline-flex"
              >
                <ArrowUp className="w-3 h-3" />
              </button>
              <button
                type="button"
                onClick={() => onMoveRenderOrder(obj.id, 'down')}
                aria-label={`Move ${obj.label} backward`}
                title="Send Backward"
                className="p-0.5 text-zinc-400 hover:text-white hidden group-hover:inline-flex"
              >
                <ArrowDown className="w-3 h-3" />
              </button>
              <button
                type="button"
                onClick={() => onToggleLock(obj.id)}
                aria-label={obj.locked ? `Unlock ${obj.label}` : `Lock ${obj.label}`}
                title={obj.locked ? 'Unlock' : 'Lock'}
                className={`p-0.5 ${obj.locked ? 'text-amber-400' : 'text-zinc-500 hover:text-zinc-200'}`}
              >
                {obj.locked ? <Lock className="w-3 h-3" /> : <Unlock className="w-3 h-3" />}
              </button>
              <button
                type="button"
                onClick={() => onToggleVisibility(obj.id)}
                aria-label={obj.editorVisible === false ? `Show ${obj.label}` : `Hide ${obj.label}`}
                title={obj.editorVisible === false ? 'Show' : 'Hide'}
                className={`p-0.5 ${obj.editorVisible === false ? 'text-zinc-600' : 'text-zinc-400 hover:text-white'}`}
              >
                {obj.editorVisible === false ? <EyeOff className="w-3 h-3" /> : <Eye className="w-3 h-3" />}
              </button>
            </div>
          </div>

          {/* Phaser 4.2 Filter Child Nodes in Outline View */}
          {!isCollapsed && obj.filters.length > 0 && (
            <div role="group">
              {obj.filters.map((flt) => {
                const fltSelected = selectedFilterId === flt.id;
                return (
                  <button
                    key={flt.id}
                    type="button"
                    onClick={() => onSelectFilter(obj.id, flt.id)}
                    className={`w-full flex items-center gap-1.5 py-1 pr-2 text-left text-[11px] rounded transition-colors ${
                      fltSelected
                        ? 'bg-amber-500/20 text-amber-200'
                        : 'text-zinc-400 hover:bg-[#23262e] hover:text-zinc-200'
                    }`}
                    style={{ paddingLeft: `${28 + depth * 14}px` }}
                  >
                    <Wand2 className="w-3 h-3 text-amber-400 shrink-0" />
                    <span className="truncate">{flt.label}</span>
                    <span className="text-[10px] font-mono text-zinc-500 ml-auto shrink-0">
                      {flt.type} · {flt.slot}
                    </span>
                  </button>
                );
              })}
            </div>
          )}

          {/* Nested Children (Container / Layer) */}
          {!isCollapsed && obj.children && obj.children.length > 0 && (
            <div role="group">{renderTreeNodes(obj.children, depth + 1)}</div>
          )}
        </div>
      );
    });
  };

  return (
    <div className="h-full w-full bg-[#1b1d22] flex flex-col select-none min-h-0">
      {/* Compact Hierarchy Action Bar */}
      <div className="p-2 border-b border-[#262932] space-y-1.5 shrink-0">
        <div className="flex items-center justify-between gap-1">
          <span className="text-[11px] font-mono text-zinc-400 truncate">{activeScene.name}</span>
          <div className="flex items-center gap-0.5 shrink-0">
            <button
              type="button"
              onClick={onCreateLayer}
              title="New Phaser 4.2 Layer"
              aria-label="New Layer"
              className="px-1.5 py-0.5 rounded text-[11px] text-cyan-300 hover:bg-cyan-500/15 flex items-center gap-1"
            >
              <Layers className="w-3 h-3" />
              Layer
            </button>
            <button
              type="button"
              onClick={onPackInContainer}
              disabled={selectedObjectIds.length === 0}
              title="Group Selected in Container (Ctrl+G)"
              aria-label="Group Selected"
              className="px-1.5 py-0.5 rounded text-[11px] text-indigo-300 hover:bg-indigo-500/15 disabled:opacity-35 flex items-center gap-1"
            >
              <FolderPlus className="w-3 h-3" />
              Group
            </button>
            <button
              type="button"
              onClick={onUngroupSelection}
              disabled={selectedObjectIds.length === 0}
              title="Ungroup Selected Container or Layer (Ctrl+Shift+G)"
              aria-label="Ungroup Selected"
              className="p-1 rounded text-zinc-400 hover:text-zinc-100 hover:bg-[#282c36] disabled:opacity-35"
            >
              <FolderMinus className="w-3 h-3" />
            </button>
          </div>
        </div>
        <div className="relative">
          <Search className="w-3.5 h-3.5 text-zinc-500 absolute left-2 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filter hierarchy & layers..."
            aria-label="Filter outline objects"
            className="w-full bg-[#141518] border border-[#2a2d36] rounded pl-7 pr-2 py-1 text-xs text-zinc-200 placeholder:text-zinc-500 focus:outline-none focus:border-sky-500/60"
          />
        </div>
      </div>

      {/* Scene Root Drop Target + Display Tree */}
      <div
        role="tree"
        aria-label="Scene Hierarchy Tree"
        className="flex-1 overflow-y-auto p-1.5 space-y-0.5"
        onDragOver={(e) => {
          if (!dragSourceId) return;
          e.preventDefault();
          setRootDropActive(true);
        }}
        onDragLeave={() => setRootDropActive(false)}
        onDrop={(e) => {
          e.preventDefault();
          const srcId = e.dataTransfer.getData('application/phaser-outline-id') || dragSourceId;
          if (srcId) onReparentToRoot(srcId);
          setDragSourceId(null);
          setDropHint(null);
          setRootDropActive(false);
        }}
      >
        {dragSourceId && (
          <div
            className={`px-2 py-1 mb-1 rounded border border-dashed text-[10px] font-mono text-center transition-colors ${
              rootDropActive
                ? 'border-sky-400 bg-sky-500/15 text-sky-200'
                : 'border-[#323642] text-zinc-500'
            }`}
          >
            Drop here to unparent to Scene Root
          </div>
        )}

        {activeScene.objects.length === 0 ? (
          <div className="px-3 py-6 text-center text-xs text-zinc-500">
            No objects in scene. Click or drag any block from Blocks to add.
          </div>
        ) : (
          renderTreeNodes(activeScene.objects)
        )}

        {/* Object Lists */}
        {activeScene.lists.length > 0 && (
          <div className="pt-2 mt-2 border-t border-[#262932]">
            <div className="px-2 py-1 text-[11px] font-medium text-zinc-400 flex items-center gap-1.5">
              <List className="w-3 h-3" />
              Object Lists ({activeScene.lists.length})
            </div>
            {activeScene.lists.map((lst) => (
              <div
                key={lst.id}
                className="px-3 py-1 text-[11px] text-zinc-400 flex items-center justify-between hover:bg-[#23262e] rounded"
              >
                <span className="truncate font-mono">{lst.label}</span>
                <span className="text-[10px] font-mono tabular-nums text-zinc-500">
                  {lst.objectIds.length} items
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

export interface FilesPanelProps {
  project: WorkspaceProject;
  activeScene: SceneDocument;
  onOpenTab: (kind: EditorTabKind, targetId: string, title: string) => void;
  onNewScene: () => void;
  onNewPrefab: () => void;
}

export const FilesPanel: React.FC<FilesPanelProps> = ({
  project,
  activeScene,
  onOpenTab,
  onNewScene,
  onNewPrefab,
}) => {
  const sceneFiles = project.scenes.filter((s) => !s.isPrefab);
  const prefabFiles = project.scenes.filter((s) => s.isPrefab);

  return (
    <div className="h-full w-full bg-[#1b1d22] flex flex-col select-none min-h-0">
      <div className="px-2.5 py-1.5 border-b border-[#262932] flex items-center justify-between bg-[#181a20] shrink-0">
        <span className="text-[11px] font-mono text-zinc-400 truncate">{project.name}</span>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={onNewScene}
            aria-label="Create new scene"
            title="New Scene"
            className="p-1 text-zinc-400 hover:text-sky-300 rounded hover:bg-[#282c36]"
          >
            <Plus className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={onNewPrefab}
            aria-label="Create new prefab"
            title="New Prefab"
            className="p-1 text-zinc-400 hover:text-amber-300 rounded hover:bg-[#282c36]"
          >
            <Package className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto p-2 space-y-2 text-xs">
        {/* Scenes folder */}
        <div>
          <div className="flex items-center gap-1.5 text-zinc-400 font-medium px-1 py-0.5">
            <FolderOpen className="w-3.5 h-3.5 text-sky-400/80" />
            scenes/
          </div>
          <div className="pl-4 mt-0.5 space-y-0.5">
            {sceneFiles.map((sc) => {
              const isIso = sc.settings.projection === 'isometric';
              return (
                <button
                  key={sc.id}
                  type="button"
                  onClick={() => onOpenTab('scene', sc.id, `${sc.name}.scene`)}
                  className={`w-full flex items-center gap-1.5 px-2 py-1 rounded text-left transition-colors ${
                    activeScene.id === sc.id
                      ? 'bg-sky-500/20 text-sky-200'
                      : 'text-zinc-300 hover:bg-[#23262e]'
                  }`}
                >
                  {isIso ? (
                    <Hexagon className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
                  ) : (
                    <Layers className="w-3.5 h-3.5 text-sky-400 shrink-0" />
                  )}
                  <span className="truncate flex-1">{sc.name}.scene</span>
                  {isIso && <span className="text-[9px] font-mono text-cyan-400 shrink-0">ISO</span>}
                </button>
              );
            })}
          </div>
        </div>

        {/* Prefabs folder */}
        <div>
          <div className="flex items-center gap-1.5 text-zinc-400 font-medium px-1 py-0.5">
            <FolderOpen className="w-3.5 h-3.5 text-amber-400/80" />
            prefabs/
          </div>
          <div className="pl-4 mt-0.5 space-y-0.5">
            {prefabFiles.map((pf) => (
              <button
                key={pf.id}
                type="button"
                onClick={() => onOpenTab('prefab', pf.id, `${pf.name}.scene`)}
                className={`w-full flex items-center gap-1.5 px-2 py-1 rounded text-left transition-colors ${
                  activeScene.id === pf.id
                    ? 'bg-amber-500/20 text-amber-200'
                    : 'text-zinc-300 hover:bg-[#23262e]'
                }`}
              >
                <Package className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                <span className="truncate">{pf.name}.scene</span>
              </button>
            ))}
          </div>
        </div>

        {/* Assets folder */}
        <div>
          <div className="flex items-center gap-1.5 text-zinc-400 font-medium px-1 py-0.5">
            <FolderOpen className="w-3.5 h-3.5 text-emerald-400/80" />
            assets/
          </div>
          <div className="pl-4 mt-0.5 space-y-0.5">
            <button
              type="button"
              onClick={() => onOpenTab('asset-pack', 'asset-pack', 'asset-pack.json')}
              className="w-full flex items-center gap-1.5 px-2 py-1 rounded text-left text-zinc-300 hover:bg-[#23262e]"
            >
              <ImageIcon className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
              <span className="truncate">asset-pack.json</span>
            </button>
            <button
              type="button"
              onClick={() => onOpenTab('animations', 'animations', 'animations.json')}
              className="w-full flex items-center gap-1.5 px-2 py-1 rounded text-left text-zinc-300 hover:bg-[#23262e]"
            >
              <Film className="w-3.5 h-3.5 text-violet-400 shrink-0" />
              <span className="truncate">animations.json</span>
            </button>
          </div>
        </div>

        {/* Components & Compiled Code */}
        <div>
          <div className="flex items-center gap-1.5 text-zinc-400 font-medium px-1 py-0.5">
            <FolderOpen className="w-3.5 h-3.5 text-zinc-400" />
            scripts/
          </div>
          <div className="pl-4 mt-0.5 space-y-0.5">
            <button
              type="button"
              onClick={() => onOpenTab('components', 'components', 'GameComponents.components')}
              className="w-full flex items-center gap-1.5 px-2 py-1 rounded text-left text-zinc-300 hover:bg-[#23262e]"
            >
              <Puzzle className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
              <span className="truncate">GameComponents.components</span>
            </button>
            <button
              type="button"
              onClick={() =>
                onOpenTab(
                  'code',
                  activeScene.id,
                  `${activeScene.name}.${activeScene.settings.compilerOutputLanguage === 'TypeScript' ? 'ts' : 'js'}`
                )
              }
              className="w-full flex items-center gap-1.5 px-2 py-1 rounded text-left text-zinc-300 hover:bg-[#23262e]"
            >
              <FileCode2 className="w-3.5 h-3.5 text-sky-400 shrink-0" />
              <span className="truncate">
                {activeScene.name}.{activeScene.settings.compilerOutputLanguage === 'TypeScript' ? 'ts' : 'js'}
              </span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
