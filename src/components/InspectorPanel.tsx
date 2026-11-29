import React, { useState } from 'react';
import {
  ChevronDown,
  ChevronRight,
  Plus,
  Trash2,
  Wand2,
  Box,
  Puzzle,
  Package,
  Sliders,
  Layers,
  Hexagon,
  Download,
} from 'lucide-react';
import { computeIsoDepth, isoToScreen } from '../editor/isometric';
import type {
  ColorMatrixPreset,
  FilterSlot,
  Phaser4Filter,
  Phaser4FilterType,
  SceneDocument,
  SceneGameObject,
  SceneProjection,
  SceneSettings,
  UserPropertyDef,
  VariableScope,
  WorkspaceProject,
} from '../editor/types';
import { createDefaultArcadeBody, genId } from '../editor/sceneOps';

interface InspectorPanelProps {
  project: WorkspaceProject;
  activeScene: SceneDocument;
  selectedObject: SceneGameObject | null;
  selectedFilterInfo: { object: SceneGameObject; filter: Phaser4Filter } | null;
  onUpdateObject: (id: string, patch: Partial<SceneGameObject>) => void;
  onAddFilter: (objectId: string, type: Phaser4FilterType) => void;
  onUpdateFilter: (filterId: string, patch: Partial<Phaser4Filter>) => void;
  onDeleteFilter: (filterId: string) => void;
  onSelectFilter: (objectId: string, filterId: string) => void;
  onUpdateSceneSettings: (patch: Partial<SceneSettings>) => void;
  onUpdatePrefabProperties: (props: UserPropertyDef[]) => void;
  onExportTiledJSON?: () => void;
}

const FILTER_TYPES: Phaser4FilterType[] = [
  'Bloom',
  'Glow',
  'Shadow',
  'Blur',
  'ColorMatrix',
  'Pixelate',
  'Vignette',
  'Barrel',
  'Bokeh',
  'Displacement',
];

const COLOR_MATRIX_PRESETS: ColorMatrixPreset[] = [
  'none',
  'grayscale',
  'sepia',
  'negative',
  'vintage',
  'kodachrome',
  'technicolor',
  'night',
];

const Section: React.FC<{
  title: string;
  defaultOpen?: boolean;
  action?: React.ReactNode;
  children: React.ReactNode;
}> = ({ title, defaultOpen = true, action, children }) => {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <div className="border-b border-[#262932]">
      <div className="flex items-center justify-between px-3 py-1.5 bg-[#1f2229]">
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          className="flex items-center gap-1.5 text-xs font-semibold text-zinc-200 hover:text-white flex-1 text-left"
        >
          {open ? <ChevronDown className="w-3.5 h-3.5 text-zinc-400" /> : <ChevronRight className="w-3.5 h-3.5 text-zinc-400" />}
          {title}
        </button>
        {action}
      </div>
      {open && <div className="p-3 space-y-2.5">{children}</div>}
    </div>
  );
};

const NumField: React.FC<{
  label: string;
  value: number;
  step?: number;
  min?: number;
  max?: number;
  onChange: (val: number) => void;
}> = ({ label, value, step = 1, min, max, onChange }) => (
  <label className="flex flex-col gap-1">
    <span className="text-[11px] text-zinc-400">{label}</span>
    <input
      type="number"
      step={step}
      min={min}
      max={max}
      value={Number.isFinite(value) ? value : 0}
      onChange={(e) => {
        const parsed = parseFloat(e.target.value);
        if (!Number.isNaN(parsed)) onChange(parsed);
      }}
      className="w-full bg-[#141518] border border-[#2d313c] rounded px-2 py-1 text-xs font-mono tabular-nums text-zinc-100 focus:outline-none focus:border-sky-500/60"
    />
  </label>
);

