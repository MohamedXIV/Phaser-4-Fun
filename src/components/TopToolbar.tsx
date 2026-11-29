import React, { useState, useRef, useEffect } from 'react';
import {
  MousePointer2,
  BoxSelect,
  Maximize2,
  RotateCw,
  Crosshair,
  Hand,
  Undo2,
  Redo2,
  Grid3x3,
  Box,
  Play,
  Square,
  Code2,
  Download,
  Upload,
  FolderPlus,
  FolderMinus,
  Layers,
  AlignLeft,
  AlignCenterHorizontal,
  AlignRight,
  AlignStartVertical,
  AlignCenterVertical,
  AlignEndVertical,
  ZoomIn,
  ZoomOut,
  RotateCcw,
  Copy,
  Trash2,
  Package,
  Film,
  ChevronDown,
  FilePlus2,
  LayoutGrid,
  HelpCircle,
  ExternalLink,
  Compass,
  Hexagon,
} from 'lucide-react';
import type { AlignMode } from '../editor/sceneOps';
import type { CanvasTool, LayoutPresetId, SceneProjection } from '../editor/types';

interface TopToolbarProps {
  projectName: string;
  activeSceneName: string;
  projection: SceneProjection;
  onToggleProjection: () => void;
  activeTool: CanvasTool;
  onSelectTool: (tool: CanvasTool) => void;
  pivotEditing: boolean;
  onTogglePivotEdit: () => void;
  canUndo: boolean;
  canRedo: boolean;
  onUndo: () => void;
  onRedo: () => void;
  hasSelection: boolean;
  selectionCount: number;
  canUngroup: boolean;
  onDuplicate: () => void;
  onDelete: () => void;
  onPackInContainer: () => void;
  onUngroup: () => void;
  onCreateLayer: () => void;
  onAlign: (mode: AlignMode) => void;
  snapEnabled: boolean;
  onToggleSnap: () => void;
  showGrid: boolean;
  onToggleGrid: () => void;
  showPhysics: boolean;
  onTogglePhysics: () => void;
  animateInEditor: boolean;
  onToggleAnimate: () => void;
  zoom: number;
  onZoomChange: (zoom: number) => void;
  isPlaying: boolean;
  onTogglePlay: () => void;
  onCompile: () => void;
  onNewScene: () => void;
  onNewPrefab: () => void;
  onExportBundle: () => void;
  onImportBundle: (jsonText: string) => void;
  onResetDemo: () => void;
  onApplyLayoutPreset: (preset: LayoutPresetId) => void;
  onFloatPanel: (panelId: string) => void;
  onOpenShortcuts: () => void;
}

