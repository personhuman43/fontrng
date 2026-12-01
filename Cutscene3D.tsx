import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import type { FontDef } from '../game/types';
import { formatRarity, toWingdingsGlyphs } from '../game/fonts';
import { ensureFontLoaded } from '../services/fontLoader';
import { gameAudio } from '../services/audio';

interface Cutscene3DProps {
  font: FontDef;
  onComplete: () => void;
}

function detectSoftwareGl(): boolean {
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
}

/** Deterministic PRNG keyed to each font's unique cutsceneSeed */
function mulberry32(seed: number) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function createGlyphPlateTexture(
  font: FontDef,
  maxAnisotropy: number
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  ctx.clearRect(0, 0, canvas.width, canvas.height);

  // Subtle etched luminous border plate
  const grad = ctx.createLinearGradient(0, 0, 1024, 512);
  grad.addColorStop(0, `${font.accentColor}33`);
  grad.addColorStop(0.5, '#09090Bcc');
  grad.addColorStop(1, `${font.secondaryColor}33`);
  ctx.fillStyle = grad;
  ctx.fillRect(24, 24, 976, 464);

  ctx.strokeStyle = font.accentColor;
  ctx.lineWidth = 6;
  ctx.strokeRect(24, 24, 976, 464);

  // Inner corner brackets
  ctx.strokeStyle = font.secondaryColor;
  ctx.lineWidth = 3;
  ctx.strokeRect(42, 42, 940, 428);

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  // Hero glyph specimen
  const specimen = font.isSymbolFont
    ? '✋︎ ✌︎ ☠︎ ☀︎ ❄︎ ✦ ❖ ⌘'
    : font.name;

  ctx.fillStyle = '#FFFFFF';
  ctx.shadowColor = font.accentColor;
  ctx.shadowBlur = 24;
  ctx.font = `${font.fontStyle ?? 'normal'} 700 ${specimen.length > 16 ? 76 : 108}px ${font.family}`;
  ctx.fillText(specimen, 512, 232, 880);

  ctx.shadowBlur = 0;
  ctx.fillStyle = font.secondaryColor;
  ctx.font = '700 34px "JetBrains Mono", monospace';
  ctx.fillText(formatRarity(font.rarity).toUpperCase(), 512, 376);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(8, maxAnisotropy);
  return tex;
}

function createWingdingsGlyphTile(glyph: string, accent: string): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = 'rgba(10, 10, 14, 0.85)';
  ctx.fillRect(8, 8, 240, 240);
  ctx.strokeStyle = accent;
  ctx.lineWidth = 8;
  ctx.strokeRect(8, 8, 240, 240);
  ctx.fillStyle = '#FFFFFF';
  ctx.font = '700 132px "Noto Sans Symbols 2", "Segoe UI Symbol", serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(glyph, 128, 136);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Epic Three.js 3D Cutscene renderer for every rolled font >= 1 in 1,000.
 * Progressively scales from Rare (1 in 1,000) up to Apex Wingdings (1 in 2,500,000,000)
 * with unique per-font procedural geometry, lighting, choreography, and Web Audio synthesis.
 */
