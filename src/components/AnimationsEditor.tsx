import React, { useEffect, useRef, useState } from 'react';
import { Film, Play, Pause, Plus, Trash2, Code2 } from 'lucide-react';
import { buildAssetLookup } from '../editor/canvasRenderer';
import { serializeAnimationsJSON } from '../editor/compiler';
import { genId } from '../editor/sceneOps';
import type { AssetPackDocument, SpriteAnimation } from '../editor/types';

interface AnimationsEditorProps {
  assetPack: AssetPackDocument;
  animations: SpriteAnimation[];
  onUpdateAnimations: (next: SpriteAnimation[]) => void;
}

export const AnimationsEditor: React.FC<AnimationsEditorProps> = ({
  assetPack,
  animations,
  onUpdateAnimations,
}) => {
  const [selectedId, setSelectedId] = useState(animations[0]?.id ?? '');
  const [playing, setPlaying] = useState(true);
  const [showJson, setShowJson] = useState(false);
  const [frameIdx, setFrameIdx] = useState(0);
  const previewCanvasRef = useRef<HTMLCanvasElement>(null);

  const selectedAnim = animations.find((a) => a.id === selectedId) ?? animations[0];
  const spritesheets = assetPack.sections.flatMap((s) =>
    s.files.filter((f) => f.type === 'spritesheet')
  );

  // Playback timer
  useEffect(() => {
    if (!selectedAnim || !playing || selectedAnim.frames.length === 0) return;
    const ms = Math.max(40, Math.round(1000 / Math.max(1, selectedAnim.frameRate)));
    const id = window.setInterval(() => {
      setFrameIdx((prev) => (prev + 1) % selectedAnim.frames.length);
    }, ms);
    return () => window.clearInterval(id);
  }, [selectedAnim, playing]);

  // Draw current frame
  useEffect(() => {
    const canvas = previewCanvasRef.current;
    if (!canvas || !selectedAnim) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const lookup = buildAssetLookup(assetPack);
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    // Checkerboard background
    const sq = 16;
    for (let x = 0; x < canvas.width; x += sq) {
      for (let y = 0; y < canvas.height; y += sq) {
        ctx.fillStyle = ((x / sq + y / sq) % 2 === 0) ? '#181a20' : '#1f222a';
        ctx.fillRect(x, y, sq, sq);
      }
    }

    const frameRef = selectedAnim.frames[frameIdx % Math.max(1, selectedAnim.frames.length)];
    if (!frameRef) return;
    const asset = lookup.byKey.get(frameRef.key);
    const img = lookup.images.get(frameRef.key);
    if (img && img.complete && img.naturalWidth > 0 && asset?.frameWidth && asset?.frameHeight) {
      const cols = Math.max(1, Math.floor(img.naturalWidth / asset.frameWidth));
      const sx = (frameRef.frame % cols) * asset.frameWidth;
      const sy = Math.floor(frameRef.frame / cols) * asset.frameHeight;
      const scale = Math.min((canvas.width * 0.65) / asset.frameWidth, (canvas.height * 0.65) / asset.frameHeight);
      const dw = asset.frameWidth * scale;
      const dh = asset.frameHeight * scale;
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(
        img,
        sx,
        sy,
        asset.frameWidth,
        asset.frameHeight,
        (canvas.width - dw) / 2,
        (canvas.height - dh) / 2,
        dw,
        dh
      );
    }
  }, [assetPack, selectedAnim, frameIdx]);

  const updateSelected = (patch: Partial<SpriteAnimation>) => {
    if (!selectedAnim) return;
    onUpdateAnimations(animations.map((a) => (a.id === selectedAnim.id ? { ...a, ...patch } : a)));
  };

  const handleCreateAnim = () => {
    const sheet = spritesheets[0];
    const count = sheet?.frameCount ?? 2;
    const next: SpriteAnimation = {
      id: genId('anim'),
      key: `anim_${animations.length + 1}`,
      frameRate: 8,
      repeat: -1,
      yoyo: false,
      hideOnComplete: false,
      frames: Array.from({ length: count }, (_, i) => ({
        key: sheet?.key ?? 'hero_sheet',
        frame: i,
      })),
    };
    onUpdateAnimations([...animations, next]);
    setSelectedId(next.id);
    setFrameIdx(0);
  };

  return (
    <div className="flex-1 bg-[#141518] flex flex-col min-h-0">
      <div className="h-10 px-4 border-b border-[#262932] bg-[#1b1d22] flex items-center justify-between shrink-0">
        <div className="flex items-center gap-2 text-xs">
          <Film className="w-4 h-4 text-violet-400" />
          <span className="font-semibold text-zinc-100">Animations Editor</span>
          <span className="text-zinc-500">·</span>
          <span className="font-mono text-zinc-400">assets/animations.json</span>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleCreateAnim}
            className="px-2.5 py-1 rounded text-xs font-medium bg-violet-600 hover:bg-violet-500 text-white flex items-center gap-1"
          >
            <Plus className="w-3.5 h-3.5" />
            New Animation
          </button>
          <button
            type="button"
            onClick={() => setShowJson((v) => !v)}
            className="px-2.5 py-1 rounded text-xs font-medium bg-[#22252d] border border-[#323642] text-zinc-300 hover:text-white flex items-center gap-1.5"
          >
            <Code2 className="w-3.5 h-3.5" />
            {showJson ? 'Visual Editor' : 'animations.json'}
          </button>
        </div>
      </div>

      {showJson ? (
        <pre className="flex-1 overflow-auto p-4 font-mono text-xs text-violet-200 bg-[#111317]">
          {serializeAnimationsJSON(animations)}
        </pre>
      ) : (
        <div className="flex-1 flex min-h-0">
          {/* Animation List */}
          <div className="w-56 border-r border-[#262932] bg-[#181a20] p-2 space-y-1 overflow-y-auto shrink-0">
            {animations.map((anim) => (
              <div
                key={anim.id}
                className={`flex items-center justify-between px-2.5 py-1.5 rounded text-xs ${
                  selectedAnim?.id === anim.id
                    ? 'bg-violet-500/20 text-violet-200'
                    : 'text-zinc-300 hover:bg-[#23262e]'
                }`}
              >
                <button
                  type="button"
                  onClick={() => { setSelectedId(anim.id); setFrameIdx(0); }}
                  className="flex-1 text-left font-mono truncate"
                >
                  {anim.key}
                </button>
                <button
                  type="button"
                  onClick={() => onUpdateAnimations(animations.filter((a) => a.id !== anim.id))}
                  aria-label={`Delete animation ${anim.key}`}
                  className="text-zinc-500 hover:text-rose-400 p-0.5"
                >
                  <Trash2 className="w-3 h-3" />
                </button>
              </div>
            ))}
          </div>

          {/* Preview & Timeline Controls */}
          {selectedAnim && (
            <div className="flex-1 p-5 overflow-y-auto flex flex-col gap-5">
              <div className="flex flex-wrap items-start gap-6">
                <div className="flex flex-col items-center gap-2">
                  <canvas
                    ref={previewCanvasRef}
                    width={220}
                    height={220}
                    className="rounded border border-[#2d313c]"
                  />
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setPlaying((p) => !p)}
                      className="px-3 py-1 rounded text-xs font-medium bg-[#252832] hover:bg-[#313644] text-zinc-100 flex items-center gap-1.5"
                    >
                      {playing ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                      {playing ? 'Pause' : 'Play'}
                    </button>
                    <span className="text-xs font-mono tabular-nums text-zinc-400">
                      Frame {(frameIdx % Math.max(1, selectedAnim.frames.length)) + 1} / {selectedAnim.frames.length}
                    </span>
                  </div>
                </div>

                <div className="flex-1 min-w-[260px] max-w-md space-y-3 bg-[#1b1d22] border border-[#2a2d36] rounded-md p-4">
                  <label className="flex flex-col gap-1">
                    <span className="text-[11px] text-zinc-400">Animation Key</span>
                    <input
                      type="text"
                      value={selectedAnim.key}
                      onChange={(e) => updateSelected({ key: e.target.value })}
                      className="bg-[#141518] border border-[#2d313c] rounded px-2 py-1 text-xs font-mono text-zinc-100"
                    />
                  </label>
                  <div className="grid grid-cols-2 gap-3">
                    <label className="flex flex-col gap-1">
                      <span className="text-[11px] text-zinc-400">Frame Rate (FPS)</span>
                      <input
                        type="number"
                        min={1}
                        max={60}
                        value={selectedAnim.frameRate}
                        onChange={(e) => updateSelected({ frameRate: Math.max(1, Number(e.target.value) || 1) })}
                        className="bg-[#141518] border border-[#2d313c] rounded px-2 py-1 text-xs font-mono tabular-nums text-zinc-100"
                      />
                    </label>
                    <label className="flex flex-col gap-1">
                      <span className="text-[11px] text-zinc-400">Repeat (-1 = Loop)</span>
                      <input
                        type="number"
                        min={-1}
                        value={selectedAnim.repeat}
                        onChange={(e) => updateSelected({ repeat: Number(e.target.value) })}
                        className="bg-[#141518] border border-[#2d313c] rounded px-2 py-1 text-xs font-mono tabular-nums text-zinc-100"
                      />
                    </label>
                  </div>
                  <div className="flex items-center gap-4 pt-1">
                    <label className="flex items-center gap-1.5 text-xs text-zinc-200">
                      <input
                        type="checkbox"
                        checked={selectedAnim.yoyo}
                        onChange={(e) => updateSelected({ yoyo: e.target.checked })}
                        className="accent-violet-500"
                      />
                      Yoyo
                    </label>
                    <label className="flex items-center gap-1.5 text-xs text-zinc-200">
                      <input
                        type="checkbox"
                        checked={selectedAnim.hideOnComplete}
                        onChange={(e) => updateSelected({ hideOnComplete: e.target.checked })}
                        className="accent-violet-500"
                      />
                      Hide On Complete
                    </label>
                  </div>
                </div>
              </div>

              {/* Frame Strip */}
              <div className="space-y-2">
                <div className="text-xs font-semibold text-zinc-300">Frames Sequence</div>
                <div className="flex flex-wrap gap-2">
                  {selectedAnim.frames.map((fr, idx) => (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => { setPlaying(false); setFrameIdx(idx); }}
                      className={`px-3 py-2 rounded border text-xs font-mono ${
                        idx === frameIdx % Math.max(1, selectedAnim.frames.length)
                          ? 'bg-violet-500/20 border-violet-400 text-violet-200'
                          : 'bg-[#1b1d22] border-[#2a2d36] text-zinc-300 hover:border-zinc-500'
                      }`}
                    >
                      {fr.key} #{fr.frame}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
