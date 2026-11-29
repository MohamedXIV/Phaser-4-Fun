import React, { useState } from 'react';
import { Copy, Check, Download, FileCode2 } from 'lucide-react';
import { compileSceneToCode } from '../editor/compiler';
import { serializePhaserSceneJSON } from '../editor/sceneOps';
import { serializeTiledIsoJSON } from '../editor/isometric';
import type { SceneDocument, WorkspaceProject } from '../editor/types';

interface CodeViewerProps {
  project: WorkspaceProject;
  scene: SceneDocument;
}

export const CodeViewer: React.FC<CodeViewerProps> = ({ project, scene }) => {
  const isIso = scene.settings.projection === 'isometric';
  const [mode, setMode] = useState<'ts' | 'js' | 'scene' | 'tmj'>(
    scene.settings.compilerOutputLanguage === 'JavaScript' ? 'js' : 'ts'
  );
  const [copied, setCopied] = useState(false);

  const effectiveMode = mode === 'tmj' && !isIso ? 'ts' : mode;
  const source =
    effectiveMode === 'tmj'
      ? serializeTiledIsoJSON(scene)
      : effectiveMode === 'scene'
        ? serializePhaserSceneJSON(scene)
        : compileSceneToCode(scene, project, effectiveMode === 'js' ? 'JavaScript' : 'TypeScript');

  const ext = effectiveMode === 'scene' ? 'scene' : effectiveMode;
  const filename = `${scene.name}.${ext}`;

  const handleCopy = () => {
    navigator.clipboard?.writeText(source).catch(() => {});
    setCopied(true);
    setTimeout(() => setCopied(false), 1600);
  };

  const handleDownload = () => {
    const blob = new Blob([source], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  };

  const lines = source.split('\n');
  const modes: { k: 'ts' | 'js' | 'scene' | 'tmj'; label: string }[] = [
    { k: 'ts', label: 'TypeScript' },
    { k: 'js', label: 'JavaScript' },
    { k: 'scene', label: '.scene JSON' },
    ...(isIso ? [{ k: 'tmj' as const, label: 'Tiled (.tmj)' }] : []),
  ];

  return (
    <div className="flex-1 bg-[#111317] flex flex-col min-h-0">
      <div className="h-10 px-4 border-b border-[#262932] bg-[#1b1d22] flex items-center justify-between shrink-0 gap-2">
        <div className="flex items-center gap-2 text-xs min-w-0">
          <FileCode2 className="w-4 h-4 text-sky-400 shrink-0" />
          <span className="font-mono font-semibold text-zinc-100 truncate">{filename}</span>
          <span className="text-zinc-500">·</span>
          <span className="font-mono tabular-nums text-zinc-400 whitespace-nowrap">{lines.length} lines</span>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <div className="flex items-center bg-[#141518] border border-[#2a2d36] rounded p-0.5 text-xs">
            {modes.map(({ k, label }) => (
              <button
                key={k}
                type="button"
                onClick={() => setMode(k)}
                className={`px-2.5 py-0.5 rounded font-medium transition-colors whitespace-nowrap ${
                  effectiveMode === k ? 'bg-sky-500/20 text-sky-200' : 'text-zinc-400 hover:text-zinc-200'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={handleCopy}
            className="px-2.5 py-1 rounded text-xs font-medium bg-[#252830] hover:bg-[#313542] text-zinc-200 flex items-center gap-1.5 whitespace-nowrap"
          >
            {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
            {copied ? 'Copied' : 'Copy'}
          </button>

          <button
            type="button"
            onClick={handleDownload}
            className="px-2.5 py-1 rounded text-xs font-medium bg-sky-600 hover:bg-sky-500 text-white flex items-center gap-1.5 whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" />
            Download
          </button>
        </div>
      </div>

      <div className="flex-1 overflow-auto p-4 font-mono text-xs leading-relaxed">
        <table className="w-full border-collapse">
          <tbody>
            {lines.map((line, i) => (
              <tr key={i} className="hover:bg-[#1a1d24]">
                <td className="select-none pr-4 text-right text-zinc-600 tabular-nums w-10 align-top">
                  {i + 1}
                </td>
                <td className="text-zinc-200 whitespace-pre">{line || ' '}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};
