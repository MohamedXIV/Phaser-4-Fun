import React, { useEffect, useRef, useState, useCallback } from 'react';
import {
  Brush,
  Eraser,
  PaintBucket,
  Pipette,
  MousePointer2,
  ChevronUp,
  ChevronDown,
  Eye,
  EyeOff,
  Layers,
  Crosshair,
  Download,
} from 'lucide-react';
import { buildAssetLookup, drawIsometricScene, drawSceneGameObject } from '../editor/canvasRenderer';
import {
  computeIsoDepth,
  getIsoMetrics,
  isoToScreen,
  screenToIso,
} from '../editor/isometric';
import {
  findObjectById,
  flattenObjects,
  snapCoordinate,
} from '../editor/sceneOps';
import {
  applyMatToPoint,
  captureTransformSnapshots,
  computeRotatedLocalTransforms,
  computeScaledLocalTransforms,
  getObjectWorldPose,
  invertMat,
  mergeMarqueeSelection,
  selectObjectsInMarquee,
  type InitialTransformSnapshot,
  type MarqueeMatchMode,
  type MarqueeMergeMode,
  type MarqueeRect,
} from '../editor/transformMath';
import type {
  CanvasTool,
  IsoTileTypeId,
  IsoTool,
  PhaserObjectType,
  PivotPreset,
  PivotState,
  SceneDocument,
  SceneGameObject,
  WorkspaceProject,
} from '../editor/types';

interface SceneCanvasProps {
  project: WorkspaceProject;
  scene: SceneDocument;
  selectedIds: string[];
  activeTool: CanvasTool;
  zoom: number;
  showGrid: boolean;
  showPhysics: boolean;
  animateSprites: boolean;
  frameRequestCounter: number;
  pivotState: PivotState;
  onSetPivotPreset: (preset: PivotPreset) => void;
  onSetPivotPosition: (x: number, y: number) => void;
  onTogglePivotEditing: () => void;
  isoTool: IsoTool;
  isoBrushTile: IsoTileTypeId;
  isoOnionSkin: boolean;
  onSetIsoTool: (tool: IsoTool) => void;
  onSetActiveElevation: (z: number) => void;
  onToggleHiddenElevation: (z: number) => void;
  onSetIsoOnionSkin: (val: boolean) => void;
  onPaintIsoCell: (ix: number, iy: number, iz: number, mode: 'brush' | 'eraser' | 'fill' | 'eyedropper') => void;
  onExportTiledJSON: () => void;
  onZoomChange: (zoom: number) => void;
  onSelectIds: (ids: string[]) => void;
  onUpdateObject: (id: string, patch: Partial<SceneGameObject>, recordHistory?: boolean) => void;
  onBatchUpdateObjects: (patches: Map<string, Partial<SceneGameObject>>, recordHistory?: boolean) => void;
  onDropBlock: (payload: { kind: string; value: string }, worldX: number, worldY: number) => void;
  onOpenContextMenu: (e: React.MouseEvent, targetId: string | null) => void;
}

interface DragState {
  mode: 'move' | 'scale' | 'rotate' | 'origin' | 'pivot' | 'pan' | 'marquee' | 'iso-paint';
  startClientX: number;
  startClientY: number;
  startWorldX: number;
  startWorldY: number;
  startPanX: number;
  startPanY: number;
  pivotX: number;
  pivotY: number;
  startAngleFromPivot: number;
  startDistFromPivot: number;
  targetId?: string;
  snapshots: InitialTransformSnapshot[];
  originInitial?: { originX: number; originY: number };
  lastPaintedCellKey?: string;
  marqueeMergeMode?: MarqueeMergeMode;
  marqueeMatchMode?: MarqueeMatchMode;
  initialSelectedIds?: string[];
}

const PIVOT_PRESETS: { value: PivotPreset; label: string }[] = [
  { value: 'center', label: 'Center' },
  { value: 'active', label: 'Active Obj' },
  { value: 'topLeft', label: 'Top-Left' },
  { value: 'topRight', label: 'Top-Right' },
  { value: 'bottomLeft', label: 'Bottom-Left' },
  { value: 'bottomRight', label: 'Bottom-Right' },
  { value: 'origin', label: 'World (0,0)' },
  { value: 'custom', label: 'Custom' },
];

