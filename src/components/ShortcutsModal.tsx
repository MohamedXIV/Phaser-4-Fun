import React, { useEffect } from 'react';
import { X, Keyboard } from 'lucide-react';

interface ShortcutsModalProps {
  open: boolean;
  onClose: () => void;
}

const GROUPS = [
  {
    title: 'Transform & Dynamic Pivot',
    items: [
      ['T', 'Select & Translate'],
      ['M', 'Rectangular Marquee Select (Shift=Add, Ctrl=Toggle, Alt=Contain)'],
      ['S', 'Scale around World Pivot (Hold Shift = Uniform)'],
      ['R', 'Rotate around World Pivot'],
      ['D / P', 'Toggle Blender/Maya Draggable Pivot Edit Mode'],
      ['O', 'Edit Local Origin'],
      ['H', 'Pan Camera (or Middle-Click Drag)'],
      ['F', 'Frame Selection or Fit Scene'],
    ],
  },
  {
    title: 'Hierarchy, Grouping & Layers',
    items: [
      ['Ctrl + G', 'Group Selected into Container (preserves world pose)'],
      ['Ctrl + Shift + G', 'Ungroup Selected Container / Layer'],
      ['Drag in Outline', 'Drop inside Container/Layer or reorder above/below'],
      ['Ctrl + D', 'Duplicate Selected Objects'],
      ['Del / Backspace', 'Delete Selection'],
      ['Ctrl + Z / Y', 'Undo / Redo'],
    ],
  },
  {
    title: 'Isometric 2.5D Studio',
    items: [
      ['B', 'Isometric Tile Brush'],
      ['E', 'Isometric Tile Eraser'],
      ['G', 'Isometric Flood Fill'],
      ['I', 'Isometric Tile Eyedropper'],
      ['[  /  ]', 'Step Z-Elevation Floor Down / Up'],
      ['WASD / Arrows', '8-Directional Movement in Isometric Playtest'],
    ],
  },
  {
    title: 'Dockable Workspace & Accessibility',
    items: [
      ['Drag Tab', 'Dock panel to Left, Right, Top, Bottom, or Split'],
      ['Pop-Out Icon', 'Detach panel into a movable Floating Window'],
      ['Right-Click', 'Context Menu on Canvas or Hierarchy Tree'],
      ['?', 'Toggle this Keyboard Shortcuts Cheat Sheet'],
      ['Esc', 'Cancel Pivot Edit / Clear Selection / Close Modal'],
    ],
  },
];

export const ShortcutsModal: React.FC<ShortcutsModalProps> = ({ open, onClose }) => {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="shortcuts-modal-title"
      className="fixed inset-0 bg-black/65 flex items-center justify-center z-50 p-4"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-2xl bg-[#1b1d22] border border-[#323642] rounded-lg shadow-2xl overflow-hidden">
        <div className="h-11 px-4 border-b border-[#2a2d36] bg-[#1f2229] flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Keyboard className="w-4 h-4 text-sky-400" />
            <h2 id="shortcuts-modal-title" className="text-sm font-semibold text-zinc-100">
              Phaser 4.2 Editor — Keyboard Shortcuts
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close shortcuts dialog"
            className="p-1 text-zinc-400 hover:text-white rounded hover:bg-[#2a2e38]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 grid grid-cols-1 md:grid-cols-2 gap-4 max-h-[75vh] overflow-y-auto">
          {GROUPS.map((group) => (
            <div key={group.title} className="bg-[#141518] border border-[#262932] rounded p-3 space-y-2">
              <h3 className="text-xs font-semibold text-sky-300">{group.title}</h3>
              <div className="space-y-1.5">
                {group.items.map(([key, desc]) => (
                  <div key={key} className="flex items-start justify-between gap-3 text-xs">
                    <kbd className="px-1.5 py-0.5 rounded bg-[#23262e] border border-[#323642] text-[10px] font-mono text-zinc-100 whitespace-nowrap shrink-0">
                      {key}
                    </kbd>
                    <span className="text-zinc-400 text-right leading-snug">{desc}</span>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
