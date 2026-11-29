import React, { useEffect, useRef, useState } from 'react';
import { RotateCcw, Square } from 'lucide-react';
import { buildAssetLookup, drawIsometricScene, drawSceneGameObject } from '../editor/canvasRenderer';
import { computeIsoDepth, getIsoMetrics, isoKey, isoToScreen } from '../editor/isometric';
import { flattenObjects } from '../editor/sceneOps';
import type { SceneDocument, SceneGameObject, WorkspaceProject } from '../editor/types';

interface PlaytestCanvasProps {
  project: WorkspaceProject;
  scene: SceneDocument;
  showPhysics: boolean;
  onStop: () => void;
}

interface RuntimeBody {
  obj: SceneGameObject;
  vx: number;
  vy: number;
  startX: number;
  startY: number;
  grounded: boolean;
  jumpsLeft: number;
  collected: boolean;
  patrolDir: number;
  isoX: number;
  isoY: number;
  isoZ: number;
}

interface BurstParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  color: string;
}

export const PlaytestCanvas: React.FC<PlaytestCanvasProps> = ({
  project,
  scene,
  showPhysics,
  onStop,
}) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [score, setScore] = useState(0);
  const [runKey, setRunKey] = useState(0);
  const scoreRef = useRef(0);
  const isIso = scene.settings.projection === 'isometric';

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    scoreRef.current = 0;
    setScore(0);

    const lookup = buildAssetLookup(project.assetPack);
    const bw = scene.settings.borderWidth;
    const bh = scene.settings.borderHeight;
    canvas.width = bw;
    canvas.height = bh;

    // Clone scene for isolated playtest runtime
    const runtimeScene: SceneDocument = JSON.parse(JSON.stringify(scene));
    const clonedRoots = runtimeScene.objects;
    const allObjs = flattenObjects(clonedRoots);

    const bodies: RuntimeBody[] = allObjs.map((obj) => ({
      obj,
      vx: obj.arcadeBody?.velocityX ?? 0,
      vy: obj.arcadeBody?.velocityY ?? 0,
      startX: obj.x,
      startY: obj.y,
      grounded: false,
      jumpsLeft: 2,
      collected: false,
      patrolDir: 1,
      isoX: obj.isoCoords?.ix ?? 3,
      isoY: obj.isoCoords?.iy ?? 5,
      isoZ: obj.isoCoords?.iz ?? 0,
    }));

    const playerBody = bodies.find(
      (b) =>
        b.obj.components.some((c) => c.componentId === 'comp-player') ||
        b.obj.label.toLowerCase().includes('hero') ||
        b.obj.label.toLowerCase().includes('player')
    );
    const scoreTextObj = allObjs.find(
      (o) => o.type === 'Text' && o.label.toLowerCase().includes('score')
    );

    const particles: BurstParticle[] = [];
    const keys = new Set<string>();
    let jumpJustPressed = false;

    const onKeyDown = (e: KeyboardEvent) => {
      if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space', ' '].includes(e.key)) {
        e.preventDefault();
      }
      if ((e.code === 'Space' || e.code === 'ArrowUp' || e.code === 'KeyW') && !keys.has(e.code)) {
        jumpJustPressed = true;
      }
      keys.add(e.code);
    };

    const onKeyUp = (e: KeyboardEvent) => {
      keys.delete(e.code);
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);

    let rafId = 0;
    let timerId = 0;
    let cancelled = false;
    let lastTime = performance.now();
    const startTime = lastTime;

    const getBox = (b: RuntimeBody) => {
      const o = b.obj;
      const w = (o.arcadeBody?.enabled ? o.arcadeBody.width : o.width) * Math.abs(o.scaleX);
      const h = (o.arcadeBody?.enabled ? o.arcadeBody.height : o.height) * Math.abs(o.scaleY);
      return {
        left: o.x - w / 2,
        right: o.x + w / 2,
        top: o.y - h / 2,
        bottom: o.y + h / 2,
        w,
        h,
      };
    };

    const isIsoCellBlocked = (ix: number, iy: number, iz: number): boolean => {
      const { cols, rows } = getIsoMetrics(runtimeScene.settings);
      const rx = Math.round(ix);
      const ry = Math.round(iy);
      if (rx < 0 || rx >= cols || ry < 0 || ry >= rows) return true;
      const tiles = runtimeScene.isoTiles ?? {};
      const atFloor = tiles[isoKey(rx, ry, iz)];
      const aboveFloor = tiles[isoKey(rx, ry, iz + 1)];
      if (aboveFloor && aboveFloor.solid) return true;
      if (atFloor && atFloor.solid && (atFloor.tileId === 'water' || atFloor.tileId === 'sandstone_wall' || atFloor.tileId === 'pillar')) {
        return true;
      }
      return false;
    };

    const step = (now: number) => {
      if (cancelled) return;
      const dt = Math.min(0.05, Math.max(0.008, (now - lastTime) / 1000));
      lastTime = now;
      const elapsedSec = Math.max(0, (now - startTime) / 1000);

      if (isIso) {
        // 8-Directional Isometric 2.5D Explorer Runtime
        if (playerBody) {
          let screenDx = 0;
          let screenDy = 0;
          if (keys.has('ArrowLeft') || keys.has('KeyA')) screenDx -= 1;
          if (keys.has('ArrowRight') || keys.has('KeyD')) screenDx += 1;
          if (keys.has('ArrowUp') || keys.has('KeyW')) screenDy -= 1;
          if (keys.has('ArrowDown') || keys.has('KeyS')) screenDy += 1;

          if (screenDx !== 0 || screenDy !== 0) {
            // Map screen direction into isometric grid axes
            let dix = screenDx + screenDy;
            let diy = screenDy - screenDx;
            const len = Math.hypot(dix, diy) || 1;
            dix /= len;
            diy /= len;

            const gridSpeed = 3.6;
            const nextIx = playerBody.isoX + dix * gridSpeed * dt;
            const nextIy = playerBody.isoY + diy * gridSpeed * dt;

            if (!isIsoCellBlocked(nextIx, playerBody.isoY, playerBody.isoZ)) {
              playerBody.isoX = nextIx;
            }
            if (!isIsoCellBlocked(playerBody.isoX, nextIy, playerBody.isoZ)) {
              playerBody.isoY = nextIy;
            }
            if (screenDx < 0) playerBody.obj.flipX = true;
            else if (screenDx > 0) playerBody.obj.flipX = false;
          }

          const pt = isoToScreen(playerBody.isoX, playerBody.isoY, playerBody.isoZ, runtimeScene.settings);
          playerBody.obj.x = Math.round(pt.x);
          playerBody.obj.y = Math.round(pt.y - 16);
          playerBody.obj.isoCoords = {
            ix: playerBody.isoX,
            iy: playerBody.isoY,
            iz: playerBody.isoZ,
          };
          playerBody.obj.depth = computeIsoDepth(playerBody.isoX, playerBody.isoY, playerBody.isoZ, 5);
        }

        // Bob & pickup isometric collectibles
        for (const b of bodies) {
          if (b.collected || b === playerBody) continue;
          const collectible =
            b.obj.components.some((c) => c.componentId === 'comp-collectible') ||
            b.obj.type === 'PrefabInstance';
          if (collectible) {
            const basePt = isoToScreen(b.isoX, b.isoY, b.isoZ, runtimeScene.settings);
            b.obj.y = Math.round(basePt.y - 14 + Math.sin(elapsedSec * 4 + b.isoX) * 5);
            if (playerBody) {
              const dist = Math.hypot(playerBody.isoX - b.isoX, playerBody.isoY - b.isoY);
              if (dist < 0.72) {
                b.collected = true;
                b.obj.visible = false;
                const pts = Number(b.obj.prefabProps?.points ?? 150);
                scoreRef.current += pts;
                setScore(scoreRef.current);
                if (scoreTextObj) {
                  scoreTextObj.text = `SCORE: ${String(scoreRef.current).padStart(4, '0')}`;
                }
                for (let i = 0; i < 14; i += 1) {
                  const ang = (Math.PI * 2 * i) / 14;
                  const sp = 60 + Math.random() * 90;
                  particles.push({
                    x: b.obj.x,
                    y: b.obj.y,
                    vx: Math.cos(ang) * sp,
                    vy: Math.sin(ang) * sp - 35,
                    life: 0.5,
                    maxLife: 0.5,
                    color: String(b.obj.prefabProps?.glowColor ?? '#38bdf8'),
                  });
                }
              }
            }
          }
        }

        // Render Isometric 2.5D Frame (with live painter's algorithm depth sorting)
        ctx.fillStyle = runtimeScene.settings.backgroundColor || '#0c1320';
        ctx.fillRect(0, 0, bw, bh);
        drawIsometricScene(
          ctx,
          runtimeScene,
          lookup,
          project.animations,
          elapsedSec,
          true,
          showPhysics,
          0,
          false,
          null
        );
      } else {
        // 2D Arcade Platformer Runtime
        if (playerBody) {
          const comp = playerBody.obj.components.find((c) => c.componentId === 'comp-player');
          const moveSpeed = Number(comp?.properties.moveSpeed ?? 270);
          const jumpVel = Number(comp?.properties.jumpVelocity ?? -520);
          const allowDouble = Boolean(comp?.properties.doubleJump ?? true);

          const moveLeft = keys.has('ArrowLeft') || keys.has('KeyA');
          const moveRight = keys.has('ArrowRight') || keys.has('KeyD');
          if (moveLeft && !moveRight) {
            playerBody.vx = -moveSpeed;
            playerBody.obj.flipX = true;
          } else if (moveRight && !moveLeft) {
            playerBody.vx = moveSpeed;
            playerBody.obj.flipX = false;
          } else {
            playerBody.vx *= Math.pow(0.001, dt);
            if (Math.abs(playerBody.vx) < 4) playerBody.vx = 0;
          }

          if (jumpJustPressed) {
            if (playerBody.grounded) {
              playerBody.vy = jumpVel;
              playerBody.grounded = false;
              playerBody.jumpsLeft = allowDouble ? 1 : 0;
            } else if (playerBody.jumpsLeft > 0) {
              playerBody.vy = jumpVel * 0.9;
              playerBody.jumpsLeft -= 1;
            }
            jumpJustPressed = false;
          }
        }

        const staticBodies = bodies.filter(
          (b) =>
            b.obj.arcadeBody?.enabled &&
            b.obj.arcadeBody.bodyType === 'static' &&
            !b.obj.components.some((c) => c.componentId === 'comp-collectible')
        );

        for (const b of bodies) {
          if (b.collected) continue;

          const patrol = b.obj.components.find((c) => c.componentId === 'comp-patrol');
          if (patrol) {
            const range = Number(patrol.properties.patrolRange ?? 140);
            const spd = Number(patrol.properties.speed ?? 95);
            b.obj.x += b.patrolDir * spd * dt;
            if (b.obj.x > b.startX + range) {
              b.patrolDir = -1;
              if (patrol.properties.flipOnTurn) b.obj.flipX = true;
            } else if (b.obj.x < b.startX - range) {
              b.patrolDir = 1;
              if (patrol.properties.flipOnTurn) b.obj.flipX = false;
            }
            b.obj.y = b.startY + Math.sin(elapsedSec * 3.5) * 6;
            continue;
          }

          const collectible = b.obj.components.find((c) => c.componentId === 'comp-collectible');
          if (collectible) {
            const amp = Number(collectible.properties.bobAmplitude ?? 6);
            b.obj.y = b.startY + Math.sin(elapsedSec * 4 + b.startX * 0.02) * amp;
            if (playerBody) {
              const dx = playerBody.obj.x - b.obj.x;
              const dy = playerBody.obj.y - b.obj.y;
              if (Math.hypot(dx, dy) < 42) {
                b.collected = true;
                b.obj.visible = false;
                const pts = Number(b.obj.prefabProps?.points ?? collectible.properties.points ?? 100);
                scoreRef.current += pts;
                setScore(scoreRef.current);
                if (scoreTextObj) {
                  scoreTextObj.text = `SCORE: ${String(scoreRef.current).padStart(4, '0')}`;
                }
                for (let i = 0; i < 14; i += 1) {
                  const ang = (Math.PI * 2 * i) / 14;
                  const sp = 70 + Math.random() * 110;
                  particles.push({
                    x: b.obj.x,
                    y: b.obj.y,
                    vx: Math.cos(ang) * sp,
                    vy: Math.sin(ang) * sp - 40,
                    life: 0.55,
                    maxLife: 0.55,
                    color: String(b.obj.prefabProps?.glowColor ?? '#fde047'),
                  });
                }
              }
            }
            continue;
          }

          const ab = b.obj.arcadeBody;
          if (ab?.enabled && ab.bodyType === 'dynamic') {
            if (ab.allowGravity) {
              b.vy += (ab.gravityY || 900) * dt;
            }
            b.obj.x += b.vx * dt;
            b.obj.y += b.vy * dt;
            b.grounded = false;

            const box = getBox(b);
            if (ab.collideWorldBounds) {
              if (box.left < 0) {
                b.obj.x = box.w / 2;
                b.vx = Math.abs(b.vx) * ab.bounceX;
              } else if (box.right > bw) {
                b.obj.x = bw - box.w / 2;
                b.vx = -Math.abs(b.vx) * ab.bounceX;
              }
              if (box.bottom > bh) {
                b.obj.y = bh - box.h / 2;
                b.vy = 0;
                b.grounded = true;
                b.jumpsLeft = 2;
              }
            }

            for (const st of staticBodies) {
              const pBox = getBox(b);
              const sBox = getBox(st);
              const overlapX = Math.min(pBox.right, sBox.right) - Math.max(pBox.left, sBox.left);
              const overlapY = Math.min(pBox.bottom, sBox.bottom) - Math.max(pBox.top, sBox.top);
              if (overlapX > 0 && overlapY > 0) {
                if (overlapY <= overlapX) {
                  if (b.obj.y < st.obj.y) {
                    b.obj.y -= overlapY;
                    if (b.vy > 0) b.vy = 0;
                    b.grounded = true;
                    b.jumpsLeft = 2;
                  } else {
                    b.obj.y += overlapY;
                    if (b.vy < 0) b.vy = 0;
                  }
                } else {
                  if (b.obj.x < st.obj.x) b.obj.x -= overlapX;
                  else b.obj.x += overlapX;
                  b.vx = 0;
                }
              }
            }
          }
        }

        if (playerBody) {
          for (const other of bodies) {
            if (other === playerBody || other.collected) continue;
            const ab = other.obj.arcadeBody;
            if (!ab?.enabled || ab.bodyType !== 'dynamic' || ab.immovable) continue;
            const pBox = getBox(playerBody);
            const oBox = getBox(other);
            const ox = Math.min(pBox.right, oBox.right) - Math.max(pBox.left, oBox.left);
            const oy = Math.min(pBox.bottom, oBox.bottom) - Math.max(pBox.top, oBox.top);
            if (ox > 0 && oy > 0) {
              if (oy < ox && playerBody.obj.y < other.obj.y) {
                playerBody.obj.y -= oy;
                playerBody.vy = 0;
                playerBody.grounded = true;
                playerBody.jumpsLeft = 2;
              } else {
                const dir = playerBody.obj.x < other.obj.x ? 1 : -1;
                other.obj.x += dir * ox;
                other.vx = dir * 130;
              }
            }
          }
        }

        ctx.fillStyle = runtimeScene.settings.backgroundColor || '#0e1726';
        ctx.fillRect(0, 0, bw, bh);

        const sorted = [...clonedRoots].sort((a, b) => a.depth - b.depth);
        for (const obj of sorted) {
          drawSceneGameObject(ctx, obj, lookup, project.animations, elapsedSec, true, showPhysics);
        }
      }

      // Draw Pickup Burst Particles
      for (let i = particles.length - 1; i >= 0; i -= 1) {
        const pt = particles[i];
        pt.life -= dt;
        if (pt.life <= 0) {
          particles.splice(i, 1);
          continue;
        }
        pt.x += pt.vx * dt;
        pt.y += pt.vy * dt;
        pt.vy += 260 * dt;
        ctx.save();
        ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife);
        ctx.fillStyle = pt.color;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, 4 * (pt.life / pt.maxLife) + 1.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // Yield briefly before rAF so software compositors never starve
      timerId = window.setTimeout(() => {
        if (!cancelled) {
          rafId = requestAnimationFrame(step);
        }
      }, 24);
    };

    rafId = requestAnimationFrame(step);
    return () => {
      cancelled = true;
      window.clearTimeout(timerId);
      cancelAnimationFrame(rafId);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [project, scene, showPhysics, runKey, isIso]);

  return (
    <div className="flex-1 bg-[#0b0d12] flex flex-col items-center justify-center relative overflow-hidden p-4 min-h-0">
      <div className="w-full max-w-[1120px] flex items-center justify-between mb-2 px-1 gap-3">
        <div className="flex items-center gap-3 text-xs text-zinc-300 truncate">
          <span className="font-semibold text-emerald-400 whitespace-nowrap">
            Live Playtest · {scene.settings.sceneKey}
          </span>
          <span className="text-zinc-500">·</span>
          <span className="text-zinc-400 truncate">
            {isIso
              ? 'Controls: WASD / Arrows to explore 8 directions · Auto Depth-Sorted 2.5D'
              : 'Controls: A / D or Arrow Keys to move, Space / W to jump'}
          </span>
          <span className="text-zinc-500">·</span>
          <span className="font-mono tabular-nums text-amber-300 whitespace-nowrap">Score: {score}</span>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setRunKey((k) => k + 1)}
            className="px-2.5 py-1 rounded text-xs font-medium bg-[#22262f] hover:bg-[#2c313d] text-zinc-200 border border-[#343946] flex items-center gap-1.5 whitespace-nowrap"
          >
            <RotateCcw className="w-3 h-3" />
            Restart
          </button>
          <button
            type="button"
            onClick={onStop}
            className="px-2.5 py-1 rounded text-xs font-semibold bg-rose-600 hover:bg-rose-500 text-white flex items-center gap-1.5 whitespace-nowrap"
          >
            <Square className="w-3 h-3 fill-current" />
            Return to Editor
          </button>
        </div>
      </div>

      <div className="flex-1 w-full flex items-center justify-center min-h-0">
        <canvas
          ref={canvasRef}
          data-testid="playtest-canvas"
          className="max-w-full max-h-full aspect-video rounded border border-sky-500/40 shadow-2xl bg-[#0e1726]"
        />
      </div>
    </div>
  );
};
