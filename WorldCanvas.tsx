import React, { useEffect, useRef } from 'react';
import {
  MAP_BOXES,
  MAP_NPCS,
  MAP_SIZE,
  PLAYER_RADIUS,
  PLAYER_SPEED,
  SPAWN_POINT,
  resolveMapCollision,
} from '../game/engine';
import { getFontById, toWingdingsGlyphs } from '../game/fonts';
import { GEAR_BY_ID } from '../game/potionsAndGears';
import { MAP_EASTER_EGGS, MAP_STATIONS } from '../game/activities';
import type { EasterEggDef, MapSpawn, MapStationDef, NpcDef, RemotePlayer } from '../game/types';
import { ensureFontLoaded } from '../services/fontLoader';

export interface WorldCanvasProps {
  isPlaying: boolean;
  playerPosRef: React.MutableRefObject<{ x: number; y: number }>;
  username: string;
  equippedFontId: string;
  vipOwned: boolean;
  leftArmGearId: string;
  rightArmGearId: string;
  discoveredEasterEggs: string[];
  remotePlayersRef: React.MutableRefObject<Map<string, RemotePlayer>>;
  spawnsRef: React.MutableRefObject<Map<string, MapSpawn>>;
  onPlayerMove: (x: number, y: number) => void;
  onCollectSpawn: (spawn: MapSpawn, vipAutoCollect: boolean) => void;
  onInteractNpc: (npc: NpcDef) => void;
  onNearNpcChange: (npc: NpcDef | null) => void;
  onInteractStation: (station: MapStationDef) => void;
  onNearStationChange: (station: MapStationDef | null) => void;
  onInteractEasterEgg: (egg: EasterEggDef) => void;
  onNearEasterEggChange: (egg: EasterEggDef | null) => void;
  claimableNpcIds?: string[];
  modalOpen: boolean;
  cutsceneActive: boolean;
}

interface FloatingParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  color: string;
  size: number;
}

interface VipBeam {
  fromX: number;
  fromY: number;
  toX: number;
  toY: number;
  life: number;
  color: string;
}