export const SceneCanvas: React.FC<SceneCanvasProps> = ({
  project,
  scene,
  selectedIds,
  activeTool,
  zoom,
  showGrid,
  showPhysics,
  animateSprites,
  frameRequestCounter,
  pivotState,
  onSetPivotPreset,
  onSetPivotPosition,
  onTogglePivotEditing,
  isoTool,
  isoBrushTile,
  isoOnionSkin,
  onSetIsoTool,
  onSetActiveElevation,
  onToggleHiddenElevation,
  onSetIsoOnionSkin,
  onPaintIsoCell,
  onExportTiledJSON,
  onZoomChange,
  onSelectIds,
  onUpdateObject,
  onBatchUpdateObjects,
  onDropBlock,
  onOpenContextMenu,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [pan, setPan] = useState({ x: 44, y: 28 });
  const [cursorWorld, setCursorWorld] = useState({ x: 0, y: 0 });
  const [hoverIsoCell, setHoverIsoCell] = useState<{ ix: number; iy: number; iz: number } | null>(null);
  const [renderTick, setRenderTick] = useState(0);
  const dragRef = useRef<DragState | null>(null);
  const marqueeRectRef = useRef<MarqueeRect | null>(null);
  const marqueePreviewIdsRef = useRef<string[]>([]);
  const marqueeMatchModeRef = useRef<MarqueeMatchMode>('intersect');
  const marqueeMergeModeRef = useRef<MarqueeMergeMode>('replace');

  const isIso = scene.settings.projection === 'isometric';
  const activeElevation = scene.activeElevation ?? 0;
  const hiddenElevations = scene.hiddenElevations ?? [];
  const isCurrentElevationHidden = hiddenElevations.includes(activeElevation);

  // Fit & center scene cleanly when scene changes or user presses Frame (F)
  const fitSceneToViewport = useCallback(() => {
    const el = containerRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    if (rect.width < 100 || rect.height < 100) return;
    const bw = scene.settings.borderWidth;
    const bh = scene.settings.borderHeight;
    const fitZoom = Math.min(1, Math.max(0.45, Math.min((rect.width - 40) / bw, (rect.height - 48) / bh)));
    const roundedZoom = Math.round(fitZoom * 100) / 100;
    onZoomChange(roundedZoom);
    setPan({
      x: Math.round((rect.width - bw * roundedZoom) / 2),
      y: Math.round((rect.height - bh * roundedZoom) / 2),
    });
  }, [scene.settings.borderWidth, scene.settings.borderHeight, onZoomChange]);

  useEffect(() => {
    const raf = requestAnimationFrame(fitSceneToViewport);
    return () => cancelAnimationFrame(raf);
  }, [scene.id, scene.settings.borderWidth, scene.settings.borderHeight, frameRequestCounter, fitSceneToViewport]);

  const clientToWorld = useCallback(
    (clientX: number, clientY: number) => {
      const canvas = canvasRef.current;
      if (!canvas) return { x: 0, y: 0 };
      const rect = canvas.getBoundingClientRect();
      return {
        x: (clientX - rect.left - pan.x) / zoom,
        y: (clientY - rect.top - pan.y) / zoom,
      };
    },
    [pan, zoom]
  );

  // Hit-test topmost object using full recursive 2D affine world matrices
  const hitTest = useCallback(
    (wx: number, wy: number): SceneGameObject | null => {
      const flat = flattenObjects(scene.objects).filter(
        (o) => o.editorVisible !== false && o.visible && !o.locked && o.type !== 'Layer'
      );
      for (let i = flat.length - 1; i >= 0; i -= 1) {
        const obj = flat[i];
        if (obj.type === 'Container') continue;
        const pose = getObjectWorldPose(scene.objects, obj.id);
        if (!pose) continue;
        const inv = invertMat(pose.worldMatrix);
        const local = applyMatToPoint(inv, wx, wy);
        const minX = -obj.width * obj.originX;
        const maxX = minX + obj.width;
        const minY = -obj.height * obj.originY;
        const maxY = minY + obj.height;
        if (local.x >= minX && local.x <= maxX && local.y >= minY && local.y <= maxY) {
          return obj;
        }
      }
      return null;
    },
    [scene.objects]
  );

  // Render canvas loop (on-demand unless animateSprites is active)
  useEffect(() => {
    const canvas = canvasRef.current;
    const container = containerRef.current;
    if (!canvas || !container) return;

    const lookup = buildAssetLookup(project.assetPack, () => setRenderTick((t) => t + 1));
    let rafId = 0;
    const startTime = performance.now();

    const drawFrame = () => {
      const dpr = window.devicePixelRatio || 1;
      const rect = container.getBoundingClientRect();
      const targetW = Math.max(1, Math.floor(rect.width * dpr));
      const targetH = Math.max(1, Math.floor(rect.height * dpr));
      if (canvas.width !== targetW || canvas.height !== targetH) {
        canvas.width = targetW;
        canvas.height = targetH;
      }

      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      const elapsedSec = Math.max(0, (performance.now() - startTime) / 1000);

      ctx.save();
      ctx.scale(dpr, dpr);

      // Workbench Backdrop
      ctx.fillStyle = '#111317';
      ctx.fillRect(0, 0, rect.width, rect.height);

      // Subtle workbench dot matrix outside scene
      ctx.fillStyle = '#20242d';
      const step = 24;
      for (let gx = ((pan.x % step) + step) % step; gx < rect.width; gx += step) {
        for (let gy = ((pan.y % step) + step) % step; gy < rect.height; gy += step) {
          ctx.fillRect(gx, gy, 1, 1);
        }
      }

      ctx.translate(pan.x, pan.y);
      ctx.scale(zoom, zoom);

      const bw = scene.settings.borderWidth;
      const bh = scene.settings.borderHeight;

      // Scene Background
      ctx.fillStyle = scene.settings.backgroundColor || '#0e1726';
      ctx.fillRect(0, 0, bw, bh);

      if (isIso) {
        drawIsometricScene(
          ctx,
          scene,
          lookup,
          project.animations,
          elapsedSec,
          animateSprites,
          showPhysics,
          activeElevation,
          isoOnionSkin,
          isoTool !== 'none' ? hoverIsoCell : null
        );
      } else {
        // Orthographic 2D Scene Objects sorted by depth
        const sorted = [...scene.objects].sort((a, b) => a.depth - b.depth);
        for (const obj of sorted) {
          drawSceneGameObject(
            ctx,
            obj,
            lookup,
            project.animations,
            elapsedSec,
            animateSprites,
            showPhysics
          );
        }

        // Orthographic Snap Grid Overlay
        if (showGrid) {
          const sw = Math.max(8, scene.settings.snapWidth);
          const sh = Math.max(8, scene.settings.snapHeight);
          ctx.strokeStyle = 'rgba(148, 163, 184, 0.12)';
          ctx.lineWidth = 1 / zoom;
          ctx.beginPath();
          for (let x = 0; x <= bw; x += sw) {
            ctx.moveTo(x, 0);
            ctx.lineTo(x, bh);
          }
          for (let y = 0; y <= bh; y += sh) {
            ctx.moveTo(0, y);
            ctx.lineTo(bw, y);
          }
          ctx.stroke();
        }
      }

      // Camera Border Frame
      ctx.strokeStyle = isIso ? '#22d3ee' : '#38bdf8';
      ctx.lineWidth = 1.5 / zoom;
      ctx.setLineDash([6 / zoom, 4 / zoom]);
      ctx.strokeRect(0, 0, bw, bh);
      ctx.setLineDash([]);

      // Selection Bounding Boxes (world-matrix accurate for nested Containers)
      for (const id of selectedIds) {
        const obj = findObjectById(scene.objects, id);
        if (!obj || obj.type === 'Layer') continue;
        const pose = getObjectWorldPose(scene.objects, id);
        if (!pose) continue;

        ctx.save();
        const m = pose.worldMatrix;
        ctx.transform(m.a, m.b, m.c, m.d, m.tx, m.ty);

        const ox = -obj.width * obj.originX;
        const oy = -obj.height * obj.originY;
        const avgScale = Math.max(0.25, (Math.abs(pose.scaleX) + Math.abs(pose.scaleY)) / 2);

        ctx.strokeStyle =
          obj.type === 'PrefabInstance'
            ? '#f59e0b'
            : obj.type === 'Container'
              ? '#818cf8'
              : '#38bdf8';
        ctx.lineWidth = 1.75 / (zoom * avgScale);
        ctx.strokeRect(ox, oy, obj.width, obj.height);

        // Corner Handles
        const hs = 6 / (zoom * avgScale);
        ctx.fillStyle = '#0f172a';
        const corners = [
          [ox, oy],
          [ox + obj.width, oy],
          [ox + obj.width, oy + obj.height],
          [ox, oy + obj.height],
        ];
        for (const [cx, cy] of corners) {
          ctx.fillRect(cx - hs / 2, cy - hs / 2, hs, hs);
          ctx.strokeRect(cx - hs / 2, cy - hs / 2, hs, hs);
        }

        // Local Origin Crosshair
        ctx.strokeStyle = 'rgba(251, 191, 36, 0.7)';
        ctx.lineWidth = 1.25 / (zoom * avgScale);
        const cs = 5 / (zoom * avgScale);
        ctx.beginPath();
        ctx.moveTo(-cs, 0);
        ctx.lineTo(cs, 0);
        ctx.moveTo(0, -cs);
        ctx.lineTo(0, cs);
        ctx.stroke();

        ctx.restore();
      }

      // Blender / Maya Dynamic World Pivot Crosshair-Ring Gizmo
      if (selectedIds.length > 0 || pivotState.editing) {
        const px = pivotState.x;
        const py = pivotState.y;
        const rOuter = (pivotState.editing ? 13 : 10) / zoom;
        const rInner = 3 / zoom;
        const arm = (pivotState.editing ? 20 : 15) / zoom;

        ctx.save();
        // Guide lines from pivot to selected centers when rotating/scaling or multi-selecting
        if (selectedIds.length > 1 || activeTool === 'rotate' || activeTool === 'scale') {
          ctx.strokeStyle = 'rgba(245, 158, 11, 0.32)';
          ctx.lineWidth = 1 / zoom;
          ctx.setLineDash([4 / zoom, 3 / zoom]);
          for (const id of selectedIds) {
            const pose = getObjectWorldPose(scene.objects, id);
            if (!pose) continue;
            ctx.beginPath();
            ctx.moveTo(px, py);
            ctx.lineTo(pose.x, pose.y);
            ctx.stroke();
          }
          ctx.setLineDash([]);
        }

        // Outer halo when editing pivot
        if (pivotState.editing) {
          ctx.fillStyle = 'rgba(245, 158, 11, 0.16)';
          ctx.beginPath();
          ctx.arc(px, py, rOuter + 6 / zoom, 0, Math.PI * 2);
          ctx.fill();
        }

        ctx.strokeStyle = '#f59e0b';
        ctx.lineWidth = (pivotState.editing ? 2.2 : 1.75) / zoom;
        ctx.beginPath();
        ctx.arc(px, py, rOuter, 0, Math.PI * 2);
        ctx.stroke();

        // Crosshair arms
        ctx.beginPath();
        ctx.moveTo(px - arm, py);
        ctx.lineTo(px + arm, py);
        ctx.moveTo(px, py - arm);
        ctx.lineTo(px, py + arm);
        ctx.stroke();

        // Center dot
        ctx.fillStyle = '#fef3c7';
        ctx.beginPath();
        ctx.arc(px, py, rInner, 0, Math.PI * 2);
        ctx.fill();

        if (pivotState.editing || selectedIds.length > 1) {
          ctx.font = `600 ${Math.round(10 / zoom)}px ui-monospace, monospace`;
          ctx.fillStyle = '#fbbf24';
          ctx.fillText(
            pivotState.editing ? `MOVE PIVOT (${Math.round(px)}, ${Math.round(py)})` : `PIVOT`,
            px + rOuter + 6 / zoom,
            py - 4 / zoom
          );
        }
        ctx.restore();
      }

      // Marquee Selection Live Preview Highlights & Rectangular Marquee Box
      if (marqueeRectRef.current) {
        const m = marqueeRectRef.current;
        const mx = Math.min(m.x1, m.x2);
        const my = Math.min(m.y1, m.y2);
        const mw = Math.abs(m.x2 - m.x1);
        const mh = Math.abs(m.y2 - m.y1);
        const isContain = marqueeMatchModeRef.current === 'contain';
        const strokeColor = isContain ? '#10b981' : '#38bdf8';
        const fillColor = isContain ? 'rgba(16, 185, 129, 0.14)' : 'rgba(56, 189, 248, 0.14)';
        const previewIds = marqueePreviewIdsRef.current;

        // Highlight every object that will be selected on release
        for (const id of previewIds) {
          const obj = findObjectById(scene.objects, id);
          if (!obj || obj.type === 'Layer') continue;
          const pose = getObjectWorldPose(scene.objects, id);
          if (!pose) continue;
          ctx.save();
          const wm = pose.worldMatrix;
          ctx.transform(wm.a, wm.b, wm.c, wm.d, wm.tx, wm.ty);
          const ox = -obj.width * obj.originX;
          const oy = -obj.height * obj.originY;
          const avgScale = Math.max(0.25, (Math.abs(pose.scaleX) + Math.abs(pose.scaleY)) / 2);
          ctx.fillStyle = isContain ? 'rgba(16, 185, 129, 0.12)' : 'rgba(56, 189, 248, 0.12)';
          ctx.fillRect(ox, oy, obj.width, obj.height);
          ctx.strokeStyle = strokeColor;
          ctx.lineWidth = 1.75 / (zoom * avgScale);
          ctx.setLineDash([4 / (zoom * avgScale), 2.5 / (zoom * avgScale)]);
          ctx.strokeRect(ox, oy, obj.width, obj.height);
          ctx.setLineDash([]);
          ctx.restore();
        }

        // Marquee rectangle fill + dashed outline + corner markers
        ctx.save();
        ctx.fillStyle = fillColor;
        ctx.fillRect(mx, my, mw, mh);

        ctx.strokeStyle = strokeColor;
        ctx.lineWidth = 1.5 / zoom;
        ctx.setLineDash([5 / zoom, 3 / zoom]);
        ctx.strokeRect(mx, my, mw, mh);
        ctx.setLineDash([]);

        if (mw > 6 || mh > 6) {
          const cs = 4 / zoom;
          ctx.fillStyle = strokeColor;
          ctx.fillRect(mx - cs / 2, my - cs / 2, cs, cs);
          ctx.fillRect(mx + mw - cs / 2, my - cs / 2, cs, cs);
          ctx.fillRect(mx + mw - cs / 2, my + mh - cs / 2, cs, cs);
          ctx.fillRect(mx - cs / 2, my + mh - cs / 2, cs, cs);

          // Compact HUD badge near bottom-right corner of marquee
          const modeTag =
            marqueeMergeModeRef.current === 'add'
              ? ' +ADD'
              : marqueeMergeModeRef.current === 'toggle'
                ? ' ±TOGGLE'
                : '';
          const matchTag = isContain ? ' CONTAIN' : '';
          const label = `${Math.round(mw)}×${Math.round(mh)} · ${previewIds.length} obj${modeTag}${matchTag}`;
          const fontSize = Math.max(9, 10.5 / zoom);
          ctx.font = `600 ${fontSize}px ui-monospace, SFMono-Regular, monospace`;
          const textW = ctx.measureText(label).width;
          const padX = 6 / zoom;
          const boxH = 18 / zoom;
          const boxW = textW + padX * 2;
          const bx = mx + mw + 6 / zoom;
          const by = my + mh + 6 / zoom;
          ctx.fillStyle = 'rgba(15, 18, 24, 0.92)';
          ctx.strokeStyle = strokeColor;
          ctx.lineWidth = 1 / zoom;
          ctx.fillRect(bx, by, boxW, boxH);
          ctx.strokeRect(bx, by, boxW, boxH);
          ctx.fillStyle = '#e2e8f0';
          ctx.textBaseline = 'middle';
          ctx.fillText(label, bx + padX, by + boxH / 2);
        }
        ctx.restore();
      }

      ctx.restore();

      if (animateSprites) {
        rafId = requestAnimationFrame(drawFrame);
      }
    };

    drawFrame();

    const ro = new ResizeObserver(() => drawFrame());
    ro.observe(container);

    return () => {
      cancelAnimationFrame(rafId);
      ro.disconnect();
    };
  }, [
    project,
    scene,
    selectedIds,
    activeTool,
    zoom,
    pan,
    showGrid,
    showPhysics,
    animateSprites,
    renderTick,
    isIso,
    activeElevation,
    isoOnionSkin,
    isoTool,
    hoverIsoCell,
    pivotState,
  ]);

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (e.button === 2) return; // Handled by onContextMenu
    const world = clientToWorld(e.clientX, e.clientY);
    e.currentTarget.setPointerCapture(e.pointerId);

    // 1. Pan tool or middle mouse button
    if (activeTool === 'pan' || e.button === 1) {
      dragRef.current = {
        mode: 'pan',
        startClientX: e.clientX,
        startClientY: e.clientY,
        startWorldX: world.x,
        startWorldY: world.y,
        startPanX: pan.x,
        startPanY: pan.y,
        pivotX: pivotState.x,
        pivotY: pivotState.y,
        startAngleFromPivot: 0,
        startDistFromPivot: 1,
        snapshots: [],
      };
      return;
    }

    // 2. Dynamic World Pivot drag (either Pivot Edit mode OR grabbing the pivot handle directly)
    const distToPivot = Math.hypot(world.x - pivotState.x, world.y - pivotState.y);
    if (pivotState.editing || (selectedIds.length > 0 && distToPivot <= 14 / zoom)) {
      const nx = snapCoordinate(world.x, scene.settings.snapWidth, scene.settings.snapEnabled);
      const ny = snapCoordinate(world.y, scene.settings.snapHeight, scene.settings.snapEnabled);
      onSetPivotPosition(nx, ny);
      dragRef.current = {
        mode: 'pivot',
        startClientX: e.clientX,
        startClientY: e.clientY,
        startWorldX: world.x,
        startWorldY: world.y,
        startPanX: pan.x,
        startPanY: pan.y,
        pivotX: nx,
        pivotY: ny,
        startAngleFromPivot: 0,
        startDistFromPivot: 1,
        snapshots: [],
      };
      return;
    }

    // 3. Isometric 2.5D Tile Painting / Erasing / Fill / Eyedropper
    if (isIso && isoTool !== 'none') {
      const { cols, rows } = getIsoMetrics(scene.settings);
      const cell = screenToIso(world.x, world.y, activeElevation, scene.settings);
      if (cell.ix >= 0 && cell.ix < cols && cell.iy >= 0 && cell.iy < rows) {
        onPaintIsoCell(cell.ix, cell.iy, activeElevation, isoTool);
        if (isoTool === 'brush' || isoTool === 'eraser') {
          dragRef.current = {
            mode: 'iso-paint',
            startClientX: e.clientX,
            startClientY: e.clientY,
            startWorldX: world.x,
            startWorldY: world.y,
            startPanX: pan.x,
            startPanY: pan.y,
            pivotX: pivotState.x,
            pivotY: pivotState.y,
            startAngleFromPivot: 0,
            startDistFromPivot: 1,
            snapshots: [],
            lastPaintedCellKey: `${cell.ix},${cell.iy},${activeElevation}`,
          };
        }
      }
      return;
    }

    // 3.5. Dedicated Marquee Select tool (M) — click-and-drag anywhere on canvas
    if (activeTool === 'marquee') {
      const mergeMode: MarqueeMergeMode = e.shiftKey
        ? 'add'
        : e.ctrlKey || e.metaKey
          ? 'toggle'
          : 'replace';
      const matchMode: MarqueeMatchMode = e.altKey ? 'contain' : 'intersect';
      marqueeRectRef.current = { x1: world.x, y1: world.y, x2: world.x, y2: world.y };
      marqueeMatchModeRef.current = matchMode;
      marqueeMergeModeRef.current = mergeMode;
      marqueePreviewIdsRef.current = mergeMode === 'replace' ? [] : [...selectedIds];
      dragRef.current = {
        mode: 'marquee',
        startClientX: e.clientX,
        startClientY: e.clientY,
        startWorldX: world.x,
        startWorldY: world.y,
        startPanX: pan.x,
        startPanY: pan.y,
        pivotX: pivotState.x,
        pivotY: pivotState.y,
        startAngleFromPivot: 0,
        startDistFromPivot: 1,
        snapshots: [],
        marqueeMergeMode: mergeMode,
        marqueeMatchMode: matchMode,
        initialSelectedIds: [...selectedIds],
      };
      setRenderTick((t) => t + 1);
      return;
    }

    // 4. Group Rotate / Scale around Dynamic World Pivot when objects are already selected
    const hit = hitTest(world.x, world.y);
    if ((activeTool === 'rotate' || activeTool === 'scale') && selectedIds.length > 0) {
      const targetIds = hit && !selectedIds.includes(hit.id) && !e.shiftKey ? [hit.id] : selectedIds;
      if (targetIds !== selectedIds) onSelectIds(targetIds);
      const snapshots = captureTransformSnapshots(scene.objects, targetIds);
      if (snapshots.length > 0) {
        dragRef.current = {
          mode: activeTool,
          startClientX: e.clientX,
          startClientY: e.clientY,
          startWorldX: world.x,
          startWorldY: world.y,
          startPanX: pan.x,
          startPanY: pan.y,
          pivotX: pivotState.x,
          pivotY: pivotState.y,
          startAngleFromPivot: Math.atan2(world.y - pivotState.y, world.x - pivotState.x),
          startDistFromPivot: Math.max(12, Math.hypot(world.x - pivotState.x, world.y - pivotState.y)),
          targetId: targetIds[0],
          snapshots,
        };
        return;
      }
    }

    // 5. Empty space click -> Marquee selection
    if (!hit) {
      const mergeMode: MarqueeMergeMode = e.shiftKey
        ? 'add'
        : e.ctrlKey || e.metaKey
          ? 'toggle'
          : 'replace';
      const matchMode: MarqueeMatchMode = e.altKey ? 'contain' : 'intersect';
      marqueeRectRef.current = { x1: world.x, y1: world.y, x2: world.x, y2: world.y };
      marqueeMatchModeRef.current = matchMode;
      marqueeMergeModeRef.current = mergeMode;
      marqueePreviewIdsRef.current = mergeMode === 'replace' ? [] : [...selectedIds];
      dragRef.current = {
        mode: 'marquee',
        startClientX: e.clientX,
        startClientY: e.clientY,
        startWorldX: world.x,
        startWorldY: world.y,
        startPanX: pan.x,
        startPanY: pan.y,
        pivotX: pivotState.x,
        pivotY: pivotState.y,
        startAngleFromPivot: 0,
        startDistFromPivot: 1,
        snapshots: [],
        marqueeMergeMode: mergeMode,
        marqueeMatchMode: matchMode,
        initialSelectedIds: [...selectedIds],
      };
      setRenderTick((t) => t + 1);
      return;
    }

    // 6. Select & drag Move / Origin
    let nextSelected = selectedIds;
    if (e.shiftKey || e.metaKey || e.ctrlKey) {
      nextSelected = selectedIds.includes(hit.id)
        ? selectedIds.filter((id) => id !== hit.id)
        : [...selectedIds, hit.id];
      onSelectIds(nextSelected);
    } else if (!selectedIds.includes(hit.id)) {
      nextSelected = [hit.id];
      onSelectIds(nextSelected);
    }

    const snapshots = captureTransformSnapshots(scene.objects, nextSelected);
    const mode: DragState['mode'] =
      activeTool === 'scale'
        ? 'scale'
        : activeTool === 'rotate'
          ? 'rotate'
          : activeTool === 'origin'
            ? 'origin'
            : 'move';

    dragRef.current = {
      mode,
      startClientX: e.clientX,
      startClientY: e.clientY,
      startWorldX: world.x,
      startWorldY: world.y,
      startPanX: pan.x,
      startPanY: pan.y,
      pivotX: pivotState.x,
      pivotY: pivotState.y,
      startAngleFromPivot: Math.atan2(world.y - pivotState.y, world.x - pivotState.x),
      startDistFromPivot: Math.max(12, Math.hypot(world.x - pivotState.x, world.y - pivotState.y)),
      targetId: hit.id,
      snapshots,
      originInitial: { originX: hit.originX, originY: hit.originY },
    };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const world = clientToWorld(e.clientX, e.clientY);
    setCursorWorld({ x: Math.round(world.x), y: Math.round(world.y) });

    if (isIso) {
      const { cols, rows } = getIsoMetrics(scene.settings);
      const cell = screenToIso(world.x, world.y, activeElevation, scene.settings);
      if (cell.ix >= 0 && cell.ix < cols && cell.iy >= 0 && cell.iy < rows) {
        setHoverIsoCell({ ix: cell.ix, iy: cell.iy, iz: activeElevation });
      } else {
        setHoverIsoCell(null);
      }
    } else if (hoverIsoCell) {
      setHoverIsoCell(null);
    }

    const drag = dragRef.current;
    if (!drag) return;

    if (drag.mode === 'pan') {
      setPan({
        x: Math.round(drag.startPanX + (e.clientX - drag.startClientX)),
        y: Math.round(drag.startPanY + (e.clientY - drag.startClientY)),
      });
      return;
    }

    if (drag.mode === 'pivot') {
      const nx = snapCoordinate(world.x, scene.settings.snapWidth, scene.settings.snapEnabled);
      const ny = snapCoordinate(world.y, scene.settings.snapHeight, scene.settings.snapEnabled);
      onSetPivotPosition(nx, ny);
      return;
    }

    if (drag.mode === 'iso-paint' && isIso && (isoTool === 'brush' || isoTool === 'eraser')) {
      const { cols, rows } = getIsoMetrics(scene.settings);
      const cell = screenToIso(world.x, world.y, activeElevation, scene.settings);
      if (cell.ix >= 0 && cell.ix < cols && cell.iy >= 0 && cell.iy < rows) {
        const key = `${cell.ix},${cell.iy},${activeElevation}`;
        if (key !== drag.lastPaintedCellKey) {
          drag.lastPaintedCellKey = key;
          onPaintIsoCell(cell.ix, cell.iy, activeElevation, isoTool);
        }
      }
      return;
    }

    if (drag.mode === 'marquee') {
      const nextRect: MarqueeRect = {
        x1: drag.startWorldX,
        y1: drag.startWorldY,
        x2: world.x,
        y2: world.y,
      };
      const matchMode: MarqueeMatchMode = e.altKey ? 'contain' : 'intersect';
      drag.marqueeMatchMode = matchMode;
      marqueeRectRef.current = nextRect;
      marqueeMatchModeRef.current = matchMode;
      const hits = selectObjectsInMarquee(scene.objects, nextRect, matchMode);
      marqueePreviewIdsRef.current = mergeMarqueeSelection(
        drag.initialSelectedIds ?? [],
        hits,
        drag.marqueeMergeMode ?? 'replace'
      );
      setRenderTick((t) => t + 1);
      return;
    }

    const dx = world.x - drag.startWorldX;
    const dy = world.y - drag.startWorldY;

    if (drag.mode === 'move') {
      const patches = new Map<string, Partial<SceneGameObject>>();
      for (const snap of drag.snapshots) {
        if (isIso) {
          const rawWorldX = snap.worldX + dx;
          const rawWorldY = snap.worldY + dy;
          const { cols, rows } = getIsoMetrics(scene.settings);
          const iso = screenToIso(rawWorldX, rawWorldY, activeElevation, scene.settings);
          const clampedX = Math.max(0, Math.min(cols - 1, iso.ix));
          const clampedY = Math.max(0, Math.min(rows - 1, iso.iy));
          const snappedScreen = isoToScreen(clampedX, clampedY, activeElevation, scene.settings);
          const localPos = applyMatToPoint(invertMat(snap.parentMatrix), snappedScreen.x, snappedScreen.y - 12);
          patches.set(snap.id, {
            x: Math.round(localPos.x),
            y: Math.round(localPos.y),
            isoCoords: { ix: clampedX, iy: clampedY, iz: activeElevation },
            depth: computeIsoDepth(clampedX, clampedY, activeElevation, 5),
          });
        } else {
          const targetWorldX = snapCoordinate(snap.worldX + dx, scene.settings.snapWidth, scene.settings.snapEnabled);
          const targetWorldY = snapCoordinate(snap.worldY + dy, scene.settings.snapHeight, scene.settings.snapEnabled);
          const localPos = applyMatToPoint(invertMat(snap.parentMatrix), targetWorldX, targetWorldY);
          patches.set(snap.id, {
            x: Math.round(localPos.x),
            y: Math.round(localPos.y),
          });
        }
      }
      onBatchUpdateObjects(patches, false);
    } else if (drag.mode === 'rotate') {
      const currAngle = Math.atan2(world.y - drag.pivotY, world.x - drag.pivotX);
      let deltaDeg = ((currAngle - drag.startAngleFromPivot) * 180) / Math.PI;
      if (e.shiftKey) {
        deltaDeg = Math.round(deltaDeg / 15) * 15;
      }
      const nextMap = computeRotatedLocalTransforms(drag.snapshots, drag.pivotX, drag.pivotY, deltaDeg);
      const patches = new Map<string, Partial<SceneGameObject>>();
      nextMap.forEach((v, id) => patches.set(id, v));
      onBatchUpdateObjects(patches, false);
    } else if (drag.mode === 'scale') {
      const currDist = Math.max(4, Math.hypot(world.x - drag.pivotX, world.y - drag.pivotY));
      const radialFactor = currDist / drag.startDistFromPivot;
      let fx = e.shiftKey ? radialFactor : 1 + dx / 140;
      let fy = e.shiftKey ? radialFactor : 1 + dy / 140;
      if (drag.snapshots.length > 1 && !e.altKey) {
        // Default uniform radial scale feels most intuitive for multi-object pivot scaling
        fx = radialFactor;
        fy = radialFactor;
      }
      const nextMap = computeScaledLocalTransforms(drag.snapshots, drag.pivotX, drag.pivotY, fx, fy);
      const patches = new Map<string, Partial<SceneGameObject>>();
      nextMap.forEach((v, id) => patches.set(id, v));
      onBatchUpdateObjects(patches, false);
    } else if (drag.mode === 'origin' && drag.targetId && drag.originInitial) {
      const obj = findObjectById(scene.objects, drag.targetId);
      if (obj) {
        const ox = Math.max(0, Math.min(1, +(drag.originInitial.originX + dx / Math.max(16, obj.width)).toFixed(2)));
        const oy = Math.max(0, Math.min(1, +(drag.originInitial.originY + dy / Math.max(16, obj.height)).toFixed(2)));
        onUpdateObject(drag.targetId, { originX: ox, originY: oy }, false);
      }
    }
  };

  const handlePointerUp = () => {
    const drag = dragRef.current;
    if (!drag) return;

    if (drag.mode === 'marquee' && marqueeRectRef.current) {
      const m = marqueeRectRef.current;
      const dragDist = Math.max(Math.abs(m.x2 - m.x1), Math.abs(m.y2 - m.y1));
      const mergeMode = drag.marqueeMergeMode ?? 'replace';
      const matchMode = drag.marqueeMatchMode ?? 'intersect';
      const initialIds = drag.initialSelectedIds ?? [];
      if (dragDist > 4) {
        const hits = selectObjectsInMarquee(scene.objects, m, matchMode);
        onSelectIds(mergeMarqueeSelection(initialIds, hits, mergeMode));
      } else {
        const hit = hitTest(m.x1, m.y1);
        if (hit) {
          if (mergeMode === 'add') {
            onSelectIds(initialIds.includes(hit.id) ? initialIds : [...initialIds, hit.id]);
          } else if (mergeMode === 'toggle') {
            onSelectIds(
              initialIds.includes(hit.id)
                ? initialIds.filter((id) => id !== hit.id)
                : [...initialIds, hit.id]
            );
          } else {
            onSelectIds([hit.id]);
          }
        } else if (mergeMode === 'replace') {
          onSelectIds([]);
        }
      }
      marqueeRectRef.current = null;
      marqueePreviewIdsRef.current = [];
      setRenderTick((t) => t + 1);
    }

    dragRef.current = null;
  };

  const handleContextMenu = (e: React.MouseEvent<HTMLCanvasElement>) => {
    e.preventDefault();
    const world = clientToWorld(e.clientX, e.clientY);
    const hit = hitTest(world.x, world.y);
    if (hit && !selectedIds.includes(hit.id)) {
      onSelectIds([hit.id]);
    }
    onOpenContextMenu(e, hit?.id ?? null);
  };

  const handleWheel = (e: React.WheelEvent<HTMLCanvasElement>) => {
    if (e.ctrlKey || e.metaKey) {
      e.preventDefault();
      const delta = e.deltaY < 0 ? 0.1 : -0.1;
      onZoomChange(Math.max(0.25, Math.min(3, +(zoom + delta).toFixed(2))));
    } else {
      setPan((p) => ({
        x: Math.round(p.x - e.deltaX * 0.6),
        y: Math.round(p.y - e.deltaY * 0.6),
      }));
    }
  };

  const handleDragOver = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'copy';
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    const raw = e.dataTransfer.getData('application/phaser-block');
    if (!raw) return;
    try {
      const payload = JSON.parse(raw) as { kind: string; value: string };
      const world = clientToWorld(e.clientX, e.clientY);
      const sx = snapCoordinate(world.x, scene.settings.snapWidth, scene.settings.snapEnabled);
      const sy = snapCoordinate(world.y, scene.settings.snapHeight, scene.settings.snapEnabled);
      onDropBlock(payload, sx, sy);
    } catch {
      // ignore invalid drop payload
    }
  };

  const canvasCursorClass =
    activeTool === 'pan'
      ? 'cursor-grab active:cursor-grabbing'
      : activeTool === 'marquee'
        ? 'cursor-crosshair'
        : pivotState.editing
          ? 'cursor-crosshair'
          : isIso && isoTool !== 'none'
            ? 'cursor-crosshair'
            : 'cursor-default';

  return (
    <div
      ref={containerRef}
      onDragOver={handleDragOver}
      onDrop={handleDrop}
      data-testid="scene-canvas-container"
      data-projection={isIso ? 'isometric' : 'orthographic'}
      data-elevation={activeElevation}
      data-active-tool={activeTool}
      data-selected-count={selectedIds.length}
      className="relative flex-1 bg-[#111317] overflow-hidden min-h-0"
    >
      <canvas
        ref={canvasRef}
        data-testid="scene-canvas"
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        onContextMenu={handleContextMenu}
        onWheel={handleWheel}
        className={`w-full h-full block ${canvasCursorClass}`}
      />

      {/* Floating Compact Canvas Sub-Bar: Iso 2.5D Studio Tools + Dynamic World Pivot */}
      <div className="absolute top-2.5 left-3 right-3 flex flex-wrap items-center justify-between gap-2 pointer-events-none z-10">
        {/* Left: Isometric 2.5D Tools when Isometric Mode Active */}
        {isIso ? (
          <div className="pointer-events-auto flex flex-wrap items-center gap-1.5 max-w-full px-2 py-1 rounded bg-[#181a20]/95 border border-cyan-500/35 shadow-lg text-[11px]">
            <div className="flex items-center gap-0.5 pr-1.5 border-r border-[#2d313c]">
              {(
                [
                  { id: 'none', label: 'Select', icon: <MousePointer2 className="w-3.5 h-3.5" /> },
                  { id: 'brush', label: 'Brush (B)', icon: <Brush className="w-3.5 h-3.5" /> },
                  { id: 'eraser', label: 'Eraser (E)', icon: <Eraser className="w-3.5 h-3.5" /> },
                  { id: 'fill', label: 'Flood Fill (G)', icon: <PaintBucket className="w-3.5 h-3.5" /> },
                  { id: 'eyedropper', label: 'Eyedropper (I)', icon: <Pipette className="w-3.5 h-3.5" /> },
                ] as const
              ).map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => onSetIsoTool(t.id)}
                  aria-label={`Iso ${t.label}`}
                  aria-pressed={isoTool === t.id}
                  title={t.label}
                  className={`p-1 rounded transition-colors ${
                    isoTool === t.id
                      ? 'bg-cyan-500/25 text-cyan-200 ring-1 ring-cyan-400/50'
                      : 'text-zinc-400 hover:text-zinc-100 hover:bg-[#252830]'
                  }`}
                >
                  {t.icon}
                </button>
              ))}
            </div>

            {/* Z-Elevation Stepper */}
            <div className="flex items-center gap-1 pr-1.5 border-r border-[#2d313c]">
              <span className="text-[10px] font-mono text-zinc-400">Z</span>
              <button
                type="button"
                onClick={() => onSetActiveElevation(Math.max(0, activeElevation - 1))}
                aria-label="Decrease Z elevation"
                title="Floor Down ([)"
                className="p-0.5 rounded text-zinc-400 hover:text-white hover:bg-[#252830]"
              >
                <ChevronDown className="w-3.5 h-3.5" />
              </button>
              <span
                data-testid="iso-elevation-value"
                className="w-5 text-center font-mono font-semibold text-cyan-300 tabular-nums"
              >
                {activeElevation}
              </span>
              <button
                type="button"
                onClick={() => onSetActiveElevation(Math.min(8, activeElevation + 1))}
                aria-label="Increase Z elevation"
                title="Floor Up (])"
                className="p-0.5 rounded text-zinc-400 hover:text-white hover:bg-[#252830]"
              >
                <ChevronUp className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => onToggleHiddenElevation(activeElevation)}
                aria-label={`Toggle visibility for elevation ${activeElevation}`}
                title={isCurrentElevationHidden ? 'Show Floor' : 'Hide Floor'}
                className={`p-1 rounded ${
                  isCurrentElevationHidden ? 'text-rose-400 bg-rose-500/15' : 'text-zinc-400 hover:text-zinc-100'
                }`}
              >
                {isCurrentElevationHidden ? <EyeOff className="w-3 h-3" /> : <Eye className="w-3 h-3" />}
              </button>
            </div>

            {/* Onion-Skin Toggle */}
            <button
              type="button"
              onClick={() => onSetIsoOnionSkin(!isoOnionSkin)}
              aria-pressed={isoOnionSkin}
              className={`px-1.5 py-0.5 rounded flex items-center gap-1 whitespace-nowrap transition-colors ${
                isoOnionSkin
                  ? 'bg-cyan-500/20 text-cyan-200 ring-1 ring-cyan-400/40'
                  : 'text-zinc-400 hover:text-zinc-200 hover:bg-[#252830]'
              }`}
              title="Dim non-active Z elevations"
            >
              <Layers className="w-3 h-3" />
              Onion
            </button>

            <span className="text-[10px] font-mono text-zinc-400 px-1 whitespace-nowrap">
              Tile: <span className="text-zinc-200">{isoBrushTile}</span>
            </span>

            <button
              type="button"
              onClick={onExportTiledJSON}
              className="px-1.5 py-0.5 rounded bg-[#252830] hover:bg-[#313644] text-zinc-200 flex items-center gap-1 whitespace-nowrap"
              title="Export Isometric Tiled Map JSON (.tmj)"
            >
              <Download className="w-3 h-3 text-cyan-400" />
              .tmj
            </button>
          </div>
        ) : (
          <div />
        )}

        {/* Right: Dynamic World Pivot Strip (Blender / Maya) */}
        {(selectedIds.length > 0 || pivotState.editing) && (
          <div className="pointer-events-auto flex items-center gap-1.5 px-2 py-1 rounded bg-[#181a20]/95 border border-amber-500/30 shadow-lg text-[11px]">
            <Crosshair className="w-3.5 h-3.5 text-amber-400 shrink-0" />
            <span className="text-zinc-400 whitespace-nowrap">Pivot</span>
            <select
              aria-label="World pivot preset"
              value={pivotState.mode}
              onChange={(e) => onSetPivotPreset(e.target.value as PivotPreset)}
              className="bg-[#111317] border border-[#2d313c] rounded px-1.5 py-0.5 text-[11px] text-zinc-200 focus:outline-none focus:border-amber-400"
            >
              {PIVOT_PRESETS.map((p) => (
                <option key={p.value} value={p.value}>
                  {p.label}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={onTogglePivotEditing}
              aria-pressed={pivotState.editing}
              className={`px-1.5 py-0.5 rounded whitespace-nowrap transition-colors ${
                pivotState.editing
                  ? 'bg-amber-500 text-zinc-950 font-semibold'
                  : 'bg-[#252830] text-amber-300 hover:bg-[#313644]'
              }`}
              title="Drag world pivot directly on canvas (D)"
            >
              {pivotState.editing ? 'Done (D)' : 'Move (D)'}
            </button>
            <span className="font-mono tabular-nums text-[10px] text-zinc-400 whitespace-nowrap">
              {Math.round(pivotState.x)},{Math.round(pivotState.y)}
            </span>
          </div>
        )}
      </div>

      {/* Quiet Bottom-Left Coordinates Readout */}
      <div className="pointer-events-none absolute bottom-2.5 left-3 px-2.5 py-1 rounded bg-[#181a20]/90 border border-[#2a2d36] text-[11px] font-mono tabular-nums text-zinc-400 flex items-center gap-2.5">
        <span>
          X <span className="text-zinc-200">{cursorWorld.x}</span> · Y{' '}
          <span className="text-zinc-200">{cursorWorld.y}</span>
        </span>
        {isIso && (
          <>
            <span className="text-zinc-600">|</span>
            <span className="text-cyan-300">
              Iso {hoverIsoCell ? `(${hoverIsoCell.ix}, ${hoverIsoCell.iy}, Z${hoverIsoCell.iz})` : `(Z${activeElevation})`}
            </span>
          </>
        )}
        <span className="text-zinc-600">|</span>
        <span>
          {scene.settings.borderWidth}×{scene.settings.borderHeight}
        </span>
        <span className="text-zinc-600">|</span>
        <span>{Math.round(zoom * 100)}%</span>
        {activeTool === 'marquee' && (
          <>
            <span className="text-zinc-600">|</span>
            <span className="text-sky-300">Marquee · Shift+Add · Ctrl+Toggle · Alt+Contain</span>
          </>
        )}
      </div>
    </div>
  );
};

export type BlockDropKind = 'object' | 'texture' | 'prefab' | 'filter';
export type { PhaserObjectType };
