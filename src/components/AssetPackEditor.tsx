import React, { useRef, useState } from 'react';
import { Upload, Plus, Trash2, Code2, Image as ImageIcon, Type, Film } from 'lucide-react';
import { serializeAssetPackJSON } from '../editor/compiler';
import { genId } from '../editor/sceneOps';
import type { AssetPackDocument, AssetPackItem } from '../editor/types';

interface AssetPackEditorProps {
  assetPack: AssetPackDocument;
  onUpdateAssetPack: (next: AssetPackDocument) => void;
  onAddTextureToScene: (key: string, isSpritesheet: boolean) => void;
}

export const AssetPackEditor: React.FC<AssetPackEditorProps> = ({
  assetPack,
  onUpdateAssetPack,
  onAddTextureToScene,
}) => {
  const [selectedSectionId, setSelectedSectionId] = useState(assetPack.sections[0]?.id ?? '');
  const [showJson, setShowJson] = useState(false);
  const [newFontName, setNewFontName] = useState('');
  const [newSectionName, setNewSectionName] = useState('');
  const fileInputRef = useRef<HTMLInputElement>(null);

  const activeSection =
    assetPack.sections.find((s) => s.id === selectedSectionId) ?? assetPack.sections[0];

  const handleUploadImage = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !activeSection) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result !== 'string') return;
      const key = file.name.replace(/\.[^.]+$/, '').replace(/[^a-zA-Z0-9_-]/g, '_');
      const img = new Image();
      img.onload = () => {
        const newItem: AssetPackItem = {
          id: genId('asset'),
          key,
          type: 'image',
          url: reader.result as string,
          width: img.naturalWidth,
          height: img.naturalHeight,
        };
        onUpdateAssetPack({
          ...assetPack,
          sections: assetPack.sections.map((s) =>
            s.id === activeSection.id ? { ...s, files: [...s.files, newItem] } : s
          ),
        });
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleAddGoogleFont = (e: React.FormEvent) => {
    e.preventDefault();
    const family = newFontName.trim();
    if (!family || !activeSection) return;
    const newItem: AssetPackItem = {
      id: genId('font'),
      key: family,
      type: 'googleFont',
      fontFamily: family,
      url: `https://fonts.googleapis.com/css2?family=${encodeURIComponent(family)}:wght@400;700`,
    };
    onUpdateAssetPack({
      ...assetPack,
      sections: assetPack.sections.map((s) =>
        s.id === activeSection.id ? { ...s, files: [...s.files, newItem] } : s
      ),
    });
    setNewFontName('');
  };

  const handleAddSection = (e: React.FormEvent) => {
    e.preventDefault();
    const name = newSectionName.trim().replace(/[^a-zA-Z0-9_-]/g, '');
    if (!name) return;
    const id = genId('sec');
    onUpdateAssetPack({
      ...assetPack,
      sections: [...assetPack.sections, { id, name, files: [] }],
    });
    setSelectedSectionId(id);
    setNewSectionName('');
  };

  const handleDeleteAsset = (sectionId: string, itemId: string) => {
    onUpdateAssetPack({
      ...assetPack,
      sections: assetPack.sections.map((s) =>
        s.id === sectionId ? { ...s, files: s.files.filter((f) => f.id !== itemId) } : s
      ),
    });
  };

  return (
    <div className="flex-1 bg-[#141518] flex flex-col min-h-0">
      <div className="h-10 px-4 border-b border-[#262932] bg-[#1b1d22] flex items-center justify-between gap-4 shrink-0">
        <div className="flex items-center gap-2 text-xs">
          <ImageIcon className="w-4 h-4 text-emerald-400" />
          <span className="font-semibold text-zinc-100">Asset Pack Editor</span>
          <span className="text-zinc-500">·</span>
          <span className="font-mono text-zinc-400">{assetPack.path}</span>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="px-2.5 py-1 rounded text-xs font-medium bg-sky-600 hover:bg-sky-500 text-white flex items-center gap-1.5"
          >
            <Upload className="w-3.5 h-3.5" />
            Import Image
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept="image/png,image/jpeg,image/webp,image/svg+xml"
            onChange={handleUploadImage}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => setShowJson((v) => !v)}
            className={`px-2.5 py-1 rounded text-xs font-medium border flex items-center gap-1.5 ${
              showJson
                ? 'bg-[#2a2e38] border-sky-500/50 text-sky-200'
                : 'bg-[#22252d] border-[#323642] text-zinc-300 hover:text-white'
            }`}
          >
            <Code2 className="w-3.5 h-3.5" />
            {showJson ? 'Visual View' : 'pack.json'}
          </button>
        </div>
      </div>

      {showJson ? (
        <pre className="flex-1 overflow-auto p-4 font-mono text-xs text-emerald-200 bg-[#111317]">
          {serializeAssetPackJSON(assetPack)}
        </pre>
      ) : (
        <div className="flex-1 flex min-h-0">
          {/* Sections Sidebar */}
          <div className="w-56 border-r border-[#262932] bg-[#181a20] p-3 flex flex-col gap-3 shrink-0">
            <div className="text-xs font-semibold text-zinc-300">Pack Sections</div>
            <div className="space-y-1 flex-1 overflow-y-auto">
              {assetPack.sections.map((sec) => (
                <button
                  key={sec.id}
                  type="button"
                  onClick={() => setSelectedSectionId(sec.id)}
                  className={`w-full px-2.5 py-1.5 rounded text-left text-xs flex items-center justify-between ${
                    activeSection?.id === sec.id
                      ? 'bg-emerald-500/20 text-emerald-200'
                      : 'text-zinc-300 hover:bg-[#23262e]'
                  }`}
                >
                  <span className="font-mono">{sec.name}</span>
                  <span className="text-[11px] font-mono tabular-nums text-zinc-400">
                    {sec.files.length}
                  </span>
                </button>
              ))}
            </div>
            <form onSubmit={handleAddSection} className="flex gap-1">
              <input
                type="text"
                value={newSectionName}
                onChange={(e) => setNewSectionName(e.target.value)}
                placeholder="New section..."
                aria-label="New asset pack section name"
                className="flex-1 min-w-0 bg-[#111317] border border-[#2d313c] rounded px-2 py-1 text-xs text-zinc-200"
              />
              <button
                type="submit"
                aria-label="Add section"
                className="p-1.5 rounded bg-[#262a34] hover:bg-[#323746] text-zinc-200"
              >
                <Plus className="w-3.5 h-3.5" />
              </button>
            </form>
          </div>

          {/* Section Assets Grid */}
          <div className="flex-1 overflow-y-auto p-4 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-sm font-semibold text-zinc-100 font-mono">
                  Section: {activeSection?.name}
                </h2>
                <p className="text-xs text-zinc-400">
                  Loaded via <code className="text-sky-300">this.load.pack(&quot;{activeSection?.name}&quot;, &quot;assets/asset-pack.json&quot;)</code>
                </p>
              </div>
              <form onSubmit={handleAddGoogleFont} className="flex items-center gap-1.5">
                <input
                  type="text"
                  value={newFontName}
                  onChange={(e) => setNewFontName(e.target.value)}
                  placeholder="Add Google Font (e.g. Orbitron)"
                  aria-label="Google Font family name"
                  className="bg-[#1b1d22] border border-[#2d313c] rounded px-2.5 py-1 text-xs text-zinc-200 w-52"
                />
                <button
                  type="submit"
                  className="px-2.5 py-1 rounded text-xs font-medium bg-[#262a34] hover:bg-[#323746] text-zinc-200 border border-[#343946]"
                >
                  Add Font
                </button>
              </form>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3">
              {activeSection?.files.map((item) => (
                <div
                  key={item.id}
                  className="rounded-md bg-[#1b1d22] border border-[#2a2d36] p-3 flex flex-col gap-2"
                >
                  <div className="h-24 rounded bg-[#111317] border border-[#242730] flex items-center justify-center overflow-hidden p-2">
                    {item.type === 'googleFont' ? (
                      <div className="text-center">
                        <Type className="w-6 h-6 text-sky-400 mx-auto mb-1" />
                        <span className="text-sm font-semibold text-zinc-200">{item.fontFamily}</span>
                      </div>
                    ) : (
                      <img
                        src={item.url}
                        alt={item.key}
                        referrerPolicy="no-referrer"
                        className="max-w-full max-h-full object-contain"
                      />
                    )}
                  </div>
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="text-xs font-mono font-semibold text-zinc-100 truncate">
                        {item.key}
                      </div>
                      <div className="text-[11px] text-zinc-400 flex items-center gap-1.5">
                        {item.type === 'spritesheet' && <Film className="w-3 h-3 text-emerald-400" />}
                        <span>{item.type}</span>
                        {item.width && item.height && (
                          <>
                            <span>·</span>
                            <span className="font-mono tabular-nums">
                              {item.width}×{item.height}
                            </span>
                          </>
                        )}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleDeleteAsset(activeSection.id, item.id)}
                      aria-label={`Remove asset ${item.key}`}
                      className="text-zinc-500 hover:text-rose-400 p-1"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  {(item.type === 'image' || item.type === 'spritesheet') && (
                    <button
                      type="button"
                      onClick={() => onAddTextureToScene(item.key, item.type === 'spritesheet')}
                      className="mt-auto w-full py-1 rounded text-[11px] font-medium bg-[#252832] hover:bg-sky-600 text-zinc-200 hover:text-white transition-colors"
                    >
                      Add to Active Scene
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
