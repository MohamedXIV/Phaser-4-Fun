import React, { useEffect, useRef } from 'react';
import {
  FolderPlus,
  FolderMinus,
  Layers,
  Copy,
  Trash2,
  Crosshair,
  Maximize,
  CornerUpLeft,
} from 'lucide-react';
import type { SceneGameObject } from '../editor/types';

export interface ContextMenuState {
  x: number;
  y: number;
  targetId: string | null;
}

interface ContextMenuProps {
  menu: ContextMenuState | null;
  selectedIds: string[];
  targetObj: SceneGameObject | null;
  layers: SceneGameObject[];
  pivotEditing: boolean;
  onClose: () => void;
  onGroup: () => void;
  onUngroup: () => void;
  onCreateLayer: () => void;
  onMoveToLayer: (layerId: string | null) => void;
  onDuplicate: () => void;
  onDelete: () => void;
  onTogglePivotEdit: () => void;
  onFrameScene: () => void;
}

export const ContextMenu: React.FC<ContextMenuProps> = ({
  menu,
  selectedIds,
  targetObj,
  layers,
  pivotEditing,
  onClose,
  onGroup,
  onUngroup,
  onCreateLayer,
  onMoveToLayer,
  onDuplicate,
  onDelete,
  onTogglePivotEdit,
  onFrameScene,
}) => {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!menu) return;
    const onDown = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) onClose();
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('mousedown', onDown);
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('mousedown', onDown);
      window.removeEventListener('keydown', onKey);
    };
  }, [menu, onClose]);

  if (!menu) return null;

  const canUngroup = targetObj?.type === 'Container' || targetObj?.type === 'Layer';
  const hasSelection = selectedIds.length > 0;
  const clampedLeft = Math.min(menu.x, window.innerWidth - 230);
  const clampedTop = Math.min(menu.y, window.innerHeight - 310);

  return (
    <div
      ref={ref}
      role="menu"
      aria-label="Scene context menu"
      style={{ left: Math.max(8, clampedLeft), top: Math.max(8, clampedTop) }}
      className="fixed w-56 bg-[#1f2229] border border-[#353945] rounded-md shadow-2xl py-1 z-50 text-xs select-none"
    >
      <button
        type="button"
        role="menuitem"
        disabled={!hasSelection}
        onClick={() => { onGroup(); onClose(); }}
        className="w-full px-3 py-1.5 text-left text-zinc-200 hover:bg-sky-500/20 hover:text-white disabled:opacity-35 flex items-center justify-between gap-2"
      >
        <span className="flex items-center gap-2">
          <FolderPlus className="w-3.5 h-3.5 text-indigo-400" />
          Group in Container
        </span>
        <span className="text-[10px] font-mono text-zinc-500">Ctrl+G</span>
      </button>

      <button
        type="button"
        role="menuitem"
        disabled={!canUngroup}
        onClick={() => { onUngroup(); onClose(); }}
        className="w-full px-3 py-1.5 text-left text-zinc-200 hover:bg-sky-500/20 hover:text-white disabled:opacity-35 flex items-center justify-between gap-2"
      >
        <span className="flex items-center gap-2">
          <FolderMinus className="w-3.5 h-3.5 text-indigo-300" />
          Ungroup
        </span>
        <span className="text-[10px] font-mono text-zinc-500">Ctrl+⇧+G</span>
      </button>

      <button
        type="button"
        role="menuitem"
        onClick={() => { onCreateLayer(); onClose(); }}
        className="w-full px-3 py-1.5 text-left text-zinc-200 hover:bg-sky-500/20 hover:text-white flex items-center gap-2"
      >
        <Layers className="w-3.5 h-3.5 text-cyan-400" />
        {hasSelection ? 'Wrap in New Layer' : 'New Phaser 4 Layer'}
      </button>

      {hasSelection && layers.length > 0 && (
        <div className="my-1 border-t border-[#2d313c] pt-1">
          <div className="px-3 py-0.5 text-[10px] font-medium text-zinc-500">Move to Layer</div>
          {layers.map((layer) => (
            <button
              key={layer.id}
              type="button"
              role="menuitem"
              onClick={() => { onMoveToLayer(layer.id); onClose(); }}
              className="w-full px-3 py-1 text-left text-zinc-300 hover:bg-sky-500/20 hover:text-white flex items-center gap-2"
            >
              <Layers className="w-3 h-3 text-cyan-400/80" />
              <span className="truncate">{layer.label}</span>
            </button>
          ))}
          <button
            type="button"
            role="menuitem"
            onClick={() => { onMoveToLayer(null); onClose(); }}
            className="w-full px-3 py-1 text-left text-zinc-300 hover:bg-sky-500/20 hover:text-white flex items-center gap-2"
          >
            <CornerUpLeft className="w-3 h-3 text-zinc-400" />
            Move to Scene Root
          </button>
        </div>
      )}

      <div className="my-1 border-t border-[#2d313c]" />

      <button
        type="button"
        role="menuitem"
        onClick={() => { onTogglePivotEdit(); onClose(); }}
        className="w-full px-3 py-1.5 text-left text-zinc-200 hover:bg-amber-500/20 hover:text-amber-200 flex items-center justify-between gap-2"
      >
        <span className="flex items-center gap-2">
          <Crosshair className="w-3.5 h-3.5 text-amber-400" />
          {pivotEditing ? 'Exit Pivot Edit' : 'Move World Pivot'}
        </span>
        <span className="text-[10px] font-mono text-zinc-500">D</span>
      </button>

      <button
        type="button"
        role="menuitem"
        onClick={() => { onFrameScene(); onClose(); }}
        className="w-full px-3 py-1.5 text-left text-zinc-200 hover:bg-sky-500/20 hover:text-white flex items-center justify-between gap-2"
      >
        <span className="flex items-center gap-2">
          <Maximize className="w-3.5 h-3.5 text-zinc-400" />
          Frame Scene
        </span>
        <span className="text-[10px] font-mono text-zinc-500">F</span>
      </button>

      <div className="my-1 border-t border-[#2d313c]" />

      <button
        type="button"
        role="menuitem"
        disabled={!hasSelection}
        onClick={() => { onDuplicate(); onClose(); }}
        className="w-full px-3 py-1.5 text-left text-zinc-200 hover:bg-sky-500/20 hover:text-white disabled:opacity-35 flex items-center justify-between gap-2"
      >
        <span className="flex items-center gap-2">
          <Copy className="w-3.5 h-3.5 text-zinc-400" />
          Duplicate
        </span>
        <span className="text-[10px] font-mono text-zinc-500">Ctrl+D</span>
      </button>

      <button
        type="button"
        role="menuitem"
        disabled={!hasSelection}
        onClick={() => { onDelete(); onClose(); }}
        className="w-full px-3 py-1.5 text-left text-rose-300 hover:bg-rose-500/20 hover:text-rose-200 disabled:opacity-35 flex items-center justify-between gap-2"
      >
        <span className="flex items-center gap-2">
          <Trash2 className="w-3.5 h-3.5" />
          Delete
        </span>
        <span className="text-[10px] font-mono text-zinc-500">Del</span>
      </button>
    </div>
  );
};