export const InspectorPanel: React.FC<InspectorPanelProps> = ({
  project,
  activeScene,
  selectedObject,
  selectedFilterInfo,
  onUpdateObject,
  onAddFilter,
  onUpdateFilter,
  onDeleteFilter,
  onSelectFilter,
  onUpdateSceneSettings,
  onUpdatePrefabProperties,
  onExportTiledJSON,
}) => {
  const [filterPickerOpen, setFilterPickerOpen] = useState(false);
  const [compPickerOpen, setCompPickerOpen] = useState(false);

  const allTextures = project.assetPack.sections.flatMap((s) =>
    s.files.filter((f) => f.type === 'image' || f.type === 'spritesheet')
  );

  // Case 1: Phaser 4.2 Filter Node Selected
  if (selectedFilterInfo) {
    const { object, filter } = selectedFilterInfo;
    return (
      <aside className="h-full w-full bg-[#1b1d22] flex flex-col min-h-0">
        <div className="h-8 px-3 border-b border-[#262932] flex items-center justify-between bg-[#1f2229] shrink-0">
          <div className="flex items-center gap-1.5">
            <Wand2 className="w-3.5 h-3.5 text-amber-400" />
            <span className="text-xs font-semibold text-zinc-200">
              Filter · {filter.type}
            </span>
          </div>
          <button
            type="button"
            onClick={() => onDeleteFilter(filter.id)}
            aria-label={`Delete ${filter.label}`}
            className="text-zinc-400 hover:text-rose-400 p-1 rounded"
            title="Remove Filter"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto">
          <Section title="Phaser 4.2 Filter Target">
            <div className="text-[11px] text-zinc-400">
              Attached to <span className="text-zinc-100 font-mono">{object.label}</span>
            </div>
            <label className="flex flex-col gap-1">
              <span className="text-[11px] text-zinc-400">Variable Name</span>
              <input
                type="text"
                value={filter.label}
                onChange={(e) => onUpdateFilter(filter.id, { label: e.target.value })}
                className="bg-[#141518] border border-[#2d313c] rounded px-2 py-1 text-xs font-mono text-zinc-100"
              />
            </label>
            <div className="grid grid-cols-2 gap-2">
              <label className="flex flex-col gap-1">
                <span className="text-[11px] text-zinc-400">Filter List Slot</span>
                <select
                  value={filter.slot}
                  onChange={(e) => onUpdateFilter(filter.id, { slot: e.target.value as FilterSlot })}
                  className="bg-[#141518] border border-[#2d313c] rounded px-2 py-1 text-xs text-zinc-100"
                >
                  <option value="internal">internal</option>
                  <option value="external">external</option>
                </select>
              </label>
              <label className="flex flex-col gap-1">
                <span className="text-[11px] text-zinc-400">Scope</span>
                <select
                  value={filter.scope}
                  onChange={(e) => onUpdateFilter(filter.id, { scope: e.target.value as VariableScope })}
                  className="bg-[#141518] border border-[#2d313c] rounded px-2 py-1 text-xs text-zinc-100"
                >
                  <option value="METHOD">METHOD</option>
                  <option value="CLASS">CLASS</option>
                  <option value="PUBLIC">PUBLIC</option>
                </select>
              </label>
            </div>
            <label className="flex items-center gap-2 text-xs text-zinc-200 pt-1">
              <input
                type="checkbox"
                checked={filter.active}
                onChange={(e) => onUpdateFilter(filter.id, { active: e.target.checked })}
                className="accent-sky-500"
              />
              Filter Active
            </label>
          </Section>

          <Section title={`${filter.type} Parameters`}>
            {(filter.type === 'Bloom' || filter.type === 'Glow' || filter.type === 'Shadow' || filter.type === 'Blur') && (
              <label className="flex items-center justify-between gap-2">
                <span className="text-[11px] text-zinc-400">Color</span>
                <div className="flex items-center gap-2">
                  <input
                    type="color"
                    value={filter.color ?? '#38bdf8'}
                    onChange={(e) => onUpdateFilter(filter.id, { color: e.target.value })}
                    className="w-7 h-6 rounded border border-[#2d313c] bg-transparent cursor-pointer"
                  />
                  <span className="text-xs font-mono text-zinc-300">{filter.color ?? '#38bdf8'}</span>
                </div>
              </label>
            )}

            {filter.type === 'Bloom' && (
              <div className="grid grid-cols-2 gap-2">
                <NumField label="Strength" step={0.1} min={0} max={5} value={filter.strength ?? 1.4} onChange={(v) => onUpdateFilter(filter.id, { strength: v })} />
                <NumField label="Blur Strength" step={0.1} min={0} max={5} value={filter.blurStrength ?? 1.2} onChange={(v) => onUpdateFilter(filter.id, { blurStrength: v })} />
                <NumField label="Offset X" step={0.5} value={filter.offsetX ?? 1} onChange={(v) => onUpdateFilter(filter.id, { offsetX: v })} />
                <NumField label="Offset Y" step={0.5} value={filter.offsetY ?? 1} onChange={(v) => onUpdateFilter(filter.id, { offsetY: v })} />
                <NumField label="Steps" step={1} min={1} max={12} value={filter.steps ?? 4} onChange={(v) => onUpdateFilter(filter.id, { steps: v })} />
              </div>
            )}

            {filter.type === 'Glow' && (
              <div className="space-y-2">
                <div className="grid grid-cols-2 gap-2">
                  <NumField label="Outer Strength" step={0.2} min={0} max={12} value={filter.outerStrength ?? 4} onChange={(v) => onUpdateFilter(filter.id, { outerStrength: v })} />
                  <NumField label="Inner Strength" step={0.2} min={0} max={10} value={filter.innerStrength ?? 1} onChange={(v) => onUpdateFilter(filter.id, { innerStrength: v })} />
                </div>
                <label className="flex items-center gap-2 text-xs text-zinc-200">
                  <input
                    type="checkbox"
                    checked={Boolean(filter.knockout)}
                    onChange={(e) => onUpdateFilter(filter.id, { knockout: e.target.checked })}
                    className="accent-sky-500"
                  />
                  Knockout
                </label>
              </div>
            )}

            {filter.type === 'Shadow' && (
              <div className="grid grid-cols-2 gap-2">
                <NumField label="Offset X" step={1} value={filter.offsetX ?? 4} onChange={(v) => onUpdateFilter(filter.id, { offsetX: v })} />
                <NumField label="Offset Y" step={1} value={filter.offsetY ?? 8} onChange={(v) => onUpdateFilter(filter.id, { offsetY: v })} />
                <NumField label="Power" step={0.1} min={0.1} max={5} value={filter.power ?? 1.3} onChange={(v) => onUpdateFilter(filter.id, { power: v })} />
                <NumField label="Intensity" step={0.1} min={0} max={2} value={filter.intensity ?? 0.7} onChange={(v) => onUpdateFilter(filter.id, { intensity: v })} />
                <NumField label="Decay" step={0.05} min={0} max={1} value={filter.decay ?? 0.12} onChange={(v) => onUpdateFilter(filter.id, { decay: v })} />
                <NumField label="Samples" step={1} min={1} max={12} value={filter.samples ?? 6} onChange={(v) => onUpdateFilter(filter.id, { samples: v })} />
              </div>
            )}

            {filter.type === 'Blur' && (
              <div className="grid grid-cols-2 gap-2">
                <NumField label="Strength" step={0.2} min={0} max={8} value={filter.strength ?? 1.5} onChange={(v) => onUpdateFilter(filter.id, { strength: v })} />
                <NumField label="Quality" step={1} min={0} max={2} value={filter.quality ?? 1} onChange={(v) => onUpdateFilter(filter.id, { quality: v })} />
                <NumField label="Offset X" step={0.5} value={filter.offsetX ?? 2} onChange={(v) => onUpdateFilter(filter.id, { offsetX: v })} />
                <NumField label="Offset Y" step={0.5} value={filter.offsetY ?? 2} onChange={(v) => onUpdateFilter(filter.id, { offsetY: v })} />
              </div>
            )}

            {filter.type === 'ColorMatrix' && (
              <div className="space-y-2">
                <label className="flex flex-col gap-1">
                  <span className="text-[11px] text-zinc-400">Matrix Preset</span>
                  <select
                    value={filter.preset ?? 'none'}
                    onChange={(e) => onUpdateFilter(filter.id, { preset: e.target.value as ColorMatrixPreset })}
                    className="bg-[#141518] border border-[#2d313c] rounded px-2 py-1 text-xs text-zinc-100"
                  >
                    {COLOR_MATRIX_PRESETS.map((p) => (
                      <option key={p} value={p}>{p}</option>
                    ))}
                  </select>
                </label>
                <div className="grid grid-cols-2 gap-2">
                  <NumField label="Hue (deg)" step={5} min={-180} max={180} value={filter.hue ?? 0} onChange={(v) => onUpdateFilter(filter.id, { hue: v })} />
                  <NumField label="Brightness" step={0.1} min={0} max={3} value={filter.brightness ?? 1} onChange={(v) => onUpdateFilter(filter.id, { brightness: v })} />
                </div>
              </div>
            )}

            {filter.type === 'Pixelate' && (
              <NumField label="Pixel Size" step={1} min={1} max={32} value={filter.amount ?? 4} onChange={(v) => onUpdateFilter(filter.id, { amount: v })} />
            )}

            {filter.type === 'Vignette' && (
              <div className="grid grid-cols-2 gap-2">
                <NumField label="Radius" step={0.05} min={0.1} max={1} value={filter.radius ?? 0.75} onChange={(v) => onUpdateFilter(filter.id, { radius: v })} />
                <NumField label="Strength" step={0.05} min={0} max={1} value={filter.strength ?? 0.45} onChange={(v) => onUpdateFilter(filter.id, { strength: v })} />
              </div>
            )}

            {filter.type === 'Barrel' && (
              <NumField label="Amount" step={0.05} min={0.5} max={2.5} value={filter.amount ?? 1.15} onChange={(v) => onUpdateFilter(filter.id, { amount: v })} />
            )}

            {filter.type === 'Bokeh' && (
              <div className="grid grid-cols-2 gap-2">
                <NumField label="Radius" step={0.1} min={0} max={3} value={filter.radius ?? 0.5} onChange={(v) => onUpdateFilter(filter.id, { radius: v })} />
                <NumField label="Contrast" step={0.05} min={0} max={2} value={filter.contrast ?? 0.25} onChange={(v) => onUpdateFilter(filter.id, { contrast: v })} />
              </div>
            )}

            {filter.type === 'Displacement' && (
              <div className="grid grid-cols-2 gap-2">
                <NumField label="Offset X" step={0.01} value={filter.offsetX ?? 0.02} onChange={(v) => onUpdateFilter(filter.id, { offsetX: v })} />
                <NumField label="Offset Y" step={0.01} value={filter.offsetY ?? 0.02} onChange={(v) => onUpdateFilter(filter.id, { offsetY: v })} />
              </div>
            )}
          </Section>
        </div>
      </aside>
    );
  }

  // Case 2: No Object Selected -> Scene & Compiler Inspector
  if (!selectedObject) {
    const isIsoScene = activeScene.settings.projection === 'isometric';
    return (
      <aside className="h-full w-full bg-[#1b1d22] flex flex-col min-h-0">
        <div className="h-8 px-3 border-b border-[#262932] flex items-center justify-between bg-[#1f2229] shrink-0">
          <div className="flex items-center gap-1.5">
            <Sliders className="w-3.5 h-3.5 text-sky-400" />
            <span className="text-xs font-semibold text-zinc-200">
              Inspector · {activeScene.isPrefab ? 'Prefab' : 'Scene'}
            </span>
          </div>
          <span className="text-[10px] font-mono text-zinc-400">Phaser 4.2</span>
        </div>

        <div className="flex-1 overflow-y-auto">
          <Section title="Scene Settings">
            <label className="flex flex-col gap-1">
              <span className="text-[11px] text-zinc-400">Scene Key</span>
              <input
                type="text"
                value={activeScene.settings.sceneKey}
                onChange={(e) => onUpdateSceneSettings({ sceneKey: e.target.value })}
                className="bg-[#141518] border border-[#2d313c] rounded px-2 py-1 text-xs font-mono text-zinc-100"
              />
            </label>
            <div className="grid grid-cols-2 gap-2">
              <NumField
                label="Border Width"
                step={16}
                min={64}
                value={activeScene.settings.borderWidth}
                onChange={(v) => onUpdateSceneSettings({ borderWidth: v })}
              />
              <NumField
                label="Border Height"
                step={16}
                min={64}
                value={activeScene.settings.borderHeight}
                onChange={(v) => onUpdateSceneSettings({ borderHeight: v })}
              />
            </div>
            <label className="flex items-center justify-between">
              <span className="text-[11px] text-zinc-400">Background Color</span>
              <div className="flex items-center gap-2">
                <input
                  type="color"
                  value={activeScene.settings.backgroundColor}
                  onChange={(e) => onUpdateSceneSettings({ backgroundColor: e.target.value })}
                  className="w-7 h-6 rounded border border-[#2d313c] bg-transparent cursor-pointer"
                />
                <span className="text-xs font-mono text-zinc-300">{activeScene.settings.backgroundColor}</span>
              </div>
            </label>
          </Section>

          <Section title="Projection & Isometric 2.5D">
            <label className="flex flex-col gap-1">
              <span className="text-[11px] text-zinc-400">Projection Mode</span>
              <select
                value={activeScene.settings.projection ?? 'orthographic'}
                onChange={(e) =>
                  onUpdateSceneSettings({ projection: e.target.value as SceneProjection })
                }
                className="bg-[#141518] border border-[#2d313c] rounded px-2 py-1 text-xs text-zinc-100"
              >
                <option value="orthographic">Orthographic (2D)</option>
                <option value="isometric">Isometric (2.5D Level Studio)</option>
              </select>
            </label>
            {isIsoScene && (
              <>
                <div className="grid grid-cols-2 gap-2">
                  <NumField
                    label="Tile Width"
                    min={32}
                    max={128}
                    step={4}
                    value={activeScene.settings.isoTileWidth ?? 64}
                    onChange={(v) => onUpdateSceneSettings({ isoTileWidth: v })}
                  />
                  <NumField
                    label="Tile Height"
                    min={16}
                    max={64}
                    step={2}
                    value={activeScene.settings.isoTileHeight ?? 32}
                    onChange={(v) => onUpdateSceneSettings({ isoTileHeight: v })}
                  />
                  <NumField
                    label="Elevation Step"
                    min={8}
                    max={64}
                    step={2}
                    value={activeScene.settings.isoElevationStep ?? 24}
                    onChange={(v) => onUpdateSceneSettings({ isoElevationStep: v })}
                  />
                  <NumField
                    label="Grid Cols"
                    min={4}
                    max={32}
                    step={1}
                    value={activeScene.settings.isoCols ?? 12}
                    onChange={(v) => onUpdateSceneSettings({ isoCols: v })}
                  />
                  <NumField
                    label="Grid Rows"
                    min={4}
                    max={32}
                    step={1}
                    value={activeScene.settings.isoRows ?? 12}
                    onChange={(v) => onUpdateSceneSettings({ isoRows: v })}
                  />
                </div>
                {onExportTiledJSON && (
                  <button
                    type="button"
                    onClick={onExportTiledJSON}
                    className="w-full mt-1 px-2.5 py-1.5 rounded bg-cyan-500/15 hover:bg-cyan-500/25 border border-cyan-500/35 text-xs font-medium text-cyan-200 flex items-center justify-center gap-1.5"
                  >
                    <Download className="w-3.5 h-3.5" />
                    Export Tiled Isometric (.tmj)
                  </button>
                )}
              </>
            )}
          </Section>

          <Section title="Snapping Grid">
            <label className="flex items-center gap-2 text-xs text-zinc-200">
              <input
                type="checkbox"
                checked={activeScene.settings.snapEnabled}
                onChange={(e) => onUpdateSceneSettings({ snapEnabled: e.target.checked })}
                className="accent-sky-500"
              />
              Enable Snap to Grid
            </label>
            <div className="grid grid-cols-2 gap-2">
              <NumField
                label="Snap Width"
                min={2}
                max={128}
                value={activeScene.settings.snapWidth}
                onChange={(v) => onUpdateSceneSettings({ snapWidth: v })}
              />
              <NumField
                label="Snap Height"
                min={2}
                max={128}
                value={activeScene.settings.snapHeight}
                onChange={(v) => onUpdateSceneSettings({ snapHeight: v })}
              />
            </div>
          </Section>

          <Section title="Phaser 4.2 Compiler">
            <label className="flex flex-col gap-1">
              <span className="text-[11px] text-zinc-400">Output Language</span>
              <select
                value={activeScene.settings.compilerOutputLanguage}
                onChange={(e) =>
                  onUpdateSceneSettings({
                    compilerOutputLanguage: e.target.value as 'TypeScript' | 'JavaScript',
                  })
                }
                className="bg-[#141518] border border-[#2d313c] rounded px-2 py-1 text-xs text-zinc-100"
              >
                <option value="TypeScript">TypeScript (.ts)</option>
                <option value="JavaScript">ES6 JavaScript (.js)</option>
              </select>
            </label>
            <label className="flex flex-col gap-1">
              <span className="text-[11px] text-zinc-400">Super Class</span>
              <input
                type="text"
                value={activeScene.settings.superClassName}
                onChange={(e) => onUpdateSceneSettings({ superClassName: e.target.value })}
                className="bg-[#141518] border border-[#2d313c] rounded px-2 py-1 text-xs font-mono text-zinc-100"
              />
            </label>
            <label className="flex flex-col gap-1">
              <span className="text-[11px] text-zinc-400">Create Method Name</span>
              <input
                type="text"
                value={activeScene.settings.createMethodName}
                onChange={(e) => onUpdateSceneSettings({ createMethodName: e.target.value })}
                className="bg-[#141518] border border-[#2d313c] rounded px-2 py-1 text-xs font-mono text-zinc-100"
              />
            </label>
            <label className="flex items-center gap-2 text-xs text-zinc-200">
              <input
                type="checkbox"
                checked={activeScene.settings.exportClass}
                onChange={(e) => onUpdateSceneSettings({ exportClass: e.target.checked })}
                className="accent-sky-500"
              />
              Export Default Class
            </label>
          </Section>

          {activeScene.isPrefab && (
            <Section
              title="Prefab User Properties"
              action={
                <button
                  type="button"
                  onClick={() =>
                    onUpdatePrefabProperties([
                      ...activeScene.prefabUserProperties,
                      {
                        name: `prop${activeScene.prefabUserProperties.length + 1}`,
                        label: `Property ${activeScene.prefabUserProperties.length + 1}`,
                        type: 'number',
                        defaultValue: 1,
                      },
                    ])
                  }
                  aria-label="Add Prefab User Property"
                  className="p-0.5 text-amber-400 hover:text-amber-300"
                >
                  <Plus className="w-3.5 h-3.5" />
                </button>
              }
            >
              {activeScene.prefabUserProperties.map((prop, idx) => (
                <div key={idx} className="p-2 rounded bg-[#141518] border border-[#262932] space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <input
                      type="text"
                      value={prop.name}
                      onChange={(e) => {
                        const next = [...activeScene.prefabUserProperties];
                        next[idx] = { ...prop, name: e.target.value, label: e.target.value };
                        onUpdatePrefabProperties(next);
                      }}
                      className="flex-1 bg-[#1b1d22] border border-[#2d313c] rounded px-1.5 py-0.5 text-xs font-mono text-zinc-100"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        onUpdatePrefabProperties(activeScene.prefabUserProperties.filter((_, i) => i !== idx))
                      }
                      aria-label={`Remove property ${prop.name}`}
                      className="text-zinc-500 hover:text-rose-400"
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                  </div>
                  <div className="grid grid-cols-2 gap-1.5">
                    <select
                      value={prop.type}
                      onChange={(e) => {
                        const t = e.target.value as UserPropertyDef['type'];
                        const next = [...activeScene.prefabUserProperties];
                        next[idx] = {
                          ...prop,
                          type: t,
                          defaultValue: t === 'number' ? 0 : t === 'boolean' ? false : t === 'color' ? '#38bdf8' : '',
                        };
                        onUpdatePrefabProperties(next);
                      }}
                      className="bg-[#1b1d22] border border-[#2d313c] rounded px-1.5 py-0.5 text-[11px] text-zinc-200"
                    >
                      <option value="number">Number</option>
                      <option value="string">String</option>
                      <option value="boolean">Boolean</option>
                      <option value="color">Color</option>
                    </select>
                    <input
                      type="text"
                      value={String(prop.defaultValue)}
                      onChange={(e) => {
                        const next = [...activeScene.prefabUserProperties];
                        const raw = e.target.value;
                        next[idx] = {
                          ...prop,
                          defaultValue:
                            prop.type === 'number'
                              ? Number(raw) || 0
                              : prop.type === 'boolean'
                                ? raw === 'true'
                                : raw,
                        };
                        onUpdatePrefabProperties(next);
                      }}
                      className="bg-[#1b1d22] border border-[#2d313c] rounded px-1.5 py-0.5 text-[11px] font-mono text-zinc-200"
                    />
                  </div>
                </div>
              ))}
            </Section>
          )}
        </div>
      </aside>
    );
  }

  // Case 3: Game Object Selected
  const obj = selectedObject;
  const linkedPrefab = obj.prefabId ? project.scenes.find((s) => s.id === obj.prefabId) : undefined;
  const isLayer = obj.type === 'Layer';
  const isIsoScene = activeScene.settings.projection === 'isometric';

  return (
    <aside className="h-full w-full bg-[#1b1d22] flex flex-col min-h-0">
      <div className="h-8 px-3 border-b border-[#262932] flex items-center justify-between bg-[#1f2229] shrink-0">
        <span className="text-xs font-semibold text-zinc-200 truncate flex items-center gap-1.5">
          {isLayer && <Layers className="w-3.5 h-3.5 text-cyan-400 shrink-0" />}
          Inspector · {obj.label}
        </span>
        <span className="text-[10px] font-mono text-sky-400 shrink-0">{obj.type}</span>
      </div>

      <div className="flex-1 overflow-y-auto">
        {/* Variable */}
        <Section title="Variable">
          <label className="flex flex-col gap-1">
            <span className="text-[11px] text-zinc-400">Name</span>
            <input
              type="text"
              value={obj.label}
              onChange={(e) => onUpdateObject(obj.id, { label: e.target.value })}
              className="bg-[#141518] border border-[#2d313c] rounded px-2 py-1 text-xs font-mono text-zinc-100"
            />
          </label>
          <label className="flex flex-col gap-1">
            <span className="text-[11px] text-zinc-400">Scope</span>
            <select
              value={obj.scope}
              onChange={(e) => onUpdateObject(obj.id, { scope: e.target.value as VariableScope })}
              className="bg-[#141518] border border-[#2d313c] rounded px-2 py-1 text-xs text-zinc-100"
            >
              <option value="METHOD">METHOD (local const)</option>
              <option value="CLASS">CLASS (private field)</option>
              <option value="PUBLIC">PUBLIC (public field)</option>
              <option value="NESTED_PREFAB">NESTED_PREFAB</option>
            </select>
          </label>
        </Section>

        {/* Phaser 4.2 Layer Info (World-space pass-through) */}
        {isLayer ? (
          <Section title="Phaser 4.2 Layer">
            <div className="p-2 rounded bg-cyan-500/10 border border-cyan-500/25 text-[11px] text-cyan-200 space-y-1">
              <div className="font-semibold flex items-center gap-1.5">
                <Layers className="w-3.5 h-3.5 text-cyan-400" />
                Phaser.GameObjects.Layer
              </div>
              <p className="text-zinc-300 leading-relaxed">
                Groups {obj.children?.length ?? 0} children for shared depth sorting, collective visibility, and layer-wide Phaser 4.2 Unified Filters without altering child world coordinates.
              </p>
            </div>
            <NumField label="Layer Depth" step={1} value={obj.depth} onChange={(v) => onUpdateObject(obj.id, { depth: v })} />
          </Section>
        ) : (
          <>
            {/* Isometric Coordinates when inside an Isometric Scene */}
            {isIsoScene && (
              <Section title="Isometric 2.5D Coords">
                <div className="flex items-center gap-1.5 text-[11px] text-cyan-300">
                  <Hexagon className="w-3.5 h-3.5" />
                  Auto-projected & Painter Depth-Sorted
                </div>
                <div className="grid grid-cols-3 gap-2">
                  <NumField
                    label="Iso X"
                    step={1}
                    value={obj.isoCoords?.ix ?? 0}
                    onChange={(ix) => {
                      const iy = obj.isoCoords?.iy ?? 0;
                      const iz = obj.isoCoords?.iz ?? 0;
                      const pt = isoToScreen(ix, iy, iz, activeScene.settings);
                      onUpdateObject(obj.id, {
                        isoCoords: { ix, iy, iz },
                        x: Math.round(pt.x),
                        y: Math.round(pt.y - 12),
                        depth: computeIsoDepth(ix, iy, iz, 5),
                      });
                    }}
                  />
                  <NumField
                    label="Iso Y"
                    step={1}
                    value={obj.isoCoords?.iy ?? 0}
                    onChange={(iy) => {
                      const ix = obj.isoCoords?.ix ?? 0;
                      const iz = obj.isoCoords?.iz ?? 0;
                      const pt = isoToScreen(ix, iy, iz, activeScene.settings);
                      onUpdateObject(obj.id, {
                        isoCoords: { ix, iy, iz },
                        x: Math.round(pt.x),
                        y: Math.round(pt.y - 12),
                        depth: computeIsoDepth(ix, iy, iz, 5),
                      });
                    }}
                  />
                  <NumField
                    label="Elev Z"
                    step={1}
                    min={0}
                    max={8}
                    value={obj.isoCoords?.iz ?? 0}
                    onChange={(iz) => {
                      const ix = obj.isoCoords?.ix ?? 0;
                      const iy = obj.isoCoords?.iy ?? 0;
                      const pt = isoToScreen(ix, iy, iz, activeScene.settings);
                      onUpdateObject(obj.id, {
                        isoCoords: { ix, iy, iz },
                        x: Math.round(pt.x),
                        y: Math.round(pt.y - 12),
                        depth: computeIsoDepth(ix, iy, iz, 5),
                      });
                    }}
                  />
                </div>
              </Section>
            )}

            {/* Transform */}
            <Section title="Transform">
              <div className="grid grid-cols-2 gap-2">
                <NumField label="X" value={obj.x} onChange={(v) => onUpdateObject(obj.id, { x: v })} />
                <NumField label="Y" value={obj.y} onChange={(v) => onUpdateObject(obj.id, { y: v })} />
                <NumField label="Width" min={4} value={obj.width} onChange={(v) => onUpdateObject(obj.id, { width: v })} />
                <NumField label="Height" min={4} value={obj.height} onChange={(v) => onUpdateObject(obj.id, { height: v })} />
                <NumField label="Scale X" step={0.05} value={obj.scaleX} onChange={(v) => onUpdateObject(obj.id, { scaleX: v })} />
                <NumField label="Scale Y" step={0.05} value={obj.scaleY} onChange={(v) => onUpdateObject(obj.id, { scaleY: v })} />
                <NumField label="Angle (°)" step={1} value={obj.angle} onChange={(v) => onUpdateObject(obj.id, { angle: v })} />
                <NumField label="Depth" step={1} value={obj.depth} onChange={(v) => onUpdateObject(obj.id, { depth: v })} />
              </div>
            </Section>

            {/* Origin & Flip */}
            <Section title="Origin & Flip" defaultOpen={false}>
              <div className="grid grid-cols-2 gap-2">
                <NumField label="Origin X" step={0.1} min={0} max={1} value={obj.originX} onChange={(v) => onUpdateObject(obj.id, { originX: v })} />
                <NumField label="Origin Y" step={0.1} min={0} max={1} value={obj.originY} onChange={(v) => onUpdateObject(obj.id, { originY: v })} />
              </div>
              <div className="flex items-center gap-4 pt-1">
                <label className="flex items-center gap-1.5 text-xs text-zinc-200">
                  <input type="checkbox" checked={obj.flipX} onChange={(e) => onUpdateObject(obj.id, { flipX: e.target.checked })} className="accent-sky-500" />
                  Flip X
                </label>
                <label className="flex items-center gap-1.5 text-xs text-zinc-200">
                  <input type="checkbox" checked={obj.flipY} onChange={(e) => onUpdateObject(obj.id, { flipY: e.target.checked })} className="accent-sky-500" />
                  Flip Y
                </label>
              </div>
            </Section>
          </>
        )}

        {/* Display */}
        <Section title="Display & Tint">
          <div className="grid grid-cols-2 gap-2">
            <NumField label="Alpha" step={0.05} min={0} max={1} value={obj.alpha} onChange={(v) => onUpdateObject(obj.id, { alpha: v })} />
            <label className="flex flex-col gap-1">
              <span className="text-[11px] text-zinc-400">Blend Mode</span>
              <select
                value={obj.blendMode}
                onChange={(e) => onUpdateObject(obj.id, { blendMode: e.target.value as SceneGameObject['blendMode'] })}
                className="bg-[#141518] border border-[#2d313c] rounded px-2 py-1 text-xs text-zinc-100"
              >
                <option value="NORMAL">NORMAL</option>
                <option value="ADD">ADD</option>
                <option value="MULTIPLY">MULTIPLY</option>
                <option value="SCREEN">SCREEN</option>
              </select>
            </label>
          </div>
          <div className="flex items-center justify-between">
            <label className="flex items-center gap-2 text-xs text-zinc-200">
              <input
                type="checkbox"
                checked={obj.visible}
                onChange={(e) => onUpdateObject(obj.id, { visible: e.target.checked })}
                className="accent-sky-500"
              />
              Visible
            </label>
            <div className="flex items-center gap-1.5">
              <span className="text-[11px] text-zinc-400">Tint</span>
              <input
                type="color"
                value={obj.tint || '#ffffff'}
                onChange={(e) => onUpdateObject(obj.id, { tint: e.target.value })}
                className="w-6 h-5 rounded border border-[#2d313c] bg-transparent cursor-pointer"
              />
            </div>
          </div>
        </Section>

        {/* Type-Specific Sections */}
        {(obj.type === 'Image' ||
          obj.type === 'Sprite' ||
          obj.type === 'TileSprite' ||
          obj.type === 'NineSlice' ||
          obj.type === 'ArcadeImage' ||
          obj.type === 'ArcadeSprite' ||
          obj.type === 'PrefabInstance') && (
          <Section title="Texture & Animation">
            <label className="flex flex-col gap-1">
              <span className="text-[11px] text-zinc-400">Texture Key</span>
              <select
                value={obj.textureKey ?? ''}
                onChange={(e) => onUpdateObject(obj.id, { textureKey: e.target.value })}
                className="bg-[#141518] border border-[#2d313c] rounded px-2 py-1 text-xs font-mono text-zinc-100"
              >
                {allTextures.map((t) => (
                  <option key={t.id} value={t.key}>
                    {t.key} ({t.type})
                  </option>
                ))}
              </select>
            </label>
            {(obj.type === 'Sprite' || obj.type === 'ArcadeSprite' || obj.type === 'PrefabInstance') && (
              <>
                <div className="grid grid-cols-2 gap-2">
                  <NumField label="Frame" min={0} value={obj.frame ?? 0} onChange={(v) => onUpdateObject(obj.id, { frame: v })} />
                  <label className="flex flex-col gap-1">
                    <span className="text-[11px] text-zinc-400">Animation</span>
                    <select
                      value={obj.animationKey ?? ''}
                      onChange={(e) => onUpdateObject(obj.id, { animationKey: e.target.value || undefined })}
                      className="bg-[#141518] border border-[#2d313c] rounded px-2 py-1 text-xs text-zinc-100"
                    >
                      <option value="">(none)</option>
                      {project.animations.map((a) => (
                        <option key={a.id} value={a.key}>{a.key}</option>
                      ))}
                    </select>
                  </label>
                </div>
                <label className="flex items-center gap-2 text-xs text-zinc-200">
                  <input
                    type="checkbox"
                    checked={Boolean(obj.animationPlayOnAwake)}
                    onChange={(e) => onUpdateObject(obj.id, { animationPlayOnAwake: e.target.checked })}
                    className="accent-sky-500"
                  />
                  Play Animation on Awake
                </label>
              </>
            )}
            {obj.type === 'TileSprite' && (
              <div className="grid grid-cols-2 gap-2">
                <NumField label="Tile Scale X" step={0.1} min={0.1} value={obj.tileScaleX ?? 1} onChange={(v) => onUpdateObject(obj.id, { tileScaleX: v })} />
                <NumField label="Tile Scale Y" step={0.1} min={0.1} value={obj.tileScaleY ?? 1} onChange={(v) => onUpdateObject(obj.id, { tileScaleY: v })} />
              </div>
            )}
          </Section>
        )}

        {obj.type === 'Text' && (
          <Section title="Text Style">
            <label className="flex flex-col gap-1">
              <span className="text-[11px] text-zinc-400">Content</span>
              <input
                type="text"
                value={obj.text ?? ''}
                onChange={(e) => onUpdateObject(obj.id, { text: e.target.value })}
                className="bg-[#141518] border border-[#2d313c] rounded px-2 py-1 text-xs text-zinc-100"
              />
            </label>
            <div className="grid grid-cols-2 gap-2">
              <NumField label="Font Size" min={8} max={144} value={obj.fontSize ?? 24} onChange={(v) => onUpdateObject(obj.id, { fontSize: v })} />
              <NumField label="Stroke Width" min={0} max={16} value={obj.strokeThickness ?? 0} onChange={(v) => onUpdateObject(obj.id, { strokeThickness: v })} />
            </div>
            <div className="flex items-center justify-between">
              <label className="flex items-center gap-1.5 text-[11px] text-zinc-400">
                Color
                <input
                  type="color"
                  value={obj.fontColor ?? '#ffffff'}
                  onChange={(e) => onUpdateObject(obj.id, { fontColor: e.target.value })}
                  className="w-6 h-5 rounded border border-[#2d313c] bg-transparent cursor-pointer"
                />
              </label>
              <label className="flex items-center gap-1.5 text-[11px] text-zinc-400">
                Stroke
                <input
                  type="color"
                  value={obj.strokeColor ?? '#000000'}
                  onChange={(e) => onUpdateObject(obj.id, { strokeColor: e.target.value })}
                  className="w-6 h-5 rounded border border-[#2d313c] bg-transparent cursor-pointer"
                />
              </label>
            </div>
          </Section>
        )}

        {(obj.type === 'Rectangle' || obj.type === 'Ellipse' || obj.type === 'Triangle') && (
          <Section title="Shape Fill & Stroke">
            <div className="flex items-center justify-between">
              <label className="flex items-center gap-1.5 text-[11px] text-zinc-400">
                Fill
                <input
                  type="color"
                  value={obj.fillColor ?? '#38bdf8'}
                  onChange={(e) => onUpdateObject(obj.id, { fillColor: e.target.value })}
                  className="w-6 h-5 rounded border border-[#2d313c] bg-transparent cursor-pointer"
                />
              </label>
              <label className="flex items-center gap-1.5 text-[11px] text-zinc-400">
                Stroke
                <input
                  type="color"
                  value={obj.shapeStrokeColor ?? '#ffffff'}
                  onChange={(e) => onUpdateObject(obj.id, { shapeStrokeColor: e.target.value })}
                  className="w-6 h-5 rounded border border-[#2d313c] bg-transparent cursor-pointer"
                />
              </label>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <NumField label="Fill Alpha" step={0.1} min={0} max={1} value={obj.fillAlpha ?? 1} onChange={(v) => onUpdateObject(obj.id, { fillAlpha: v })} />
              <NumField label="Line Width" step={1} min={0} max={24} value={obj.lineWidth ?? 2} onChange={(v) => onUpdateObject(obj.id, { lineWidth: v })} />
            </div>
          </Section>
        )}

        {/* Prefab Overrides */}
        {linkedPrefab && (
          <Section title={`Prefab · ${linkedPrefab.name}`}>
            <div className="flex items-center gap-1.5 text-[11px] text-amber-300">
              <Package className="w-3.5 h-3.5" />
              Instance of {linkedPrefab.path}
            </div>
            {linkedPrefab.prefabUserProperties.map((prop) => {
              const currentVal = obj.prefabProps?.[prop.name] ?? prop.defaultValue;
              return (
                <label key={prop.name} className="flex items-center justify-between gap-2 text-xs">
                  <span className="text-zinc-400">{prop.label}</span>
                  {prop.type === 'boolean' ? (
                    <input
                      type="checkbox"
                      checked={Boolean(currentVal)}
                      onChange={(e) =>
                        onUpdateObject(obj.id, {
                          prefabProps: { ...(obj.prefabProps ?? {}), [prop.name]: e.target.checked },
                        })
                      }
                      className="accent-amber-500"
                    />
                  ) : prop.type === 'color' ? (
                    <input
                      type="color"
                      value={String(currentVal)}
                      onChange={(e) =>
                        onUpdateObject(obj.id, {
                          prefabProps: { ...(obj.prefabProps ?? {}), [prop.name]: e.target.value },
                        })
                      }
                      className="w-7 h-5 bg-transparent border border-[#2d313c] rounded cursor-pointer"
                    />
                  ) : (
                    <input
                      type={prop.type === 'number' ? 'number' : 'text'}
                      value={String(currentVal)}
                      onChange={(e) =>
                        onUpdateObject(obj.id, {
                          prefabProps: {
                            ...(obj.prefabProps ?? {}),
                            [prop.name]: prop.type === 'number' ? Number(e.target.value) : e.target.value,
                          },
                        })
                      }
                      className="w-28 bg-[#141518] border border-[#2d313c] rounded px-2 py-0.5 text-xs font-mono text-zinc-100"
                    />
                  )}
                </label>
              );
            })}
          </Section>
        )}

        {/* Phaser 4.2 Unified Filters */}
        <Section
          title={`Phaser 4.2 Filters (${obj.filters.length})`}
          action={
            <button
              type="button"
              onClick={() => setFilterPickerOpen((v) => !v)}
              aria-label="Add Phaser 4.2 Filter"
              className="flex items-center gap-1 px-1.5 py-0.5 text-[11px] font-medium text-amber-300 hover:bg-amber-500/15 rounded"
            >
              <Plus className="w-3 h-3" />
              Add
            </button>
          }
        >
          {filterPickerOpen && (
            <div className="p-2 rounded bg-[#141518] border border-amber-500/30 grid grid-cols-2 gap-1">
              {FILTER_TYPES.map((ft) => (
                <button
                  key={ft}
                  type="button"
                  onClick={() => {
                    onAddFilter(obj.id, ft);
                    setFilterPickerOpen(false);
                  }}
                  className="px-2 py-1 text-left text-[11px] text-zinc-200 hover:bg-amber-500/20 hover:text-amber-200 rounded transition-colors"
                >
                  {ft}
                </button>
              ))}
            </div>
          )}

          {obj.filters.length === 0 ? (
            <p className="text-[11px] text-zinc-500">
              No filters attached. Click Add to attach a Phaser 4.2 shader filter.
            </p>
          ) : (
            <div className="space-y-1">
              {obj.filters.map((flt) => (
                <div
                  key={flt.id}
                  className="flex items-center justify-between gap-1.5 px-2 py-1.5 rounded bg-[#141518] border border-[#262932]"
                >
                  <button
                    type="button"
                    onClick={() => onSelectFilter(obj.id, flt.id)}
                    className="flex items-center gap-1.5 text-xs text-zinc-200 hover:text-amber-300 flex-1 text-left truncate"
                  >
                    <Wand2 className="w-3 h-3 text-amber-400 shrink-0" />
                    <span className="truncate">{flt.label}</span>
                    <span className="text-[10px] font-mono text-zinc-500">
                      {flt.type}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onDeleteFilter(flt.id)}
                    aria-label={`Remove ${flt.label}`}
                    className="text-zinc-500 hover:text-rose-400 p-0.5"
                  >
                    <Trash2 className="w-3 h-3" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </Section>

        {/* Arcade Physics (not applicable to Phaser Layer) */}
        {!isLayer && (
        <Section
          title="Arcade Physics"
          defaultOpen={Boolean(obj.arcadeBody?.enabled)}
          action={
            <label className="flex items-center gap-1 text-[11px] text-emerald-400 cursor-pointer">
              <input
                type="checkbox"
                checked={Boolean(obj.arcadeBody?.enabled)}
                onChange={(e) => {
                  if (e.target.checked) {
                    onUpdateObject(obj.id, {
                      arcadeBody: obj.arcadeBody
                        ? { ...obj.arcadeBody, enabled: true }
                        : createDefaultArcadeBody('dynamic', obj.width, obj.height),
                    });
                  } else if (obj.arcadeBody) {
                    onUpdateObject(obj.id, {
                      arcadeBody: { ...obj.arcadeBody, enabled: false },
                    });
                  }
                }}
                className="accent-emerald-500"
              />
              Enable
            </label>
          }
        >
          {obj.arcadeBody?.enabled ? (
            <div className="space-y-2">
              <div className="grid grid-cols-2 gap-2">
                <label className="flex flex-col gap-1">
                  <span className="text-[11px] text-zinc-400">Body Type</span>
                  <select
                    value={obj.arcadeBody.bodyType}
                    onChange={(e) =>
                      onUpdateObject(obj.id, {
                        arcadeBody: {
                          ...obj.arcadeBody!,
                          bodyType: e.target.value as 'dynamic' | 'static',
                          immovable: e.target.value === 'static',
                          allowGravity: e.target.value === 'dynamic',
                        },
                      })
                    }
                    className="bg-[#141518] border border-[#2d313c] rounded px-2 py-1 text-xs text-zinc-100"
                  >
                    <option value="dynamic">Dynamic</option>
                    <option value="static">Static</option>
                  </select>
                </label>
                <label className="flex items-center gap-1.5 text-xs text-zinc-200 pt-4">
                  <input
                    type="checkbox"
                    checked={obj.arcadeBody.isCircle}
                    onChange={(e) =>
                      onUpdateObject(obj.id, {
                        arcadeBody: { ...obj.arcadeBody!, isCircle: e.target.checked },
                      })
                    }
                    className="accent-emerald-500"
                  />
                  Circle Body
                </label>
              </div>
              <div className="grid grid-cols-2 gap-2">
                {obj.arcadeBody.isCircle ? (
                  <NumField
                    label="Radius"
                    value={obj.arcadeBody.radius}
                    onChange={(v) => onUpdateObject(obj.id, { arcadeBody: { ...obj.arcadeBody!, radius: v } })}
                  />
                ) : (
                  <>
                    <NumField
                      label="Body W"
                      value={obj.arcadeBody.width}
                      onChange={(v) => onUpdateObject(obj.id, { arcadeBody: { ...obj.arcadeBody!, width: v } })}
                    />
                    <NumField
                      label="Body H"
                      value={obj.arcadeBody.height}
                      onChange={(v) => onUpdateObject(obj.id, { arcadeBody: { ...obj.arcadeBody!, height: v } })}
                    />
                  </>
                )}
                <NumField
                  label="Gravity Y"
                  step={20}
                  value={obj.arcadeBody.gravityY}
                  onChange={(v) => onUpdateObject(obj.id, { arcadeBody: { ...obj.arcadeBody!, gravityY: v } })}
                />
                <NumField
                  label="Bounce Y"
                  step={0.05}
                  min={0}
                  max={1}
                  value={obj.arcadeBody.bounceY}
                  onChange={(v) => onUpdateObject(obj.id, { arcadeBody: { ...obj.arcadeBody!, bounceY: v } })}
                />
              </div>
              <div className="flex flex-wrap gap-3 pt-1">
                <label className="flex items-center gap-1.5 text-[11px] text-zinc-300">
                  <input
                    type="checkbox"
                    checked={obj.arcadeBody.immovable}
                    onChange={(e) =>
                      onUpdateObject(obj.id, { arcadeBody: { ...obj.arcadeBody!, immovable: e.target.checked } })
                    }
                    className="accent-emerald-500"
                  />
                  Immovable
                </label>
                <label className="flex items-center gap-1.5 text-[11px] text-zinc-300">
                  <input
                    type="checkbox"
                    checked={obj.arcadeBody.collideWorldBounds}
                    onChange={(e) =>
                      onUpdateObject(obj.id, {
                        arcadeBody: { ...obj.arcadeBody!, collideWorldBounds: e.target.checked },
                      })
                    }
                    className="accent-emerald-500"
                  />
                  World Bounds
                </label>
              </div>
            </div>
          ) : (
            <div className="flex items-center gap-1.5 text-[11px] text-zinc-500">
              <Box className="w-3.5 h-3.5" />
              Arcade body disabled. Toggle Enable to add physics.
            </div>
          )}
        </Section>
        )}

        {/* User Components */}
        <Section
          title={`User Components (${obj.components.length})`}
          action={
            <button
              type="button"
              onClick={() => setCompPickerOpen((v) => !v)}
              aria-label="Attach User Component"
              className="flex items-center gap-1 px-1.5 py-0.5 text-[11px] font-medium text-cyan-300 hover:bg-cyan-500/15 rounded"
            >
              <Plus className="w-3 h-3" />
              Add
            </button>
          }
        >
          {compPickerOpen && (
            <div className="p-1.5 rounded bg-[#141518] border border-cyan-500/30 space-y-1">
              {project.userComponents.map((comp) => (
                <button
                  key={comp.id}
                  type="button"
                  onClick={() => {
                    const defaults: Record<string, string | number | boolean> = {};
                    for (const p of comp.properties) defaults[p.name] = p.defaultValue;
                    onUpdateObject(obj.id, {
                      components: [
                        ...obj.components,
                        { id: genId('att'), componentId: comp.id, properties: defaults },
                      ],
                    });
                    setCompPickerOpen(false);
                  }}
                  className="w-full px-2 py-1 text-left text-[11px] text-zinc-200 hover:bg-cyan-500/20 rounded"
                >
                  {comp.name}
                </button>
              ))}
            </div>
          )}

          {obj.components.length === 0 ? (
            <p className="text-[11px] text-zinc-500">No user components attached.</p>
          ) : (
            <div className="space-y-2">
              {obj.components.map((att) => {
                const def = project.userComponents.find((c) => c.id === att.componentId);
                if (!def) return null;
                return (
                  <div key={att.id} className="p-2 rounded bg-[#141518] border border-[#262932] space-y-1.5">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-medium text-cyan-300 flex items-center gap-1.5">
                        <Puzzle className="w-3 h-3" />
                        {def.name}
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          onUpdateObject(obj.id, {
                            components: obj.components.filter((c) => c.id !== att.id),
                          })
                        }
                        aria-label={`Detach ${def.name}`}
                        className="text-zinc-500 hover:text-rose-400"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    </div>
                    {def.properties.map((p) => {
                      const val = att.properties[p.name] ?? p.defaultValue;
                      return (
                        <label key={p.name} className="flex items-center justify-between gap-2 text-[11px]">
                          <span className="text-zinc-400">{p.label}</span>
                          {p.type === 'boolean' ? (
                            <input
                              type="checkbox"
                              checked={Boolean(val)}
                              onChange={(e) =>
                                onUpdateObject(obj.id, {
                                  components: obj.components.map((c) =>
                                    c.id === att.id
                                      ? { ...c, properties: { ...c.properties, [p.name]: e.target.checked } }
                                      : c
                                  ),
                                })
                              }
                              className="accent-cyan-500"
                            />
                          ) : (
                            <input
                              type={p.type === 'number' ? 'number' : 'text'}
                              value={String(val)}
                              onChange={(e) =>
                                onUpdateObject(obj.id, {
                                  components: obj.components.map((c) =>
                                    c.id === att.id
                                      ? {
                                          ...c,
                                          properties: {
                                            ...c.properties,
                                            [p.name]:
                                              p.type === 'number' ? Number(e.target.value) : e.target.value,
                                          },
                                        }
                                      : c
                                  ),
                                })
                              }
                              className="w-24 bg-[#1b1d22] border border-[#2d313c] rounded px-1.5 py-0.5 text-[11px] font-mono text-zinc-100"
                            />
                          )}
                        </label>
                      );
                    })}
                  </div>
                );
              })}
            </div>
          )}
        </Section>
      </div>
    </aside>
  );
};
