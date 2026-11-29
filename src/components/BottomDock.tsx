import React, { useState } from 'react';
import {
  Blocks,
  Image as ImageIcon,
  Film,
  Type,
  Layers,
  Square,
  Circle,
  Triangle,
  Sparkles,
  Package,
  Box,
  Play,
  Copy,
  Check,
  Wand2,
  Folder,
  Hexagon,
} from 'lucide-react';
import {
  PHASER_MCP_TOOLS,
  generateMcpClientConfig,
  type McpToolDefinition,
} from '../editor/mcpServer';
import { ISO_TILE_PALETTE } from '../editor/isometric';
import type {
  IsoTileTypeId,
  McpToolExecutionLog,
  Phaser4FilterType,
  PhaserObjectType,
  WorkspaceProject,
} from '../editor/types';

const BUILTIN_OBJECTS: { type: PhaserObjectType; label: string; icon: React.ReactNode }[] = [
  { type: 'Image', label: 'Image', icon: <ImageIcon className="w-4 h-4 text-sky-400" /> },
  { type: 'Sprite', label: 'Sprite', icon: <Film className="w-4 h-4 text-emerald-400" /> },
  { type: 'TileSprite', label: 'TileSprite', icon: <Blocks className="w-4 h-4 text-sky-300" /> },
  { type: 'NineSlice', label: 'NineSlice', icon: <Square className="w-4 h-4 text-cyan-400" /> },
  { type: 'Text', label: 'Text', icon: <Type className="w-4 h-4 text-zinc-200" /> },
  { type: 'Container', label: 'Container', icon: <Folder className="w-4 h-4 text-indigo-400" /> },
  { type: 'Layer', label: 'Layer', icon: <Layers className="w-4 h-4 text-cyan-400" /> },
  { type: 'ArcadeImage', label: 'ArcadeImage', icon: <Box className="w-4 h-4 text-emerald-400" /> },
  { type: 'ArcadeSprite', label: 'ArcadeSprite', icon: <Box className="w-4 h-4 text-emerald-300" /> },
  { type: 'ParticleEmitter', label: 'Particles', icon: <Sparkles className="w-4 h-4 text-cyan-300" /> },
  { type: 'Rectangle', label: 'Rectangle', icon: <Square className="w-4 h-4 text-violet-400" /> },
  { type: 'Ellipse', label: 'Ellipse', icon: <Circle className="w-4 h-4 text-violet-400" /> },
  { type: 'Triangle', label: 'Triangle', icon: <Triangle className="w-4 h-4 text-violet-400" /> },
];

const QUICK_FILTERS: Phaser4FilterType[] = [
  'Bloom',
  'Glow',
  'Shadow',
  'Blur',
  'ColorMatrix',
  'Pixelate',
  'Vignette',
  'Bokeh',
];

export interface BlocksPanelProps {
  project: WorkspaceProject;
  isIsometric: boolean;
  isoBrushTile: IsoTileTypeId;
  onSelectIsoTile: (tileId: IsoTileTypeId) => void;
  onQuickAddObject: (type: PhaserObjectType) => void;
  onQuickAddTexture: (textureKey: string, isSpritesheet: boolean) => void;
  onQuickAddPrefab: (prefabId: string) => void;
  onQuickAddFilter: (filterType: Phaser4FilterType) => void;
}