export const TopToolbar: React.FC<TopToolbarProps> = ({
  projectName,
  activeSceneName,
  projection,
  onToggleProjection,
  activeTool,
  onSelectTool,
  pivotEditing,
  onTogglePivotEdit,
  canUndo,
  canRedo,
  onUndo,
  onRedo,
  hasSelection,
  selectionCount,
  canUngroup,
  onDuplicate,
  onDelete,
  onPackInContainer,
  onUngroup,
  onCreateLayer,
  onAlign,
  snapEnabled,
  onToggleSnap,
  showGrid,
  onToggleGrid,
  showPhysics,
  onTogglePhysics,
  animateInEditor,
  onToggleAnimate,
  zoom,
  onZoomChange,
  isPlaying,
  onTogglePlay,
  onCompile,
  onNewScene,
  onNewPrefab,
  onExportBundle,
  onImportBundle,
  onResetDemo,
  onApplyLayoutPreset,
  onFloatPanel,
  onOpenShortcuts,
}) => {
  const [fileMenuOpen, setFileMenuOpen] = useState(false);
  const [layoutMenuOpen, setLayoutMenuOpen] = useState(false);
  const fileMenuRef = useRef<HTMLDivElement>(null);
  const layoutMenuRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const close = (e: MouseEvent) => {
      if (fileMenuRef.current && !fileMenuRef.current.contains(e.target as Node)) {
        setFileMenuOpen(false);
      }
      if (layoutMenuRef.current && !layoutMenuRef.current.contains(e.target as Node)) {
        setLayoutMenuOpen(false);
      }
    };
    window.addEventListener('mousedown', close);
    return () => window.removeEventListener('mousedown', close);
  }, []);

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        onImportBundle(reader.result);
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const toolButtons: { id: CanvasTool; label: string; shortcut: string; icon: React.ReactNode }[] = [
    { id: 'select', label: 'Select & Translate', shortcut: 'T', icon: <MousePointer2 className="w-3.5 h-3.5" /> },
    { id: 'marquee', label: 'Marquee Select', shortcut: 'M', icon: <BoxSelect className="w-3.5 h-3.5" /> },
    { id: 'scale', label: 'Scale Tool', shortcut: 'S', icon: <Maximize2 className="w-3.5 h-3.5" /> },
    { id: 'rotate', label: 'Rotate Tool', shortcut: 'R', icon: <RotateCw className="w-3.5 h-3.5" /> },
    { id: 'origin', label: 'Local Origin', shortcut: 'O', icon: <Crosshair className="w-3.5 h-3.5" /> },
    { id: 'pan', label: 'Pan Camera', shortcut: 'H', icon: <Hand className="w-3.5 h-3.5" /> },
  ];

  return (
    <header className="h-11 bg-[#1b1d22] border-b border-[#2a2d36] px-2.5 flex items-center justify-between gap-2 select-none shrink-0 z-30">
      {/* Zone 1: Brand + File + Layout Menu */}
      <div className="flex items-center gap-2 min-w-0 shrink-0">
        <div className="flex items-center gap-2 whitespace-nowrap shrink-0">
          <div className="w-6 h-6 rounded bg-sky-500/15 border border-sky-500/40 flex items-center justify-center text-sky-400">
            <Layers className="w-3.5 h-3.5" />
          </div>
          <span className="text-sm font-semibold tracking-tight text-zinc-100">
            Phaser 4.2
          </span>
        </div>

        <div className="h-4 w-px bg-[#2e323c] shrink-0" />

        {/* File Dropdown */}
        <div className="relative" ref={fileMenuRef}>
          <button
            type="button"
            onClick={() => { setFileMenuOpen((v) => !v); setLayoutMenuOpen(false); }}
            aria-expanded={fileMenuOpen}
            className="flex items-center gap-1 px-2 py-1 text-xs font-medium text-zinc-300 hover:text-white hover:bg-[#272a33] rounded transition-colors whitespace-nowrap"
          >
            File
            <ChevronDown className="w-3 h-3 text-zinc-400" />
          </button>
          {fileMenuOpen && (
            <div className="absolute left-0 top-full mt-1 w-52 bg-[#1f2229] border border-[#323642] rounded-md shadow-xl py-1 z-50">
              <button
                type="button"
                onClick={() => { setFileMenuOpen(false); onNewScene(); }}
                className="w-full px-3 py-1.5 text-left text-xs text-zinc-200 hover:bg-sky-500/20 hover:text-white flex items-center gap-2"
              >
                <FilePlus2 className="w-3.5 h-3.5 text-sky-400" />
                New Scene (.scene)
              </button>
              <button
                type="button"
                onClick={() => { setFileMenuOpen(false); onNewPrefab(); }}
                className="w-full px-3 py-1.5 text-left text-xs text-zinc-200 hover:bg-sky-500/20 hover:text-white flex items-center gap-2"
              >
                <Package className="w-3.5 h-3.5 text-amber-400" />
                New Prefab (.scene)
              </button>
              <div className="my-1 border-t border-[#2e323c]" />
              <button
                type="button"
                onClick={() => { setFileMenuOpen(false); onExportBundle(); }}
                className="w-full px-3 py-1.5 text-left text-xs text-zinc-200 hover:bg-sky-500/20 hover:text-white flex items-center gap-2"
              >
                <Download className="w-3.5 h-3.5 text-zinc-400" />
                Export Project Bundle (.json)
              </button>
              <button
                type="button"
                onClick={() => { setFileMenuOpen(false); fileInputRef.current?.click(); }}
                className="w-full px-3 py-1.5 text-left text-xs text-zinc-200 hover:bg-sky-500/20 hover:text-white flex items-center gap-2"
              >
                <Upload className="w-3.5 h-3.5 text-zinc-400" />
                Import Project Bundle...
              </button>
              <div className="my-1 border-t border-[#2e323c]" />
              <button
                type="button"
                onClick={() => { setFileMenuOpen(false); onResetDemo(); }}
                className="w-full px-3 py-1.5 text-left text-xs text-rose-300 hover:bg-rose-500/20 flex items-center gap-2"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Reset Default Project
              </button>
            </div>
          )}
          <input
            ref={fileInputRef}
            type="file"
            accept=".json"
            onChange={handleFileUpload}
            className="hidden"
          />
        </div>

        {/* Dockview Workspace Layout & Floating Windows Menu */}
        <div className="relative" ref={layoutMenuRef}>
          <button
            type="button"
            onClick={() => { setLayoutMenuOpen((v) => !v); setFileMenuOpen(false); }}
            aria-expanded={layoutMenuOpen}
            data-testid="layout-menu-btn"
            className="flex items-center gap-1 px-2 py-1 text-xs font-medium text-zinc-300 hover:text-white hover:bg-[#272a33] rounded transition-colors whitespace-nowrap"
          >
            <LayoutGrid className="w-3.5 h-3.5 text-sky-400" />
            Layout
            <ChevronDown className="w-3 h-3 text-zinc-400" />
          </button>
          {layoutMenuOpen && (
            <div className="absolute left-0 top-full mt-1 w-56 bg-[#1f2229] border border-[#323642] rounded-md shadow-xl py-1 z-50">
              <div className="px-3 py-1 text-[10px] font-semibold uppercase tracking-wider text-zinc-500">
                Workspace Presets
              </div>
              <button
                type="button"
                onClick={() => { setLayoutMenuOpen(false); onApplyLayoutPreset('default'); }}
                className="w-full px-3 py-1.5 text-left text-xs text-zinc-200 hover:bg-sky-500/20 hover:text-white"
              >
                Default IDE Workbench
              </button>
              <button
                type="button"
                onClick={() => { setLayoutMenuOpen(false); onApplyLayoutPreset('level-design'); }}
                className="w-full px-3 py-1.5 text-left text-xs text-zinc-200 hover:bg-sky-500/20 hover:text-white"
              >
                Wide Canvas · Level Design
              </button>
              <button
                type="button"
                onClick={() => { setLayoutMenuOpen(false); onApplyLayoutPreset('isometric'); }}
                className="w-full px-3 py-1.5 text-left text-xs text-zinc-200 hover:bg-sky-500/20 hover:text-white"
              >
                Isometric 2.5D Studio
              </button>
              <div className="my-1 border-t border-[#2e323c]" />
              <div className="px-3 py-1 text-[10px] font-semibold uppercase tracking-wider text-zinc-500">
                Pop-Out Floating Panels
              </div>
              <button
                type="button"
                onClick={() => { setLayoutMenuOpen(false); onFloatPanel('inspector'); }}
                className="w-full px-3 py-1.5 text-left text-xs text-zinc-200 hover:bg-sky-500/20 hover:text-white flex items-center gap-2"
              >
                <ExternalLink className="w-3.5 h-3.5 text-sky-400" />
                Float Inspector Window
              </button>
              <button
                type="button"
                onClick={() => { setLayoutMenuOpen(false); onFloatPanel('blocks'); }}
                className="w-full px-3 py-1.5 text-left text-xs text-zinc-200 hover:bg-sky-500/20 hover:text-white flex items-center gap-2"
              >
                <ExternalLink className="w-3.5 h-3.5 text-amber-400" />
                Float Blocks &amp; Iso Palette
              </button>
              <button
                type="button"
                onClick={() => { setLayoutMenuOpen(false); onFloatPanel('mcp'); }}
                className="w-full px-3 py-1.5 text-left text-xs text-zinc-200 hover:bg-sky-500/20 hover:text-white flex items-center gap-2"
              >
                <ExternalLink className="w-3.5 h-3.5 text-emerald-400" />
                Float MCP Server Console
              </button>
            </div>
          )}
        </div>

        <span className="hidden 2xl:inline text-xs text-zinc-400 truncate max-w-[160px]" title={`${projectName} / ${activeSceneName}`}>
          <span className="text-zinc-200">{activeSceneName}</span>
        </span>
      </div>

      {/* Zone 2: Tools, Pivot, Hierarchy, Projection & Overlays */}
      <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar min-w-0">
        {/* Undo / Redo */}
        <div className="flex items-center bg-[#141518] border border-[#2a2d36] rounded p-0.5 shrink-0">
          <button
            type="button"
            onClick={onUndo}
            disabled={!canUndo}
            aria-label="Undo"
            title="Undo (Ctrl+Z)"
            className="p-1.5 rounded text-zinc-300 hover:text-white hover:bg-[#252830] disabled:opacity-35 disabled:pointer-events-none transition-colors"
          >
            <Undo2 className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={onRedo}
            disabled={!canRedo}
            aria-label="Redo"
            title="Redo (Ctrl+Y)"
            className="p-1.5 rounded text-zinc-300 hover:text-white hover:bg-[#252830] disabled:opacity-35 disabled:pointer-events-none transition-colors"
          >
            <Redo2 className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Transform Tools + Blender/Maya Dynamic Pivot */}
        <div className="flex items-center bg-[#141518] border border-[#2a2d36] rounded p-0.5 shrink-0" role="toolbar" aria-label="Transform tools">
          {toolButtons.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => onSelectTool(t.id)}
              aria-label={t.label}
              aria-pressed={activeTool === t.id}
              title={`${t.label} (${t.shortcut})`}
              className={`p-1.5 rounded transition-colors ${
                activeTool === t.id
                  ? 'bg-sky-500/20 text-sky-300'
                  : 'text-zinc-400 hover:text-zinc-100 hover:bg-[#252830]'
              }`}
            >
              {t.icon}
            </button>
          ))}
          <div className="h-4 w-px bg-[#2a2d36] mx-0.5" />
          <button
            type="button"
            onClick={onTogglePivotEdit}
            aria-label="Move World Pivot"
            aria-pressed={pivotEditing}
            title="Blender/Maya Dynamic Pivot Edit Mode (D)"
            className={`px-2 py-1 rounded text-[11px] font-medium flex items-center gap-1 transition-colors whitespace-nowrap ${
              pivotEditing
                ? 'bg-amber-500/25 text-amber-200 border border-amber-500/50'
                : 'text-zinc-400 hover:text-amber-200 hover:bg-[#252830]'
            }`}
          >
            <Compass className="w-3.5 h-3.5" />
            <span className="hidden lg:inline">Pivot</span>
          </button>
        </div>

        {/* Grouping & Phaser 4.2 Layers */}
        <div className="hidden md:flex items-center bg-[#141518] border border-[#2a2d36] rounded p-0.5 shrink-0">
          <button
            type="button"
            onClick={onPackInContainer}
            disabled={selectionCount < 1}
            aria-label="Group in Container"
            title="Group Selected in Container (Ctrl+G)"
            className="p-1.5 rounded text-zinc-300 hover:text-indigo-300 hover:bg-[#252830] disabled:opacity-35 disabled:pointer-events-none"
          >
            <FolderPlus className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={onUngroup}
            disabled={!canUngroup}
            aria-label="Ungroup Container or Layer"
            title="Ungroup (Ctrl+Shift+G)"
            className="p-1.5 rounded text-zinc-300 hover:text-indigo-300 hover:bg-[#252830] disabled:opacity-35 disabled:pointer-events-none"
          >
            <FolderMinus className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={onCreateLayer}
            aria-label="New Phaser 4.2 Layer"
            title="New Phaser 4.2 Layer"
            className="p-1.5 rounded text-zinc-300 hover:text-cyan-300 hover:bg-[#252830]"
          >
            <Layers className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={onDuplicate}
            disabled={!hasSelection}
            aria-label="Duplicate selection"
            title="Duplicate (Ctrl+D)"
            className="p-1.5 rounded text-zinc-300 hover:text-white hover:bg-[#252830] disabled:opacity-35 disabled:pointer-events-none"
          >
            <Copy className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={onDelete}
            disabled={!hasSelection}
            aria-label="Delete selection"
            title="Delete (Del)"
            className="p-1.5 rounded text-zinc-300 hover:text-rose-400 hover:bg-[#252830] disabled:opacity-35 disabled:pointer-events-none"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Alignment */}
        <div className="hidden 2xl:flex items-center bg-[#141518] border border-[#2a2d36] rounded p-0.5 shrink-0">
          {(
            [
              ['left', 'Align Left', AlignLeft],
              ['centerH', 'Align Center Horizontal', AlignCenterHorizontal],
              ['right', 'Align Right', AlignRight],
              ['top', 'Align Top', AlignStartVertical],
              ['centerV', 'Align Center Vertical', AlignCenterVertical],
              ['bottom', 'Align Bottom', AlignEndVertical],
            ] as const
          ).map(([mode, label, Icon]) => (
            <button
              key={mode}
              type="button"
              onClick={() => onAlign(mode)}
              disabled={!hasSelection}
              aria-label={label}
              title={label}
              className="p-1.5 rounded text-zinc-400 hover:text-zinc-100 hover:bg-[#252830] disabled:opacity-30 disabled:pointer-events-none"
            >
              <Icon className="w-3.5 h-3.5" />
            </button>
          ))}
        </div>

        {/* 2D / Isometric Mode Toggle + Overlays */}
        <div className="flex items-center bg-[#141518] border border-[#2a2d36] rounded p-0.5 shrink-0">
          <button
            type="button"
            onClick={onToggleProjection}
            aria-pressed={projection === 'isometric'}
            data-testid="toggle-iso-btn"
            title="Toggle 2D Orthographic vs 2.5D Isometric Studio Mode"
            className={`px-2 py-1 rounded text-[11px] font-semibold flex items-center gap-1 transition-colors whitespace-nowrap ${
              projection === 'isometric'
                ? 'bg-cyan-500/25 text-cyan-200 border border-cyan-500/40'
                : 'text-zinc-300 hover:text-white hover:bg-[#252830]'
            }`}
          >
            <Hexagon className="w-3.5 h-3.5" />
            {projection === 'isometric' ? 'Iso 2.5D' : '2D'}
          </button>
          <div className="h-4 w-px bg-[#2a2d36] mx-0.5" />
          <button
            type="button"
            onClick={onToggleGrid}
            aria-label="Toggle Grid"
            aria-pressed={showGrid}
            title="Toggle Grid"
            className={`p-1.5 rounded transition-colors ${
              showGrid ? 'bg-[#282c36] text-zinc-100' : 'text-zinc-400 hover:text-zinc-200'
            }`}
          >
            <Grid3x3 className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={onToggleSnap}
            aria-label="Toggle Snap to Grid"
            aria-pressed={snapEnabled}
            title="Snap to Grid"
            className={`px-1.5 py-1 rounded text-[11px] font-mono transition-colors ${
              snapEnabled ? 'bg-sky-500/20 text-sky-300' : 'text-zinc-400 hover:text-zinc-200'
            }`}
          >
            Snap
          </button>
          <button
            type="button"
            onClick={onTogglePhysics}
            aria-label="Toggle Arcade Physics Debug"
            aria-pressed={showPhysics}
            title="Arcade Physics Debug Bodies"
            className={`p-1.5 rounded flex items-center gap-1 transition-colors ${
              showPhysics ? 'bg-emerald-500/20 text-emerald-300' : 'text-zinc-400 hover:text-zinc-200'
            }`}
          >
            <Box className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={onToggleAnimate}
            aria-label="Toggle Sprite Animations Preview"
            aria-pressed={animateInEditor}
            title="Preview Sprite Animations in Scene"
            className={`p-1.5 rounded transition-colors ${
              animateInEditor ? 'bg-amber-500/20 text-amber-300' : 'text-zinc-400 hover:text-zinc-200'
            }`}
          >
            <Film className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Zoom */}
        <div className="hidden lg:flex items-center bg-[#141518] border border-[#2a2d36] rounded p-0.5 shrink-0">
          <button
            type="button"
            onClick={() => onZoomChange(Math.max(0.25, +(zoom - 0.15).toFixed(2)))}
            aria-label="Zoom Out"
            className="p-1 text-zinc-400 hover:text-zinc-100 rounded"
          >
            <ZoomOut className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => onZoomChange(1)}
            title="Reset Zoom to 100%"
            className="px-1.5 text-[11px] font-mono tabular-nums text-zinc-300 hover:text-white"
          >
            {Math.round(zoom * 100)}%
          </button>
          <button
            type="button"
            onClick={() => onZoomChange(Math.min(3, +(zoom + 0.15).toFixed(2)))}
            aria-label="Zoom In"
            className="p-1 text-zinc-400 hover:text-zinc-100 rounded"
          >
            <ZoomIn className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Zone 3: Shortcuts, Compile & Run Scene */}
      <div className="flex items-center gap-1.5 shrink-0">
        <button
          type="button"
          onClick={onOpenShortcuts}
          aria-label="Keyboard Shortcuts"
          title="Keyboard Shortcuts (?)"
          className="p-1.5 rounded text-zinc-400 hover:text-white hover:bg-[#252830] transition-colors"
        >
          <HelpCircle className="w-4 h-4" />
        </button>
        <button
          type="button"
          onClick={onCompile}
          className="px-2.5 py-1.5 rounded text-xs font-medium bg-[#252830] hover:bg-[#2f333e] text-zinc-200 border border-[#353945] flex items-center gap-1.5 transition-colors whitespace-nowrap"
        >
          <Code2 className="w-3.5 h-3.5 text-sky-400" />
          Compile
        </button>
        <button
          type="button"
          onClick={onTogglePlay}
          className={`px-3 py-1.5 rounded text-xs font-semibold flex items-center gap-1.5 transition-colors whitespace-nowrap ${
            isPlaying
              ? 'bg-rose-600 hover:bg-rose-500 text-white'
              : 'bg-sky-600 hover:bg-sky-500 text-white'
          }`}
        >
          {isPlaying ? (
            <>
              <Square className="w-3 h-3 fill-current" />
              Stop
            </>
          ) : (
            <>
              <Play className="w-3 h-3 fill-current" />
              Run Scene
            </>
          )}
        </button>
      </div>
    </header>
  );
};