export const Cutscene3D: React.FC<Cutscene3DProps> = ({ font, onComplete }) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const onCompleteRef = useRef(onComplete);
  const [phase, setPhase] = useState<'build' | 'reveal'>('build');

  useEffect(() => {
    onCompleteRef.current = onComplete;
  }, [onComplete]);

  useEffect(() => {
    ensureFontLoaded(font);
    gameAudio.playCutsceneAudio(font.tier, font.cutsceneSeed);

    const mount = mountRef.current;
    if (!mount) return;

    const isSoftwareGl = detectSoftwareGl();
    const rng = mulberry32(font.cutsceneSeed);

    // Total cutscene duration escalates with rarity tier
    const durationByArchetype: Record<FontDef['cutsceneArchetype'], number> = {
      monolith: 4.4,
      astrolabe: 5.2,
      spire: 6.0,
      eclipse: 6.8,
      tesseract: 7.4,
      wingdings: 8.6,
    };
    const totalDuration = durationByArchetype[font.cutsceneArchetype];
    const revealTime = totalDuration * 0.36;

    const scene = new THREE.Scene();
    const bgHex =
      font.cutsceneArchetype === 'wingdings'
        ? 0x05040a
        : font.cutsceneArchetype === 'tesseract'
        ? 0x060916
        : font.cutsceneArchetype === 'eclipse'
        ? 0x0a050b
        : 0x090b10;
    scene.background = new THREE.Color(bgHex);
    scene.fog = new THREE.FogExp2(bgHex, 0.032);

    const camera = new THREE.PerspectiveCamera(
      52,
      window.innerWidth / window.innerHeight,
      0.1,
      200
    );
    camera.position.set(0, 2.2, 13.5);

    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      powerPreference: 'high-performance',
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.shadowMap.enabled = !isSoftwareGl;
    mount.appendChild(renderer.domElement);

    // Mandatory procedural RoomEnvironment reflections
    const pmrem = new THREE.PMREMGenerator(renderer);
    const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTex;
    pmrem.dispose();

    const accentColor = new THREE.Color(font.accentColor);
    const secondaryColor = new THREE.Color(font.secondaryColor);

    // Warm/cool 3-point dramatic studio rig
    const hemi = new THREE.HemisphereLight(secondaryColor, 0x101322, 0.9);
    scene.add(hemi);

    const keyLight = new THREE.DirectionalLight(0xfff1d6, 2.4);
    keyLight.position.set(6, 9, 8);
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(accentColor, 3.0);
    rimLight.position.set(-7, 4, -6);
    scene.add(rimLight);

    const coreLight = new THREE.PointLight(accentColor, 6.0, 28);
    coreLight.position.set(0, 0, 2.5);
    scene.add(coreLight);

    // Shared disposable tracker
    const geometries: THREE.BufferGeometry[] = [];
    const materials: THREE.Material[] = [];
    const textures: THREE.Texture[] = [];

    const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
      geometries.push(g);
      return g;
    };
    const trackMat = <T extends THREE.Material>(m: T): T => {
      materials.push(m);
      return m;
    };

    // ===== COMPOSITE MULTI-PART HERO SCULPTURE (unique per font + tier) =====
    const heroGroup = new THREE.Group();
    scene.add(heroGroup);

    // 1. Central glyph specimen monolith plate (front + back beveled frame)
    const plateTex = createGlyphPlateTexture(font, renderer.capabilities.getMaxAnisotropy());
    textures.push(plateTex);

    const frameMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: accentColor,
        metalness: 0.9,
        roughness: 0.18,
      })
    );
    const darkStoneMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x161820,
        metalness: 0.25,
        roughness: 0.65,
      })
    );
    const glowMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: secondaryColor,
        emissive: accentColor,
        emissiveIntensity: 1.5,
        metalness: 0.4,
        roughness: 0.2,
      })
    );

    const monolithBody = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(5.6, 2.9, 0.36)), darkStoneMat);
    const monolithBezel = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(5.82, 3.12, 0.22)), frameMat);
    const plateMat = trackMat(
      new THREE.MeshStandardMaterial({
        map: plateTex,
        color: 0xffffff,
        roughness: 0.25,
        metalness: 0.15,
        emissive: accentColor,
        emissiveIntensity: 0.25,
      })
    );
    const frontFace = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(5.45, 2.75)), plateMat);
    frontFace.position.z = 0.19;
    const backFace = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(5.45, 2.75)), plateMat);
    backFace.position.z = -0.19;
    backFace.rotation.y = Math.PI;

    const plateAssembly = new THREE.Group();
    plateAssembly.add(monolithBody, monolithBezel, frontFace, backFace);
    heroGroup.add(plateAssembly);

    // 2. Archetype-specific escalating 3D machinery & geometry
    const orbitingRings: THREE.Object3D[] = [];
    const shardMeshes: THREE.Mesh[] = [];

    const ringCount =
      font.cutsceneArchetype === 'wingdings'
        ? 6
        : font.cutsceneArchetype === 'tesseract'
        ? 5
        : font.cutsceneArchetype === 'eclipse'
        ? 4
        : font.cutsceneArchetype === 'spire'
        ? 3
        : font.cutsceneArchetype === 'astrolabe'
        ? 3
        : 2;

    for (let i = 0; i < ringCount; i++) {
      const radius = 4.05 + i * 0.92 + (rng() - 0.5) * 0.22;
      const tube = 0.042 + (i === 0 ? 0.035 : 0.018);
      const radialSegs = 12;
      const tubularSegs = font.cutsceneArchetype === 'monolith' ? 6 + (font.cutsceneSeed % 5) : 48;
      const ringGeo = trackGeo(new THREE.TorusGeometry(radius, tube, radialSegs, tubularSegs));
      const ring = new THREE.Mesh(ringGeo, i % 2 === 0 ? frameMat : glowMat);
      ring.rotation.set(rng() * Math.PI, rng() * Math.PI, rng() * Math.PI);
      heroGroup.add(ring);
      orbitingRings.push(ring);
    }

    // Add crystalline spires / obelisks for Legendary+ (spire, eclipse, tesseract, wingdings)
    if (['spire', 'eclipse', 'tesseract', 'wingdings'].includes(font.cutsceneArchetype)) {
      const spireCount = font.cutsceneArchetype === 'wingdings' ? 12 : 8;
      const spireGeo = trackGeo(new THREE.OctahedronGeometry(0.42, 0));
      for (let i = 0; i < spireCount; i++) {
        const angle = (Math.PI * 2 * i) / spireCount;
        const dist = 4.6 + (i % 2) * 1.1;
        const shard = new THREE.Mesh(spireGeo, i % 2 === 0 ? glowMat : frameMat);
        shard.scale.set(0.65, 2.2 + rng() * 1.1, 0.65);
        shard.position.set(Math.cos(angle) * dist, Math.sin(angle) * dist * 0.6, (rng() - 0.5) * 2.4);
        shard.lookAt(0, 0, 0);
        heroGroup.add(shard);
        shardMeshes.push(shard);
      }
    }

    // Tesseract wireframe hypercube for Transcendent & Apex
    let tesseractOuter: THREE.LineSegments | null = null;
    if (font.cutsceneArchetype === 'tesseract' || font.cutsceneArchetype === 'wingdings') {
      const boxEdges = trackGeo(new THREE.EdgesGeometry(new THREE.BoxGeometry(5.2, 5.2, 5.2)));
      const lineMat = trackMat(
        new THREE.LineBasicMaterial({ color: secondaryColor, transparent: true, opacity: 0.78 })
      );
      tesseractOuter = new THREE.LineSegments(boxEdges, lineMat);
      heroGroup.add(tesseractOuter);
    }

    // WINGDINGS 1-in-2,500,000,000 EXCLUSIVE: Orbital Mandala of 10 3D Glowing Wingdings Relic Slabs + Eclipse Core
    const wingdingSlabs: THREE.Mesh[] = [];
    if (font.cutsceneArchetype === 'wingdings') {
      const glyphs = ['✋︎', '✌︎', '☠︎', '☀︎', '❄︎', '✦', '❖', '⌘', '✝︎', '☯︎'];
      const slabGeo = trackGeo(new THREE.BoxGeometry(1.15, 1.15, 0.14));
      glyphs.forEach((glyph, idx) => {
        const gTex = createWingdingsGlyphTile(glyph, '#FACC15');
        textures.push(gTex);
        const gMat = trackMat(
          new THREE.MeshStandardMaterial({
            map: gTex,
            color: 0xffffff,
            emissive: 0xfacc15,
            emissiveIntensity: 0.55,
            metalness: 0.7,
            roughness: 0.2,
          })
        );
        const slab = new THREE.Mesh(slabGeo, gMat);
        const angle = (Math.PI * 2 * idx) / glyphs.length;
        slab.position.set(Math.cos(angle) * 5.8, Math.sin(angle) * 3.8, -1.2);
        heroGroup.add(slab);
        wingdingSlabs.push(slab);
      });
    }

    // 3. Shockwave detonation ring (fires at revealTime)
    const shockwaveMat = trackMat(
      new THREE.MeshBasicMaterial({
        color: secondaryColor,
        transparent: true,
        opacity: 0,
        side: THREE.DoubleSide,
      })
    );
    const shockwave = new THREE.Mesh(trackGeo(new THREE.RingGeometry(0.8, 1.18, 48)), shockwaveMat);
    scene.add(shockwave);

    // 4. Instanced Starfield / Typography Shard Swarm (zero per-frame allocations)
    const particleCount = font.cutsceneArchetype === 'wingdings' ? 240 : font.rarity >= 100_000 ? 160 : 90;
    const pGeo = trackGeo(new THREE.TetrahedronGeometry(0.11, 0));
    const pMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        emissive: accentColor,
        emissiveIntensity: 0.9,
        roughness: 0.2,
        metalness: 0.8,
      })
    );
    const instancedParticles = new THREE.InstancedMesh(pGeo, pMat, particleCount);
    instancedParticles.frustumCulled = false;

    const pData = Array.from({ length: particleCount }, () => ({
      radius: 3.5 + rng() * 14,
      angle: rng() * Math.PI * 2,
      y: (rng() - 0.5) * 11,
      speed: (0.25 + rng() * 0.9) * (rng() < 0.5 ? 1 : -1),
      scale: 0.5 + rng() * 1.4,
    }));
    const _dummy = new THREE.Object3D();
    const _col = new THREE.Color();
    for (let i = 0; i < particleCount; i++) {
      _col.copy(i % 2 === 0 ? accentColor : secondaryColor).offsetHSL((rng() - 0.5) * 0.08, 0, 0);
      instancedParticles.setColorAt(i, _col);
    }
    if (instancedParticles.instanceColor) instancedParticles.instanceColor.needsUpdate = true;
    scene.add(instancedParticles);

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    // Resize listener
    const handleResize = () => {
      camera.aspect = window.innerWidth / window.innerHeight;
      camera.updateProjectionMatrix();
      renderer.setSize(window.innerWidth, window.innerHeight);
    };
    window.addEventListener('resize', handleResize);

    // Animation loop with software WebGL afterDraw pacing
    let frameId = 0;
    let disposed = false;
    let revealTriggered = false;
    const startMs = performance.now();

    function afterDraw(cb: () => void) {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (disposed) return;
        const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    }

    const tick = () => {
      if (disposed) return;
      const elapsed = (performance.now() - startMs) / 1000;

      if (elapsed >= revealTime && !revealTriggered) {
        revealTriggered = true;
        setPhase('reveal');
      }

      // Dramatic camera choreography
      const buildT = Math.min(1, elapsed / revealTime);
      const revealElapsed = Math.max(0, elapsed - revealTime);

      if (elapsed < revealTime) {
        // Spiraling anticipation zoom-in
        const spiralAngle = (1 - buildT) * (font.cutsceneArchetype === 'wingdings' ? 3.2 : 1.8);
        const dist = THREE.MathUtils.lerp(16, 7.6, buildT * buildT);
        camera.position.set(
          Math.sin(spiralAngle) * dist,
          THREE.MathUtils.lerp(3.5, 0.4, buildT),
          Math.cos(spiralAngle) * dist
        );
        camera.lookAt(0, 0, 0);

        // Plate charges up and rotates into place
        const s = THREE.MathUtils.lerp(0.18, 0.92, buildT * buildT);
        plateAssembly.scale.setScalar(s);
        plateAssembly.rotation.y = (1 - buildT) * Math.PI * 3.5;
        plateAssembly.rotation.x = Math.sin(elapsed * 5) * 0.25 * (1 - buildT);
      } else {
        // Reveal impact & camera trauma shake decaying cleanly
        const shake = Math.max(0, 1 - revealElapsed * 1.4);
        const shakeAmp = (font.cutsceneArchetype === 'wingdings' ? 0.55 : 0.26) * shake * shake;
        const sway = Math.sin(revealElapsed * 0.8) * 1.4;
        camera.position.set(
          sway + (Math.random() - 0.5) * shakeAmp,
          0.2 + Math.cos(revealElapsed * 0.6) * 0.45 + (Math.random() - 0.5) * shakeAmp,
          THREE.MathUtils.lerp(6.8, 8.6, Math.min(1, revealElapsed / 2.2))
        );
        camera.lookAt(0, 0, 0);

        // Hero plate bursts to full scale and hovers majestically
        const pop = 1 + Math.exp(-revealElapsed * 5.5) * 0.3;
        plateAssembly.scale.setScalar(pop);
        plateAssembly.rotation.y = Math.sin(revealElapsed * 0.9) * 0.22;
        plateAssembly.rotation.x = Math.cos(revealElapsed * 0.7) * 0.08;

        // Shockwave expansion
        const swT = Math.min(1, revealElapsed / 1.1);
        shockwave.scale.setScalar(1 + swT * 18);
        shockwaveMat.opacity = (1 - swT) * 0.85;
      }

      // Spin orbital rings uniquely per font seed
      orbitingRings.forEach((ring, i) => {
        const dir = i % 2 === 0 ? 1 : -1;
        const speedBoost = elapsed < revealTime ? 2.4 : 0.85;
        ring.rotation.x += 0.012 * (i + 1) * dir * speedBoost;
        ring.rotation.y += 0.016 * (i + 0.7) * speedBoost;
      });

      // Orbit crystal spires
      shardMeshes.forEach((shard, i) => {
        const angle = elapsed * 0.7 + (Math.PI * 2 * i) / shardMeshes.length;
        const dist = (elapsed < revealTime ? 6.2 - buildT * 2.2 : 4.8) + Math.sin(elapsed * 2 + i) * 0.35;
        shard.position.x = Math.cos(angle) * dist;
        shard.position.y = Math.sin(angle) * dist * 0.65;
        shard.rotation.z = elapsed * 1.4;
      });

      if (tesseractOuter) {
        tesseractOuter.rotation.x = elapsed * 0.65;
        tesseractOuter.rotation.y = elapsed * 0.95;
        tesseractOuter.rotation.z = elapsed * 0.4;
      }

      if (wingdingSlabs.length > 0) {
        wingdingSlabs.forEach((slab, idx) => {
          const angle = elapsed * 0.85 + (Math.PI * 2 * idx) / wingdingSlabs.length;
          const rX = elapsed < revealTime ? THREE.MathUtils.lerp(9.5, 4.8, buildT) : 5.6;
          const rY = elapsed < revealTime ? THREE.MathUtils.lerp(6.5, 3.2, buildT) : 3.6;
          slab.position.set(Math.cos(angle) * rX, Math.sin(angle) * rY, Math.sin(angle * 2) * 1.5 - 1.2);
          slab.rotation.y = elapsed * 1.5 + idx;
        });
      }

      // Update instanced particles without allocating vectors
      for (let i = 0; i < particleCount; i++) {
        const pd = pData[i];
        const a = pd.angle + elapsed * pd.speed;
        const rad = elapsed < revealTime ? pd.radius * (1.2 - buildT * 0.35) : pd.radius;
        _dummy.position.set(Math.cos(a) * rad, pd.y + Math.sin(elapsed + i) * 0.4, Math.sin(a) * rad);
        _dummy.rotation.set(elapsed + i, elapsed * 0.7, 0);
        _dummy.scale.setScalar(pd.scale);
        _dummy.updateMatrix();
        instancedParticles.setMatrixAt(i, _dummy.matrix);
      }
      instancedParticles.instanceMatrix.needsUpdate = true;

      renderer.render(scene, camera);

      if (elapsed >= totalDuration) {
        onCompleteRef.current();
        return;
      }

      if (isSoftwareGl) {
        afterDraw(tick);
      } else {
        frameId = requestAnimationFrame(tick);
      }
    };

    tick();

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      window.removeEventListener('resize', handleResize);
      geometries.forEach((g) => g.dispose());
      materials.forEach((m) => m.dispose());
      textures.forEach((t) => t.dispose());
      envTex.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === mount) {
        mount.removeChild(renderer.domElement);
      }
    };
  }, [font]);

  const titleDisplay = font.isSymbolFont ? `${toWingdingsGlyphs(font.name)} (${font.name})` : font.name;

  return (
    <div
      data-testid="cutscene-3d-overlay"
      className="fixed inset-0 z-50 bg-[#05040A] overflow-hidden"
    >
      {/* Dedicated isolated mount div for WebGL canvas */}
      <div ref={mountRef} className="w-full h-full" />

      {/* Semantic DOM reveal captions over the 3D scene with measured contrast scrims */}
      <div className="fixed inset-0 pointer-events-none flex flex-col justify-between">
        <div
          className="flex items-start justify-between p-6 md:p-8"
          style={{
            background: 'linear-gradient(to bottom, rgba(5,4,10,0.8) 0%, rgba(5,4,10,0) 100%)',
          }}
        >
          <div className="text-xs font-mono-num tracking-widest uppercase text-white/90 px-2.5 py-1 bg-black/55 rounded border border-white/15">
            {font.tier} Cutscene · {font.category}
          </div>
          <button
            type="button"
            onClick={onComplete}
            className="pointer-events-auto px-4 py-2 text-xs font-semibold uppercase tracking-wider text-white bg-black/80 border border-white/25 rounded-md hover:bg-white hover:text-black transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Skip Cutscene
          </button>
        </div>

        <div
          className={`flex flex-col items-center text-center px-6 pb-8 pt-16 transition-all duration-500 ${
            phase === 'reveal' ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-4'
          }`}
          style={{
            background:
              'linear-gradient(to top, rgba(5,4,10,0.92) 0%, rgba(5,4,10,0.62) 55%, rgba(5,4,10,0) 100%)',
          }}
        >
          <div
            className="text-3xl md:text-5xl font-bold text-white drop-shadow-lg"
            style={{
              fontFamily: font.family,
              fontStyle: font.fontStyle ?? 'normal',
              letterSpacing: font.letterSpacing ?? 'normal',
              textShadow: `0 0 28px ${font.accentColor}`,
            }}
          >
            {titleDisplay}
          </div>
          <div
            className="mt-2 text-base md:text-lg font-mono-num font-bold"
            style={{ color: font.secondaryColor }}
          >
            {formatRarity(font.rarity)}
          </div>
          <p className="mt-1.5 text-xs md:text-sm text-white/75 max-w-xl">
            {font.tagline}
          </p>
        </div>
      </div>
    </div>
  );
};