export const BlocksPanel: React.FC<BlocksPanelProps> = ({
  project,
  isIsometric,
  isoBrushTile,
  onSelectIsoTile,
  onQuickAddObject,
  onQuickAddTexture,
  onQuickAddPrefab,
  onQuickAddFilter,
}) => {
  const [blockCategory, setBlockCategory] = useState<'objects' | 'iso' | 'assets' | 'prefabs' | 'filters'>(
    isIsometric ? 'iso' : 'objects'
  );

  const allTextures = project.assetPack.sections.flatMap((s) =>
    s.files.filter((f) => f.type === 'image' || f.type === 'spritesheet')
  );
  const prefabs = project.scenes.filter((s) => s.isPrefab);

  const handleDragStart = (e: React.DragEvent, kind: string, value: string) => {
    e.dataTransfer.setData('application/phaser-block', JSON.stringify({ kind, value }));
    e.dataTransfer.effectAllowed = 'copy';
  };

  return (
    <div className="h-full w-full flex bg-[#1b1d22] min-h-0 select-none">
      {/* Category Rail */}
      <div className="w-36 border-r border-[#262932] p-2 space-y-1 shrink-0 bg-[#17191e] overflow-y-auto">
        {(
          [
            ['objects', 'Game Objects'],
            ['iso', 'Iso 2.5D Tiles'],
            ['assets', 'Asset Textures'],
            ['prefabs', 'Prefabs'],
            ['filters', 'Phaser 4 Filters'],
          ] as const
        ).map(([cat, label]) => (
          <button
            key={cat}
            type="button"
            onClick={() => setBlockCategory(cat)}
            className={`w-full px-2.5 py-1.5 rounded text-left text-xs font-medium transition-colors flex items-center justify-between ${
              blockCategory === cat
                ? cat === 'iso'
                  ? 'bg-cyan-500/20 text-cyan-200'
                  : 'bg-sky-500/20 text-sky-200'
                : 'text-zinc-400 hover:bg-[#23262e] hover:text-zinc-200'
            }`}
          >
            <span className="truncate">{label}</span>
            {cat === 'iso' && <Hexagon className="w-3 h-3 text-cyan-400 shrink-0" />}
          </button>
        ))}
      </div>

      {/* Draggable / Clickable Blocks Grid */}
      <div className="flex-1 overflow-y-auto p-3">
        {blockCategory === 'objects' && (
          <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-6 gap-2">
            {BUILTIN_OBJECTS.map((item) => (
              <button
                key={item.type}
                type="button"
                draggable
                onDragStart={(e) => handleDragStart(e, 'object', item.type)}
                onClick={() => onQuickAddObject(item.type)}
                title={`Click or drag ${item.label} onto the Scene Canvas`}
                className="flex flex-col items-center justify-center gap-1.5 p-2.5 rounded bg-[#141518] border border-[#2a2d36] hover:border-sky-500/60 hover:bg-[#1e222b] transition-colors text-xs text-zinc-200"
              >
                {item.icon}
                <span className="text-[11px] truncate max-w-full">{item.label}</span>
              </button>
            ))}
          </div>
        )}

        {blockCategory === 'iso' && (
          <div className="space-y-2">
            <p className="text-[11px] text-zinc-400">
              Click any 2.5D Isometric block below to arm the Tile Brush (switches scene to Isometric mode automatically).
            </p>
            <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-8 gap-2">
              {ISO_TILE_PALETTE.map((tile) => {
                const active = isoBrushTile === tile.id;
                return (
                  <button
                    key={tile.id}
                    type="button"
                    onClick={() => onSelectIsoTile(tile.id)}
                    className={`flex flex-col items-center gap-1.5 p-2 rounded border transition-colors ${
                      active
                        ? 'bg-cyan-500/20 border-cyan-400 text-cyan-100'
                        : 'bg-[#141518] border-[#2a2d36] hover:border-cyan-500/60 text-zinc-200'
                    }`}
                  >
                    <svg viewBox="0 0 64 56" className="w-11 h-10 shrink-0" aria-hidden="true">
                      <polygon points="8,24 32,36 32,50 8,38" fill={tile.leftColor} stroke={tile.strokeColor} strokeWidth="1.5" />
                      <polygon points="56,24 32,36 32,50 56,38" fill={tile.rightColor} stroke={tile.strokeColor} strokeWidth="1.5" />
                      <polygon points="32,12 56,24 32,36 8,24" fill={tile.topColor} stroke={tile.strokeColor} strokeWidth="1.5" />
                    </svg>
                    <span className="text-[11px] truncate max-w-full">{tile.name}</span>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {blockCategory === 'assets' && (
          <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-6 lg:grid-cols-8 gap-2">
            {allTextures.map((tex) => (
              <button
                key={tex.id}
                type="button"
                draggable
                onDragStart={(e) => handleDragStart(e, 'texture', tex.key)}
                onClick={() => onQuickAddTexture(tex.key, tex.type === 'spritesheet')}
                title={`Click or drag "${tex.key}" into the scene`}
                className="flex flex-col items-center gap-1.5 p-2 rounded bg-[#141518] border border-[#2a2d36] hover:border-sky-500/60 hover:bg-[#1e222b] transition-colors"
              >
                <div className="w-12 h-10 rounded bg-[#0f1115] flex items-center justify-center overflow-hidden">
                  <img
                    src={tex.url}
                    alt={tex.key}
                    referrerPolicy="no-referrer"
                    className="max-w-full max-h-full object-contain"
                  />
                </div>
                <span className="text-[11px] font-mono text-zinc-300 truncate max-w-full">
                  {tex.key}
                </span>
              </button>
            ))}
          </div>
        )}

        {blockCategory === 'prefabs' && (
          <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-6 gap-2">
            {prefabs.map((pf) => (
              <button
                key={pf.id}
                type="button"
                draggable
                onDragStart={(e) => handleDragStart(e, 'prefab', pf.id)}
                onClick={() => onQuickAddPrefab(pf.id)}
                className="flex flex-col items-center gap-1.5 p-3 rounded bg-[#141518] border border-amber-500/30 hover:border-amber-400 hover:bg-[#1e222b] transition-colors"
              >
                <Package className="w-5 h-5 text-amber-400" />
                <span className="text-xs font-medium text-amber-200 truncate max-w-full">
                  {pf.name}
                </span>
                <span className="text-[10px] font-mono text-zinc-500">
                  {pf.prefabUserProperties.length} props
                </span>
              </button>
            ))}
          </div>
        )}

        {blockCategory === 'filters' && (
          <div className="space-y-2">
            <p className="text-[11px] text-zinc-400">
              Select a Game Object or Phaser 4.2 Layer and click any unified Filter below to attach it immediately.
            </p>
            <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-8 gap-2">
              {QUICK_FILTERS.map((ft) => (
                <button
                  key={ft}
                  type="button"
                  onClick={() => onQuickAddFilter(ft)}
                  className="flex flex-col items-center gap-1.5 p-2.5 rounded bg-[#141518] border border-amber-500/25 hover:border-amber-400 hover:bg-[#1e222b] transition-colors text-xs text-zinc-200"
                >
                  <Wand2 className="w-4 h-4 text-amber-400" />
                  <span className="text-[11px]">{ft}</span>
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export interface McpPanelProps {
  mcpLogs: McpToolExecutionLog[];
  onExecuteMcpTool: (toolName: string, args: Record<string, unknown>) => void;
}

export const McpPanel: React.FC<McpPanelProps> = ({ mcpLogs, onExecuteMcpTool }) => {
  const [selectedTool, setSelectedTool] = useState<McpToolDefinition>(PHASER_MCP_TOOLS[1]);
  const [argsJson, setArgsJson] = useState<string>(JSON.stringify(PHASER_MCP_TOOLS[1].exampleArgs, null, 2));
  const [jsonError, setJsonError] = useState<string | null>(null);
  const [mcpClientTab, setMcpClientTab] = useState<'claude' | 'cursor' | 'windsurf'>('cursor');
  const [copiedConfig, setCopiedConfig] = useState(false);

  const handleSelectTool = (tool: McpToolDefinition) => {
    setSelectedTool(tool);
    setArgsJson(JSON.stringify(tool.exampleArgs, null, 2));
    setJsonError(null);
  };

  const handleRunMcp = () => {
    try {
      const parsed = argsJson.trim() ? JSON.parse(argsJson) : {};
      setJsonError(null);
      onExecuteMcpTool(selectedTool.name, parsed);
    } catch (err) {
      setJsonError(err instanceof Error ? err.message : 'Invalid JSON arguments');
    }
  };

  const handleCopyMcpConfig = () => {
    const txt = generateMcpClientConfig(mcpClientTab);
    navigator.clipboard?.writeText(txt).catch(() => {});
    setCopiedConfig(true);
    setTimeout(() => setCopiedConfig(false), 1600);
  };

  return (
    <div className="h-full w-full flex bg-[#1b1d22] min-h-0">
      {/* Left: Tool List */}
      <div className="w-56 border-r border-[#262932] overflow-y-auto p-1.5 space-y-0.5 bg-[#17191e] shrink-0">
        {PHASER_MCP_TOOLS.map((tool) => (
          <button
            key={tool.name}
            type="button"
            onClick={() => handleSelectTool(tool)}
            className={`w-full px-2 py-1 rounded text-left text-[11px] font-mono flex items-center justify-between gap-1 transition-colors ${
              selectedTool.name === tool.name
                ? 'bg-amber-500/20 text-amber-200'
                : 'text-zinc-300 hover:bg-[#23262e]'
            }`}
          >
            <span className="truncate">{tool.name}</span>
            <span className="text-[9px] font-sans text-zinc-500 shrink-0">{tool.category}</span>
          </button>
        ))}
      </div>

      {/* Center: Execute Selected MCP Tool */}
      <div className="flex-1 p-2.5 flex flex-col gap-1.5 min-w-0 border-r border-[#262932]">
        <div className="flex items-center justify-between gap-2">
          <div className="min-w-0">
            <span className="text-xs font-mono font-semibold text-amber-300">{selectedTool.name}</span>
            <p className="text-[11px] text-zinc-400 truncate">{selectedTool.description}</p>
          </div>
          <button
            type="button"
            onClick={handleRunMcp}
            className="px-2.5 py-1 rounded text-xs font-semibold bg-amber-500 hover:bg-amber-400 text-zinc-950 flex items-center gap-1 shrink-0 whitespace-nowrap"
          >
            <Play className="w-3 h-3 fill-current" />
            Execute Tool
          </button>
        </div>
        <div className="flex-1 grid grid-cols-2 gap-2 min-h-0">
          <textarea
            value={argsJson}
            onChange={(e) => setArgsJson(e.target.value)}
            aria-label="MCP tool JSON arguments"
            spellCheck={false}
            className="w-full h-full bg-[#111317] border border-[#2a2d36] rounded p-2 text-[11px] font-mono text-zinc-200 resize-none focus:outline-none focus:border-amber-500/60"
          />
          <div className="h-full bg-[#111317] border border-[#2a2d36] rounded p-2 overflow-y-auto text-[11px] font-mono">
            {jsonError ? (
              <span className="text-rose-400">JSON Parse Error: {jsonError}</span>
            ) : mcpLogs.length === 0 ? (
              <span className="text-zinc-500">
                Click Execute Tool to invoke {selectedTool.name} live against the current scene and project.
              </span>
            ) : (
              <pre className="text-emerald-300 whitespace-pre-wrap break-words">
                {JSON.stringify(mcpLogs[0].result, null, 2)}
              </pre>
            )}
          </div>
        </div>
      </div>

      {/* Right: mcp.json Client Config */}
      <div className="hidden xl:flex w-68 p-2.5 flex-col gap-1.5 shrink-0 bg-[#17191e]">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1">
            {(['cursor', 'claude', 'windsurf'] as const).map((client) => (
              <button
                key={client}
                type="button"
                onClick={() => setMcpClientTab(client)}
                className={`px-2 py-0.5 rounded text-[11px] capitalize whitespace-nowrap ${
                  mcpClientTab === client
                    ? 'bg-[#2a2e38] text-white'
                    : 'text-zinc-400 hover:text-zinc-200'
                }`}
              >
                {client}
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={handleCopyMcpConfig}
            aria-label="Copy mcp.json configuration"
            className="flex items-center gap-1 px-2 py-0.5 rounded text-[11px] bg-[#252830] hover:bg-[#313542] text-zinc-200 whitespace-nowrap shrink-0"
          >
            {copiedConfig ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
            {copiedConfig ? 'Copied' : 'Copy JSON'}
          </button>
        </div>
        <pre className="flex-1 overflow-auto bg-[#111317] border border-[#2a2d36] rounded p-2 text-[10px] font-mono text-zinc-300">
          {generateMcpClientConfig(mcpClientTab)}
        </pre>
      </div>
    </div>
  );
};

export interface CompilerOutputPanelProps {
  compilerMessages: string[];
  onOpenCodeTab: () => void;
}

export const CompilerOutputPanel: React.FC<CompilerOutputPanelProps> = ({
  compilerMessages,
  onOpenCodeTab,
}) => (
  <div className="h-full w-full p-3 overflow-y-auto font-mono text-xs space-y-1 bg-[#111317]">
    <div className="flex items-center justify-between pb-1.5 mb-1.5 border-b border-[#252830]">
      <span className="text-zinc-400">Phaser 4.2 Scene Compiler Diagnostics</span>
      <button
        type="button"
        onClick={onOpenCodeTab}
        className="text-sky-400 hover:text-sky-300 font-sans text-xs font-medium whitespace-nowrap"
      >
        Open Compiled Source →
      </button>
    </div>
    {compilerMessages.map((msg, i) => (
      <div key={i} className="text-zinc-300">
        {msg}
      </div>
    ))}
  </div>
);