export const WorldCanvas: React.FC<WorldCanvasProps> = ({
  isPlaying,
  playerPosRef,
  username,
  equippedFontId,
  vipOwned,
  leftArmGearId,
  rightArmGearId,
  discoveredEasterEggs,
  remotePlayersRef,
  spawnsRef,
  onPlayerMove,
  onCollectSpawn,
  onInteractNpc,
  onNearNpcChange,
  onInteractStation,
  onNearStationChange,
  onInteractEasterEgg,
  onNearEasterEggChange,
  claimableNpcIds = [],
  modalOpen,
  cutsceneActive,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const propsRef = useRef({
    isPlaying,
    username,
    equippedFontId,
    vipOwned,
    leftArmGearId,
    rightArmGearId,
    discoveredEasterEggs,
    claimableNpcIds,
    onPlayerMove,
    onCollectSpawn,
    onInteractNpc,
    onNearNpcChange,
    onInteractStation,
    onNearStationChange,
    onInteractEasterEgg,
    onNearEasterEggChange,
    modalOpen,
    cutsceneActive,
  });

  useEffect(() => {
    propsRef.current = {
      isPlaying,
      username,
      equippedFontId,
      vipOwned,
      leftArmGearId,
      rightArmGearId,
      discoveredEasterEggs,
      claimableNpcIds,
      onPlayerMove,
      onCollectSpawn,
      onInteractNpc,
      onNearNpcChange,
      onInteractStation,
      onNearStationChange,
      onInteractEasterEgg,
      onNearEasterEggChange,
      modalOpen,
      cutsceneActive,
    };
  });

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const isSoftwareRenderer = (() => {
      try {
        const gl = document.createElement('canvas').getContext('webgl2');
        if (!gl) return true;
        const ext = gl.getExtension('WEBGL_debug_renderer_info');
        const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
        const gpu = String(gl.getParameter(param));
        gl.getExtension('WEBGL_lose_context')?.loseContext();
        return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
      } catch {
        return true;
      }
    })();

    // Viewport-culled static arena rendering (avoids huge 8000x8000 offscreen bitmap allocation)

    const keys = new Set<string>();
    const cam = { x: playerPosRef.current.x, y: playerPosRef.current.y };
    const collectedCooldown = new Set<string>();
    const particles: FloatingParticle[] = [];
    const vipBeams: VipBeam[] = [];
    let lastNearNpcId: string | null = null;
    let lastNearStationId: string | null = null;
    let lastNearEggId: string | null = null;
    let pointerTarget: { x: number; y: number } | null = null;
    let rafId = 0;
    let timerId = 0;
    let disposed = false;
    let lastTime = performance.now();

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = window.innerWidth;
      const h = window.innerHeight;
      canvas.width = Math.floor(w * dpr);
      canvas.height = Math.floor(h * dpr);
      canvas.style.width = `${w}px`;
      canvas.style.height = `${h}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    window.addEventListener('resize', resize);

    const spawnBurst = (x: number, y: number, color: string, count: number = 8) => {
      for (let i = 0; i < count; i++) {
        const angle = (Math.PI * 2 * i) / count + Math.random() * 0.4;
        const speed = 40 + Math.random() * 85;
        particles.push({
          x,
          y,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed,
          life: 0.45,
          maxLife: 0.45,
          color,
          size: 2.5 + Math.random() * 2.5,
        });
      }
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement || e.target instanceof HTMLSelectElement) {
        return;
      }
      const k = e.key.toLowerCase();
      if (['w', 'a', 's', 'd', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(k)) {
        pointerTarget = null;
        keys.add(k);
      }
      if (k === 'e' && propsRef.current.isPlaying && !propsRef.current.modalOpen) {
        const p = playerPosRef.current;
        for (const npc of MAP_NPCS) {
          const dx = p.x - npc.x;
          const dy = p.y - npc.y;
          if (dx * dx + dy * dy <= 115 * 115) {
            propsRef.current.onInteractNpc(npc);
            return;
          }
        }
        for (const station of MAP_STATIONS) {
          const dx = p.x - station.x;
          const dy = p.y - station.y;
          if (dx * dx + dy * dy <= 115 * 115) {
            propsRef.current.onInteractStation(station);
            return;
          }
        }
        for (const egg of MAP_EASTER_EGGS) {
          const dx = p.x - egg.x;
          const dy = p.y - egg.y;
          if (dx * dx + dy * dy <= 75 * 75) {
            spawnBurst(egg.x, egg.y, egg.color, 18);
            propsRef.current.onInteractEasterEgg(egg);
            return;
          }
        }
      }
    };

    const handleKeyUp = (e: KeyboardEvent) => {
      keys.delete(e.key.toLowerCase());
    };

    const handleBlur = () => {
      keys.clear();
      pointerTarget = null;
    };

    const handlePointerDown = (e: PointerEvent) => {
      if (!propsRef.current.isPlaying || propsRef.current.modalOpen) return;
      if (e.button !== 0) return;
      const rect = canvas.getBoundingClientRect();
      const sx = e.clientX - rect.left;
      const sy = e.clientY - rect.top;
      const wx = cam.x + (sx - rect.width / 2);
      const wy = cam.y + (sy - rect.height / 2);

      // Check if clicking directly on an NPC
      for (const npc of MAP_NPCS) {
        const dx = wx - npc.x;
        const dy = wy - npc.y;
        if (dx * dx + dy * dy <= (npc.radius + 26) ** 2) {
          propsRef.current.onInteractNpc(npc);
          return;
        }
      }

      // Check if clicking directly on a Map Station
      for (const station of MAP_STATIONS) {
        const dx = wx - station.x;
        const dy = wy - station.y;
        if (dx * dx + dy * dy <= (station.radius + 26) ** 2) {
          propsRef.current.onInteractStation(station);
          return;
        }
      }

      // Check if clicking directly on a hidden Easter Egg
      for (const egg of MAP_EASTER_EGGS) {
        const dx = wx - egg.x;
        const dy = wy - egg.y;
        if (dx * dx + dy * dy <= 22 * 22) {
          spawnBurst(egg.x, egg.y, egg.color, 18);
          propsRef.current.onInteractEasterEgg(egg);
          return;
        }
      }

      // Click-to-move gently within map bounds
      pointerTarget = {
        x: Math.max(24, Math.min(MAP_SIZE - 24, wx)),
        y: Math.max(24, Math.min(MAP_SIZE - 24, wy)),
      };
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);
    window.addEventListener('blur', handleBlur);
    canvas.addEventListener('pointerdown', handlePointerDown);

    const drawPlayerLabel = (
      x: number,
      y: number,
      name: string,
      fontId: string,
      isVip: boolean
    ) => {
      const font = getFontById(fontId);
      ensureFontLoaded(font);
      const displayName = font.isSymbolFont ? `${toWingdingsGlyphs(name)}` : name;
      const displayFontLabel = font.isSymbolFont ? `${toWingdingsGlyphs(font.name)} (${font.name})` : font.name;

      ctx.save();
      ctx.textAlign = 'center';
      ctx.textBaseline = 'bottom';

      // Equipped font name (top line above dot)
      ctx.font = `${font.fontStyle ?? 'normal'} 600 12px ${font.family}`;
      ctx.lineWidth = 3.5;
      ctx.strokeStyle = 'rgba(246, 244, 238, 0.92)';
      ctx.strokeText(displayFontLabel, x, y - 34);
      ctx.fillStyle = font.rarity >= 1_000 ? font.accentColor : '#44403C';
      ctx.fillText(displayFontLabel, x, y - 34);

      // Username in equipped font directly above dot
      ctx.font = `${font.fontStyle ?? 'normal'} 700 15px ${font.family}`;
      const prefix = isVip ? '★ ' : '';
      ctx.strokeText(`${prefix}${displayName}`, x, y - 16);
      ctx.fillStyle = '#0A0A0A';
      ctx.fillText(`${prefix}${displayName}`, x, y - 16);
      ctx.restore();
    };

    const drawPlayerDot = (
      x: number,
      y: number,
      leftGearId?: string,
      rightGearId?: string
    ) => {
      // Subtle grounded contact shadow
      ctx.save();
      ctx.fillStyle = 'rgba(17, 17, 17, 0.14)';
      ctx.beginPath();
      ctx.ellipse(x, y + 8, PLAYER_RADIUS * 1.05, PLAYER_RADIUS * 0.52, 0, 0, Math.PI * 2);
      ctx.fill();

      // Optional subtle arm gear ticks on left/right of the black dot when Muhammad gears are equipped
      if (leftGearId && GEAR_BY_ID[leftGearId]) {
        ctx.fillStyle = GEAR_BY_ID[leftGearId].color;
        ctx.beginPath();
        ctx.arc(x - PLAYER_RADIUS - 3, y, 3.6, 0, Math.PI * 2);
        ctx.fill();
      }
      if (rightGearId && GEAR_BY_ID[rightGearId]) {
        ctx.fillStyle = GEAR_BY_ID[rightGearId].color;
        ctx.beginPath();
        ctx.arc(x + PLAYER_RADIUS + 3, y, 3.6, 0, Math.PI * 2);
        ctx.fill();
      }

      // Literally just a black dot. That's it.
      ctx.fillStyle = '#0A0A0A';
      ctx.beginPath();
      ctx.arc(x, y, PLAYER_RADIUS, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    };

    const scheduleNext = () => {
      if (disposed) return;
      if (isSoftwareRenderer) {
        timerId = window.setTimeout(() => {
          if (!disposed) rafId = requestAnimationFrame(tick);
        }, 42);
      } else {
        rafId = requestAnimationFrame(tick);
      }
    };

    const tick = (now: number) => {
      if (disposed) return;
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;
      const pProps = propsRef.current;

      if (pProps.cutsceneActive) {
        scheduleNext();
        return;
      }

      // 1. Update local player movement
      if (pProps.isPlaying && !pProps.modalOpen) {
        let vx = 0;
        let vy = 0;
        if (keys.has('w') || keys.has('arrowup')) vy -= 1;
        if (keys.has('s') || keys.has('arrowdown')) vy += 1;
        if (keys.has('a') || keys.has('arrowleft')) vx -= 1;
        if (keys.has('d') || keys.has('arrowright')) vx += 1;

        if (vx === 0 && vy === 0 && pointerTarget) {
          const dx = pointerTarget.x - playerPosRef.current.x;
          const dy = pointerTarget.y - playerPosRef.current.y;
          const dist = Math.hypot(dx, dy);
          if (dist > 8) {
            vx = dx / dist;
            vy = dy / dist;
          } else {
            pointerTarget = null;
          }
        }

        if (vx !== 0 || vy !== 0) {
          const len = Math.hypot(vx, vy);
          vx /= len;
          vy /= len;
          const next = resolveMapCollision(
            playerPosRef.current.x + vx * PLAYER_SPEED * dt,
            playerPosRef.current.y + vy * PLAYER_SPEED * dt,
            PLAYER_RADIUS,
            MAP_BOXES
          );
          if (next.x !== playerPosRef.current.x || next.y !== playerPosRef.current.y) {
            playerPosRef.current.x = next.x;
            playerPosRef.current.y = next.y;
            pProps.onPlayerMove(next.x, next.y);
          }
        }

        // Check proximity to NPCs
        let nearest: NpcDef | null = null;
        let bestDist = 115 * 115;
        for (const npc of MAP_NPCS) {
          const dx = playerPosRef.current.x - npc.x;
          const dy = playerPosRef.current.y - npc.y;
          const d2 = dx * dx + dy * dy;
          if (d2 < bestDist) {
            bestDist = d2;
            nearest = npc;
          }
        }
        const nearId = nearest?.id ?? null;
        if (nearId !== lastNearNpcId) {
          lastNearNpcId = nearId;
          pProps.onNearNpcChange(nearest);
        }

        // Check proximity to Map Stations
        let nearestStation: MapStationDef | null = null;
        let bestStationDist = 115 * 115;
        for (const st of MAP_STATIONS) {
          const dx = playerPosRef.current.x - st.x;
          const dy = playerPosRef.current.y - st.y;
          const d2 = dx * dx + dy * dy;
          if (d2 < bestStationDist) {
            bestStationDist = d2;
            nearestStation = st;
          }
        }
        const nearStId = nearestStation?.id ?? null;
        if (nearStId !== lastNearStationId) {
          lastNearStationId = nearStId;
          pProps.onNearStationChange(nearestStation);
        }

        // Check proximity to Hidden Easter Eggs
        let nearestEgg: EasterEggDef | null = null;
        let bestEggDist = 75 * 75;
        for (const egg of MAP_EASTER_EGGS) {
          const dx = playerPosRef.current.x - egg.x;
          const dy = playerPosRef.current.y - egg.y;
          const d2 = dx * dx + dy * dy;
          if (d2 < bestEggDist) {
            bestEggDist = d2;
            nearestEgg = egg;
          }
        }
        const nearEggId = nearestEgg?.id ?? null;
        if (nearEggId !== lastNearEggId) {
          lastNearEggId = nearEggId;
          pProps.onNearEasterEggChange(nearestEgg);
        }

        // Check pickups (regular walk-over + VIP auto-collect across the map!)
        for (const spawn of spawnsRef.current.values()) {
          if (collectedCooldown.has(spawn.id)) continue;
          const dx = playerPosRef.current.x - spawn.x;
          const dy = playerPosRef.current.y - spawn.y;
          const distSq = dx * dx + dy * dy;

          if (pProps.vipOwned) {
            // VIP auto-collects coins & potions anywhere on the map while keeping them visible for other players
            collectedCooldown.add(spawn.id);
            const beamColor =
              spawn.kind === 'coin'
                ? '#D97706'
                : spawn.kind === 'luck_potion'
                ? '#10B981'
                : '#0EA5E9';
            vipBeams.push({
              fromX: spawn.x,
              fromY: spawn.y,
              toX: playerPosRef.current.x,
              toY: playerPosRef.current.y,
              life: 0.45,
              color: beamColor,
            });
            spawnBurst(spawn.x, spawn.y, beamColor, 6);
            pProps.onCollectSpawn(spawn, true);
            window.setTimeout(() => collectedCooldown.delete(spawn.id), 4000);
          } else if (distSq <= (PLAYER_RADIUS + 20) ** 2) {
            collectedCooldown.add(spawn.id);
            const burstColor =
              spawn.kind === 'coin'
                ? '#D97706'
                : spawn.kind === 'luck_potion'
                ? '#10B981'
                : '#0EA5E9';
            spawnBurst(spawn.x, spawn.y, burstColor, 10);
            pProps.onCollectSpawn(spawn, false);
            window.setTimeout(() => collectedCooldown.delete(spawn.id), 4000);
          }
        }
      }

      // Smooth damped camera tracking (or gentle orbit on title screen)
      if (pProps.isPlaying) {
        const damp = 1 - Math.exp(-8 * dt);
        cam.x += (playerPosRef.current.x - cam.x) * damp;
        cam.y += (playerPosRef.current.y - cam.y) * damp;
      } else {
        const t = now * 0.00025;
        cam.x = SPAWN_POINT.x + Math.cos(t) * 260;
        cam.y = SPAWN_POINT.y - 20 + Math.sin(t * 0.8) * 160;
      }

      // 2. Render blank square map & entities (viewport-culled for 8000x8000 arena)
      const w = window.innerWidth;
      const h = window.innerHeight;
      ctx.clearRect(0, 0, w, h);

      // Outer desk margin outside the square arena
      ctx.fillStyle = '#E7E3D9';
      ctx.fillRect(0, 0, w, h);

      const viewLeft = cam.x - w / 2 - 90;
      const viewRight = cam.x + w / 2 + 90;
      const viewTop = cam.y - h / 2 - 90;
      const viewBottom = cam.y + h / 2 + 90;

      ctx.save();
      ctx.translate(Math.round(w / 2 - cam.x), Math.round(h / 2 - cam.y));

      // Clipped arena shadow + sheet
      const sx0 = Math.max(0, Math.floor(viewLeft));
      const sy0 = Math.max(0, Math.floor(viewTop));
      const sx1 = Math.min(MAP_SIZE, Math.ceil(viewRight));
      const sy1 = Math.min(MAP_SIZE, Math.ceil(viewBottom));

      if (viewRight > 14 && viewLeft < MAP_SIZE + 14 && viewBottom > 14 && viewTop < MAP_SIZE + 14) {
        ctx.fillStyle = 'rgba(17, 17, 17, 0.08)';
        const shX0 = Math.max(14, Math.floor(viewLeft));
        const shY0 = Math.max(14, Math.floor(viewTop));
        const shX1 = Math.min(MAP_SIZE + 14, Math.ceil(viewRight));
        const shY1 = Math.min(MAP_SIZE + 14, Math.ceil(viewBottom));
        if (shX1 > shX0 && shY1 > shY0) {
          ctx.fillRect(shX0, shY0, shX1 - shX0, shY1 - shY0);
        }
      }

      if (sx1 > sx0 && sy1 > sy0) {
        ctx.fillStyle = '#FBF9F4';
        ctx.fillRect(sx0, sy0, sx1 - sx0, sy1 - sy0);

        // Visible grid lines only
        ctx.strokeStyle = 'rgba(17, 17, 17, 0.045)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        const gxStart = Math.max(80, Math.floor(sx0 / 80) * 80);
        const gyStart = Math.max(80, Math.floor(sy0 / 80) * 80);
        for (let gx = gxStart; gx <= sx1 && gx < MAP_SIZE; gx += 80) {
          ctx.moveTo(gx, sy0);
          ctx.lineTo(gx, sy1);
        }
        for (let gy = gyStart; gy <= sy1 && gy < MAP_SIZE; gy += 80) {
          ctx.moveTo(sx0, gy);
          ctx.lineTo(sx1, gy);
        }
        ctx.stroke();
      }

      // Spawn ring at (4000, 4000)
      if (
        SPAWN_POINT.x + 50 >= viewLeft &&
        SPAWN_POINT.x - 50 <= viewRight &&
        SPAWN_POINT.y + 50 >= viewTop &&
        SPAWN_POINT.y - 50 <= viewBottom
      ) {
        ctx.strokeStyle = 'rgba(17, 17, 17, 0.1)';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(SPAWN_POINT.x, SPAWN_POINT.y, 44, 0, Math.PI * 2);
        ctx.stroke();
      }

      // Arena border
      ctx.strokeStyle = '#18181B';
      ctx.lineWidth = 4;
      ctx.strokeRect(0, 0, MAP_SIZE, MAP_SIZE);

      // Visible scattered typographic boxes
      for (const box of MAP_BOXES) {
        if (
          box.x + box.w + 16 < viewLeft ||
          box.x - 16 > viewRight ||
          box.y + box.h + 16 < viewTop ||
          box.y - 16 > viewBottom
        ) {
          continue;
        }
        ctx.fillStyle = 'rgba(17, 17, 17, 0.12)';
        ctx.fillRect(box.x + 8, box.y + 8, box.w, box.h);
        ctx.fillStyle = '#ECE7DC';
        ctx.fillRect(box.x, box.y, box.w, box.h);
        ctx.strokeStyle = '#27272A';
        ctx.lineWidth = 2;
        ctx.strokeRect(box.x, box.y, box.w, box.h);
        ctx.strokeStyle = 'rgba(255,255,255,0.65)';
        ctx.lineWidth = 1;
        ctx.strokeRect(box.x + 4, box.y + 4, box.w - 8, box.h - 8);
        if (box.label) {
          ctx.fillStyle = 'rgba(17, 17, 17, 0.13)';
          ctx.font = '700 38px "Bricolage Grotesque", sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(box.label, box.x + box.w / 2, box.y + box.h / 2 + 2);
        }
      }

      // Subtle Hidden Easter Egg Glyphs around the arena (purely visual non-gameplay secrets)
      for (const egg of MAP_EASTER_EGGS) {
        if (egg.x < viewLeft || egg.x > viewRight || egg.y < viewTop || egg.y > viewBottom) continue;
        const dx = playerPosRef.current.x - egg.x;
        const dy = playerPosRef.current.y - egg.y;
        const isNear = pProps.isPlaying && dx * dx + dy * dy <= 75 * 75;
        const isFound = pProps.discoveredEasterEggs.includes(egg.id);

        ctx.save();
        if (isFound) {
          ctx.strokeStyle = egg.color;
          ctx.globalAlpha = 0.35;
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.arc(egg.x, egg.y, 17, 0, Math.PI * 2);
          ctx.stroke();
          ctx.globalAlpha = 0.85;
          ctx.fillStyle = egg.color;
        } else {
          ctx.globalAlpha = isNear ? 0.52 : 0.16;
          ctx.fillStyle = '#111111';
        }
        ctx.font = '700 18px "JetBrains Mono", monospace';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(egg.glyph, egg.x, egg.y + 1);

        if (isNear) {
          ctx.globalAlpha = 1;
          ctx.fillStyle = '#111111';
          ctx.fillRect(egg.x - 24, egg.y - 38, 48, 18);
          ctx.fillStyle = '#FFFFFF';
          ctx.font = '600 10px "JetBrains Mono", monospace';
          ctx.fillText('[E] ?', egg.x, egg.y - 29);
        }
        ctx.restore();
      }

      // Map Activity Stations (Memory Match, Daily Shop, Typewriter, Ink Fountain)
      for (const station of MAP_STATIONS) {
        if (station.x < viewLeft || station.x > viewRight || station.y < viewTop || station.y > viewBottom) {
          continue;
        }
        const dx = playerPosRef.current.x - station.x;
        const dy = playerPosRef.current.y - station.y;
        const isNear = pProps.isPlaying && dx * dx + dy * dy <= 115 * 115;

        ctx.save();
        ctx.strokeStyle = isNear ? station.color : 'rgba(17, 17, 17, 0.16)';
        ctx.lineWidth = isNear ? 2.5 : 1.5;
        ctx.setLineDash([6, 5]);
        ctx.beginPath();
        ctx.arc(station.x, station.y, 48, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);

        ctx.fillStyle = 'rgba(17, 17, 17, 0.14)';
        ctx.beginPath();
        ctx.ellipse(station.x, station.y + 15, 19, 8.5, 0, 0, Math.PI * 2);
        ctx.fill();

        const r = station.radius;
        ctx.fillStyle = station.color;
        ctx.strokeStyle = '#FFFFFF';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.roundRect(station.x - r, station.y - r, r * 2, r * 2, 8);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = '#FFFFFF';
        ctx.font = '700 17px "JetBrains Mono", monospace';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(station.glyph, station.x, station.y + 1);

        ctx.font = '700 13px "Plus Jakarta Sans", sans-serif';
        ctx.fillStyle = '#111111';
        ctx.textBaseline = 'bottom';
        ctx.fillText(station.name, station.x, station.y - 26);

        if (isNear) {
          ctx.fillStyle = '#111111';
          ctx.fillRect(station.x - 42, station.y - 68, 84, 21);
          ctx.fillStyle = '#FFFFFF';
          ctx.font = '600 11px "JetBrains Mono", monospace';
          ctx.textBaseline = 'middle';
          ctx.fillText('[E] Open', station.x, station.y - 57.5);
        }
        ctx.restore();
      }

      // NPCs: Bob, Jared, Muhammad, Horacio, Michael, Vincent
      for (const npc of MAP_NPCS) {
        if (npc.x < viewLeft || npc.x > viewRight || npc.y < viewTop || npc.y > viewBottom) {
          continue;
        }
        const dx = playerPosRef.current.x - npc.x;
        const dy = playerPosRef.current.y - npc.y;
        const isNear = pProps.isPlaying && dx * dx + dy * dy <= 115 * 115;
        const hasClaimable = pProps.claimableNpcIds.includes(npc.id);

        // NPC station floor ring
        ctx.save();
        ctx.strokeStyle = isNear ? npc.color : 'rgba(17, 17, 17, 0.16)';
        ctx.lineWidth = isNear ? 2.5 : 1.5;
        ctx.setLineDash([6, 5]);
        ctx.beginPath();
        ctx.arc(npc.x, npc.y, 48, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);

        // NPC ground shadow
        ctx.fillStyle = 'rgba(17, 17, 17, 0.14)';
        ctx.beginPath();
        ctx.ellipse(npc.x, npc.y + 13, 18, 9, 0, 0, Math.PI * 2);
        ctx.fill();

        // NPC token body
        ctx.fillStyle = npc.color;
        ctx.beginPath();
        ctx.arc(npc.x, npc.y, npc.radius, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#FFFFFF';
        ctx.lineWidth = 3;
        ctx.stroke();

        // NPC initial
        ctx.fillStyle = '#FFFFFF';
        ctx.font = '800 15px "Bricolage Grotesque", sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(npc.name[0], npc.x, npc.y + 1);

        // Claimable quest badge (!)
        if (hasClaimable) {
          ctx.fillStyle = '#F59E0B';
          ctx.beginPath();
          ctx.arc(npc.x + npc.radius - 2, npc.y - npc.radius + 2, 8, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = '#FFFFFF';
          ctx.lineWidth = 2;
          ctx.stroke();
          ctx.fillStyle = '#FFFFFF';
          ctx.font = '800 11px "JetBrains Mono", monospace';
          ctx.fillText('!', npc.x + npc.radius - 2, npc.y - npc.radius + 2.5);
        }

        // NPC name & role
        ctx.font = '700 14px "Plus Jakarta Sans", sans-serif';
        ctx.fillStyle = '#111111';
        ctx.textBaseline = 'bottom';
        ctx.fillText(npc.name, npc.x, npc.y - 26);

        ctx.font = '500 11px "Plus Jakarta Sans", sans-serif';
        ctx.fillStyle = '#52525B';
        ctx.fillText(npc.role, npc.x, npc.y - 42);

        if (isNear) {
          ctx.fillStyle = '#111111';
          ctx.fillRect(npc.x - 42, npc.y - 80, 84, 21);
          ctx.fillStyle = '#FFFFFF';
          ctx.font = '600 11px "JetBrains Mono", monospace';
          ctx.textBaseline = 'middle';
          ctx.fillText('[E] Talk', npc.x, npc.y - 69.5);
        }
        ctx.restore();
      }

      // Map Spawns: Coins, Luck Potions, Speed Potions
      const bobOffset = Math.sin(now * 0.0045) * 3.5;
      for (const sp of spawnsRef.current.values()) {
        ctx.save();
        // Contact shadow
        ctx.fillStyle = 'rgba(17, 17, 17, 0.14)';
        ctx.beginPath();
        ctx.ellipse(sp.x, sp.y + 12, 10, 4.5, 0, 0, Math.PI * 2);
        ctx.fill();

        const sy = sp.y + bobOffset;
        if (sp.kind === 'coin') {
          ctx.fillStyle = '#F59E0B';
          ctx.beginPath();
          ctx.arc(sp.x, sy, 10.5, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = '#92400E';
          ctx.lineWidth = 2;
          ctx.stroke();
          ctx.fillStyle = '#FEF3C7';
          ctx.font = '800 11px "JetBrains Mono", monospace';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText('$', sp.x, sy + 0.5);
        } else {
          // Flask silhouette for Luck Potion (emerald) or Speed Potion (sky)
          const isLuck = sp.kind === 'luck_potion';
          const fill = isLuck ? '#10B981' : '#0EA5E9';
          const stroke = isLuck ? '#065F46' : '#075985';
          ctx.fillStyle = fill;
          ctx.strokeStyle = stroke;
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(sp.x, sy + 2, 9.5, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          // Bottle neck
          ctx.fillStyle = '#FFFFFF';
          ctx.fillRect(sp.x - 3.5, sy - 11, 7, 5);
          ctx.strokeRect(sp.x - 3.5, sy - 11, 7, 5);
          // Mini glyph
          ctx.fillStyle = '#FFFFFF';
          ctx.font = '700 9px "JetBrains Mono", monospace';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(isLuck ? 'L' : 'S', sp.x, sy + 2.5);
        }
        ctx.restore();
      }

      // VIP magnetic auto-collect beams
      for (let i = vipBeams.length - 1; i >= 0; i--) {
        const b = vipBeams[i];
        b.life -= dt;
        if (b.life <= 0) {
          vipBeams.splice(i, 1);
          continue;
        }
        ctx.save();
        ctx.globalAlpha = Math.max(0, b.life / 0.45);
        ctx.strokeStyle = b.color;
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.moveTo(b.fromX, b.fromY);
        ctx.lineTo(playerPosRef.current.x, playerPosRef.current.y);
        ctx.stroke();
        ctx.restore();
      }

      // Remote Multiplayer Players (up to 29 others on same server)
      for (const rp of remotePlayersRef.current.values()) {
        drawPlayerDot(rp.x, rp.y, rp.leftArmGearId, rp.rightArmGearId);
        drawPlayerLabel(rp.x, rp.y, rp.username, rp.equippedFontId, rp.vipOwned);
      }

      // Local Player (black dot + username & equipped font above dot in equipped font)
      if (pProps.isPlaying) {
        drawPlayerDot(
          playerPosRef.current.x,
          playerPosRef.current.y,
          pProps.leftArmGearId,
          pProps.rightArmGearId
        );
        drawPlayerLabel(
          playerPosRef.current.x,
          playerPosRef.current.y,
          pProps.username,
          pProps.equippedFontId,
          pProps.vipOwned
        );
      }

      // Pickup burst particles
      for (let i = particles.length - 1; i >= 0; i--) {
        const pt = particles[i];
        pt.life -= dt;
        if (pt.life <= 0) {
          particles.splice(i, 1);
          continue;
        }
        pt.x += pt.vx * dt;
        pt.y += pt.vy * dt;
        ctx.save();
        ctx.globalAlpha = pt.life / pt.maxLife;
        ctx.fillStyle = pt.color;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, pt.size, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      ctx.restore();
      scheduleNext();
    };

    rafId = requestAnimationFrame(tick);

    return () => {
      disposed = true;
      cancelAnimationFrame(rafId);
      clearTimeout(timerId);
      window.removeEventListener('resize', resize);
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
      window.removeEventListener('blur', handleBlur);
      canvas.removeEventListener('pointerdown', handlePointerDown);
    };
  }, [playerPosRef, remotePlayersRef, spawnsRef]);

  return (
    <canvas
      ref={canvasRef}
      data-testid="world-canvas"
      className="fixed inset-0 w-full h-full block cursor-crosshair"
    />
  );
};
