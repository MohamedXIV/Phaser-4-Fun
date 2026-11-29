import React, { useState } from 'react';
import { Puzzle, Plus, Trash2 } from 'lucide-react';
import { compileUserComponentToCode } from '../editor/compiler';
import { genId } from '../editor/sceneOps';
import type { UserComponentDefinition, UserPropertyDef } from '../editor/types';

interface ComponentsEditorProps {
  components: UserComponentDefinition[];
  onUpdateComponents: (next: UserComponentDefinition[]) => void;
}

export const ComponentsEditor: React.FC<ComponentsEditorProps> = ({
  components,
  onUpdateComponents,
}) => {
  const [selectedId, setSelectedId] = useState(components[0]?.id ?? '');
  const selected = components.find((c) => c.id === selectedId) ?? components[0];

  const updateSelected = (patch: Partial<UserComponentDefinition>) => {
    if (!selected) return;
    onUpdateComponents(components.map((c) => (c.id === selected.id ? { ...c, ...patch } : c)));
  };

  const handleAddComponent = () => {
    const comp: UserComponentDefinition = {
      id: genId('comp'),
      name: `CustomBehavior${components.length + 1}`,
      gameObjectType: 'Phaser.GameObjects.Sprite',
      exportClass: true,
      description: 'Reusable Phaser 4.2 user component script.',
      properties: [
        { name: 'enabled', label: 'Enabled', type: 'boolean', defaultValue: true },
      ],
    };
    onUpdateComponents([...components, comp]);
    setSelectedId(comp.id);
  };

  return (
    <div className="flex-1 bg-[#141518] flex flex-col min-h-0">
      <div className="h-10 px-4 border-b border-[#262932] bg-[#1b1d22] flex items-center justify-between shrink-0">
        <div className="flex items-center gap-2 text-xs">
          <Puzzle className="w-4 h-4 text-cyan-400" />
          <span className="font-semibold text-zinc-100">User Components Editor</span>
          <span className="text-zinc-500">·</span>
          <span className="font-mono text-zinc-400">scripts/GameComponents.components</span>
        </div>
        <button
          type="button"
          onClick={handleAddComponent}
          className="px-2.5 py-1 rounded text-xs font-medium bg-cyan-600 hover:bg-cyan-500 text-white flex items-center gap-1"
        >
          <Plus className="w-3.5 h-3.5" />
          New Component
        </button>
      </div>

      <div className="flex-1 flex min-h-0">
        {/* Component List */}
        <div className="w-56 border-r border-[#262932] bg-[#181a20] p-2 space-y-1 overflow-y-auto shrink-0">
          {components.map((c) => (
            <div
              key={c.id}
              className={`flex items-center justify-between px-2.5 py-1.5 rounded text-xs ${
                selected?.id === c.id
                  ? 'bg-cyan-500/20 text-cyan-200'
                  : 'text-zinc-300 hover:bg-[#23262e]'
              }`}
            >
              <button
                type="button"
                onClick={() => setSelectedId(c.id)}
                className="flex-1 text-left font-mono truncate"
              >
                {c.name}
              </button>
              <button
                type="button"
                onClick={() => onUpdateComponents(components.filter((x) => x.id !== c.id))}
                aria-label={`Delete component ${c.name}`}
                className="text-zinc-500 hover:text-rose-400 p-0.5"
              >
                <Trash2 className="w-3 h-3" />
              </button>
            </div>
          ))}
        </div>

        {/* Component Properties & Live Compiled TS */}
        {selected && (
          <div className="flex-1 grid grid-cols-1 lg:grid-cols-2 min-h-0">
            <div className="p-4 overflow-y-auto space-y-4 border-r border-[#262932]">
              <div className="space-y-2.5">
                <label className="flex flex-col gap-1">
                  <span className="text-[11px] text-zinc-400">Component Name</span>
                  <input
                    type="text"
                    value={selected.name}
                    onChange={(e) => updateSelected({ name: e.target.value })}
                    className="bg-[#1b1d22] border border-[#2d313c] rounded px-2.5 py-1 text-xs font-mono text-zinc-100"
                  />
                </label>
                <label className="flex flex-col gap-1">
                  <span className="text-[11px] text-zinc-400">Game Object Type</span>
                  <input
                    type="text"
                    value={selected.gameObjectType}
                    onChange={(e) => updateSelected({ gameObjectType: e.target.value })}
                    className="bg-[#1b1d22] border border-[#2d313c] rounded px-2.5 py-1 text-xs font-mono text-zinc-100"
                  />
                </label>
                <label className="flex flex-col gap-1">
                  <span className="text-[11px] text-zinc-400">Description</span>
                  <input
                    type="text"
                    value={selected.description}
                    onChange={(e) => updateSelected({ description: e.target.value })}
                    className="bg-[#1b1d22] border border-[#2d313c] rounded px-2.5 py-1 text-xs text-zinc-200"
                  />
                </label>
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-zinc-200">Component Properties</span>
                  <button
                    type="button"
                    onClick={() =>
                      updateSelected({
                        properties: [
                          ...selected.properties,
                          {
                            name: `prop${selected.properties.length + 1}`,
                            label: `Property ${selected.properties.length + 1}`,
                            type: 'number',
                            defaultValue: 0,
                          },
                        ],
                      })
                    }
                    className="text-xs text-cyan-400 hover:text-cyan-300 flex items-center gap-1"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Add Property
                  </button>
                </div>

                {selected.properties.map((prop, idx) => (
                  <div
                    key={idx}
                    className="p-2.5 rounded bg-[#1b1d22] border border-[#2a2d36] grid grid-cols-3 gap-2 items-center"
                  >
                    <input
                      type="text"
                      value={prop.name}
                      onChange={(e) => {
                        const next = [...selected.properties];
                        next[idx] = { ...prop, name: e.target.value, label: e.target.value };
                        updateSelected({ properties: next });
                      }}
                      className="bg-[#141518] border border-[#2d313c] rounded px-2 py-1 text-xs font-mono text-zinc-100"
                    />
                    <select
                      value={prop.type}
                      onChange={(e) => {
                        const t = e.target.value as UserPropertyDef['type'];
                        const next = [...selected.properties];
                        next[idx] = {
                          ...prop,
                          type: t,
                          defaultValue: t === 'number' ? 0 : t === 'boolean' ? false : '',
                        };
                        updateSelected({ properties: next });
                      }}
                      className="bg-[#141518] border border-[#2d313c] rounded px-2 py-1 text-xs text-zinc-200"
                    >
                      <option value="number">Number</option>
                      <option value="string">String</option>
                      <option value="boolean">Boolean</option>
                      <option value="color">Color</option>
                    </select>
                    <div className="flex items-center gap-1">
                      <input
                        type="text"
                        value={String(prop.defaultValue)}
                        onChange={(e) => {
                          const next = [...selected.properties];
                          const v = e.target.value;
                          next[idx] = {
                            ...prop,
                            defaultValue:
                              prop.type === 'number' ? Number(v) || 0 : prop.type === 'boolean' ? v === 'true' : v,
                          };
                          updateSelected({ properties: next });
                        }}
                        className="flex-1 min-w-0 bg-[#141518] border border-[#2d313c] rounded px-2 py-1 text-xs font-mono text-zinc-200"
                      />
                      <button
                        type="button"
                        onClick={() =>
                          updateSelected({
                            properties: selected.properties.filter((_, i) => i !== idx),
                          })
                        }
                        aria-label={`Remove property ${prop.name}`}
                        className="text-zinc-500 hover:text-rose-400 p-1"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="bg-[#111317] flex flex-col min-h-0">
              <div className="px-4 py-2 border-b border-[#242730] text-[11px] font-mono text-zinc-400">
                Compiled TypeScript · {selected.name}.ts
              </div>
              <pre className="flex-1 overflow-auto p-4 font-mono text-xs text-sky-200 leading-relaxed">
                {compileUserComponentToCode(selected, true)}
              </pre>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
