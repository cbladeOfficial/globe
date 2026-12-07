import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { computeGlobeLayout } from '../shared/tileLayout';
import type { GlobeConfig, TileItem } from '../shared/types';
import { createStructuralTileTexture, createTileTexture } from './tileTexture';

interface GlobeCanvasProps {
  config: GlobeConfig;
  diameter: number;
  slidePulse: number;
  resetRotationPulse: number;
  onHoverTile: (tile: TileItem | null, screenPos?: { x: number; y: number }) => void;
  onLaunchTile: (tile: TileItem) => void;
  onOpenContextMenu: (screenX: number, screenY: number, hoveredTileId: string | null) => void;
  onPointerInsideSphere: (inside: boolean) => void;
}

const INITIAL_EULER = new THREE.Euler(0.08, 0, 0);
const INITIAL_QUAT = new THREE.Quaternion().setFromEuler(INITIAL_EULER);

/**
 * Generates a curved 3D spherical patch centered at theta = 0 with extruded beveled walls.
 * Reused across all columns of the same latitude ring via mesh.rotation.y for fast startup.
 */
function createCurvedTileGeometry(
  phiCenter: number,
  thetaSpan: number,
  phiSpan: number,
  rInner: number,
  rOuter: number,
  segU = 6,
  segV = 6
): THREE.BufferGeometry {
  const positions: number[] = [];
  const normals: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  const thetaMin = -thetaSpan * 0.5;
  const phiMin = phiCenter - phiSpan * 0.5;

  const toCartesian = (theta: number, phi: number, r: number): THREE.Vector3 => {
    const cosPhi = Math.cos(phi);
    return new THREE.Vector3(
      r * cosPhi * Math.sin(theta),
      r * Math.sin(phi),
      r * cosPhi * Math.cos(theta)
    );
  };

  for (let v = 0; v <= segV; v++) {
    const tv = v / segV;
    const phi = phiMin + tv * phiSpan;
    for (let u = 0; u <= segU; u++) {
      const tu = u / segU;
      const theta = thetaMin + tu * thetaSpan;
      const p = toCartesian(theta, phi, rOuter);
      const n = p.clone().normalize();
      positions.push(p.x, p.y, p.z);
      normals.push(n.x, n.y, n.z);
      uvs.push(tu, tv);
    }
  }

  const rowStride = segU + 1;
  for (let v = 0; v < segV; v++) {
    for (let u = 0; u < segU; u++) {
      const a = v * rowStride + u;
      const b = a + 1;
      const c = (v + 1) * rowStride + u;
      const d = c + 1;
      indices.push(a, b, d);
      indices.push(a, d, c);
    }
  }

  const appendSideStrip = (pointsOuter: THREE.Vector3[], pointsInner: THREE.Vector3[]) => {
    const baseIndex = positions.length / 3;
    for (let i = 0; i < pointsOuter.length; i++) {
      const po = pointsOuter[i];
      const pi = pointsInner[i];
      positions.push(po.x, po.y, po.z);
      positions.push(pi.x, pi.y, pi.z);

      const tangent =
        i < pointsOuter.length - 1
          ? pointsOuter[i + 1].clone().sub(po)
          : po.clone().sub(pointsOuter[i - 1]);
      const radial = po.clone().normalize();
      const sideNormal = tangent.cross(radial).normalize();
      normals.push(sideNormal.x, sideNormal.y, sideNormal.z);
      normals.push(sideNormal.x, sideNormal.y, sideNormal.z);
      uvs.push(0, 0, 0, 0);
    }
    for (let i = 0; i < pointsOuter.length - 1; i++) {
      const o0 = baseIndex + i * 2;
      const i0 = o0 + 1;
      const o1 = o0 + 2;
      const i1 = o0 + 3;
      indices.push(o0, i0, i1);
      indices.push(o0, i1, o1);
    }
  };

  const bottomOuter: THREE.Vector3[] = [];
  const bottomInner: THREE.Vector3[] = [];
  const topOuter: THREE.Vector3[] = [];
  const topInner: THREE.Vector3[] = [];
  for (let u = 0; u <= segU; u++) {
    const theta = thetaMin + (u / segU) * thetaSpan;
    bottomOuter.push(toCartesian(theta, phiMin, rOuter));
    bottomInner.push(toCartesian(theta, phiMin, rInner));
    topOuter.push(toCartesian(theta, phiMin + phiSpan, rOuter));
    topInner.push(toCartesian(theta, phiMin + phiSpan, rInner));
  }
  appendSideStrip(bottomOuter.reverse(), bottomInner.reverse());
  appendSideStrip(topOuter, topInner);

  const leftOuter: THREE.Vector3[] = [];
  const leftInner: THREE.Vector3[] = [];
  const rightOuter: THREE.Vector3[] = [];
  const rightInner: THREE.Vector3[] = [];
  for (let v = 0; v <= segV; v++) {
    const phi = phiMin + (v / segV) * phiSpan;
    leftOuter.push(toCartesian(thetaMin, phi, rOuter));
    leftInner.push(toCartesian(thetaMin, phi, rInner));
    rightOuter.push(toCartesian(thetaMin + thetaSpan, phi, rOuter));
    rightInner.push(toCartesian(thetaMin + thetaSpan, phi, rInner));
  }
  appendSideStrip(leftOuter, leftInner);
  appendSideStrip(rightOuter.reverse(), rightInner.reverse());

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  return geo;
}

export const GlobeCanvas: React.FC<GlobeCanvasProps> = ({
  config,
  diameter,
  slidePulse,
  resetRotationPulse,
  onHoverTile,
  onLaunchTile,
  onOpenContextMenu,
  onPointerInsideSphere,
}) => {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const configRef = useRef(config);
  configRef.current = config;

  const callbacksRef = useRef({
    onHoverTile,
    onLaunchTile,
    onOpenContextMenu,
    onPointerInsideSphere,
  });
  callbacksRef.current = {
    onHoverTile,
    onLaunchTile,
    onOpenContextMenu,
    onPointerInsideSphere,
  };

  const sceneStateRef = useRef<{
    globeGroup: THREE.Group;
    tileMeshes: THREE.Mesh[];
    tileMeta: Map<THREE.Object3D, TileItem | null>;
    hoveredMesh: THREE.Mesh | null;
    spinVelocity: { x: number; y: number };
    resettingRotation: boolean;
    keyLight: THREE.DirectionalLight;
    rimLightA: THREE.DirectionalLight;
    rimLightB: THREE.DirectionalLight;
    ambientLight: THREE.AmbientLight;
    hemiLight: THREE.HemisphereLight;
    targetLighting: GlobeConfig['lighting'];
    rebuildTiles: (cfg: GlobeConfig) => void;
    renderer: THREE.WebGLRenderer;
    camera: THREE.PerspectiveCamera;
  } | null>(null);

  useEffect(() => {
    const container = hostRef.current;
    if (!container) return;

    const renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: true,
      powerPreference: 'high-performance',
    });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(diameter, diameter);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.06;
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(34, 1, 0.1, 30);
    camera.position.set(0, 0, 4.15);

    const ambientLight = new THREE.AmbientLight('#ffffff', configRef.current.lighting.ambientIntensity);
    const hemiLight = new THREE.HemisphereLight('#d4e4f7', '#0a0c10', 0.34);
    const keyLight = new THREE.DirectionalLight(
      configRef.current.lighting.lightColor,
      configRef.current.lighting.intensity
    );
    const rimLightA = new THREE.DirectionalLight(
      configRef.current.lighting.rimColor,
      configRef.current.lighting.rimIntensity
    );
    const rimLightB = new THREE.DirectionalLight(configRef.current.lighting.lightColor, 0);

    scene.add(ambientLight, hemiLight, keyLight, rimLightA, rimLightB);

    const globeGroup = new THREE.Group();
    scene.add(globeGroup);

    // Dark recessed sphere core
    const coreGeo = new THREE.SphereGeometry(0.958, 32, 24);
    const coreMat = new THREE.MeshStandardMaterial({
      color: configRef.current.appearance?.coreColor || '#0C0E13',
      roughness: 0.72,
      metalness: 0.2,
    });
    const coreMesh = new THREE.Mesh(coreGeo, coreMat);
    globeGroup.add(coreMesh);

    const capRingGeo = new THREE.RingGeometry(0.18, 0.21, 28);
    const capRingMat = new THREE.MeshStandardMaterial({
      color: '#2a2f3b',
      roughness: 0.38,
      metalness: 0.65,
      side: THREE.DoubleSide,
    });
    const northRing = new THREE.Mesh(capRingGeo, capRingMat);
    northRing.position.set(0, 0.96, 0);
    northRing.rotation.x = Math.PI / 2;
    const southRing = northRing.clone();
    southRing.position.set(0, -0.96, 0);
    globeGroup.add(northRing, southRing);

    const tilesContainer = new THREE.Group();
    globeGroup.add(tilesContainer);

    const tileMeta = new Map<THREE.Object3D, TileItem | null>();
    let tileMeshes: THREE.Mesh[] = [];
    let uniqueGeos = new Set<THREE.BufferGeometry>();
    let structuralTexture = createStructuralTileTexture(configRef.current.appearance);
    const sharedStructuralMat = new THREE.MeshStandardMaterial({
      map: structuralTexture,
      roughness: 0.56,
      metalness: 0.22,
    });

    const applyAppearanceToMaterials = (cfg: GlobeConfig) => {
      const app = cfg.appearance;
      coreMat.color.set(app?.coreColor || '#0C0E13');
      const finish = app?.emptyTileFinish || 'satin';
      if (finish === 'matte') {
        sharedStructuralMat.roughness = 0.88;
        sharedStructuralMat.metalness = 0.08;
      } else if (finish === 'gloss') {
        sharedStructuralMat.roughness = 0.20;
        sharedStructuralMat.metalness = 0.14;
      } else if (finish === 'metallic') {
        sharedStructuralMat.roughness = 0.34;
        sharedStructuralMat.metalness = 0.72;
      } else {
        sharedStructuralMat.roughness = 0.56;
        sharedStructuralMat.metalness = 0.22;
      }
      sharedStructuralMat.needsUpdate = true;
    };

    const rebuildTiles = (cfg: GlobeConfig) => {
      for (const mesh of tileMeshes) {
        tilesContainer.remove(mesh);
        const mat = mesh.material as THREE.MeshStandardMaterial;
        if (mat !== sharedStructuralMat) {
          if (mat.map && mat.map !== structuralTexture) {
            mat.map.dispose();
          }
          mat.dispose();
        }
      }
      uniqueGeos.forEach((g) => g.dispose());
      uniqueGeos.clear();
      tileMeshes = [];
      tileMeta.clear();

      const nextStructural = createStructuralTileTexture(cfg.appearance);
      structuralTexture.dispose();
      structuralTexture = nextStructural;
      sharedStructuralMat.map = structuralTexture;
      applyAppearanceToMaterials(cfg);

      const layout = computeGlobeLayout(
        cfg.tiles,
        cfg.layoutMode,
        cfg.appearance?.tileGap ?? 0.09
      );
      const geoCache = new Map<string, THREE.BufferGeometry>();

      for (const slot of layout.slots) {
        const isUserTile = slot.tile !== null;
        const rInner = 0.958;
        const rOuter = isUserTile ? 1.01 : 0.985;
        const geoKey = `${slot.row}:${isUserTile ? 'u' : 's'}:${slot.thetaSpan.toFixed(4)}:${slot.phiSpan.toFixed(4)}`;

        let geo = geoCache.get(geoKey);
        if (!geo) {
          geo = createCurvedTileGeometry(
            slot.phiCenter,
            slot.thetaSpan,
            slot.phiSpan,
            rInner,
            rOuter,
            isUserTile ? 5 : 3,
            isUserTile ? 5 : 3
          );
          geoCache.set(geoKey, geo);
          uniqueGeos.add(geo);
        }

        const mat = isUserTile
          ? new THREE.MeshStandardMaterial({
              map: createTileTexture(slot.tile!, slot.surfaceAspect),
              roughness: 0.34,
              metalness: 0.08,
            })
          : sharedStructuralMat;

        const mesh = new THREE.Mesh(geo, mat);
        mesh.rotation.y = slot.thetaCenter;
        mesh.userData = {
          baseScale: 1,
          targetScale: 1,
          isUserTile,
        };
        tilesContainer.add(mesh);
        tileMeshes.push(mesh);
        tileMeta.set(mesh, slot.tile);
      }

      if (sceneStateRef.current) {
        sceneStateRef.current.tileMeshes = tileMeshes;
      }
    };

    const state = {
      globeGroup,
      tileMeshes,
      tileMeta,
      hoveredMesh: null as THREE.Mesh | null,
      spinVelocity: { x: 0, y: 0 },
      resettingRotation: false,
      keyLight,
      rimLightA,
      rimLightB,
      ambientLight,
      hemiLight,
      targetLighting: configRef.current.lighting,
      rebuildTiles,
      renderer,
      camera,
    };
    sceneStateRef.current = state;

    rebuildTiles(configRef.current);
    globeGroup.quaternion.copy(INITIAL_QUAT);

    if (typeof document !== 'undefined' && document.fonts?.ready) {
      void document.fonts.ready.then(() => {
        if (sceneStateRef.current === state && configRef.current.tiles.some((t) => t.iconMode === 'text')) {
          rebuildTiles(configRef.current);
        }
      });
    }

    const raycaster = new THREE.Raycaster();
    const pointerNDC = new THREE.Vector2();

    let isLeftDown = false;
    let isRightDown = false;
    let isAltRightRotating = false;
    let leftMovedDist = 0;
    let rightMovedDist = 0;
    let isWindowDragging = false;
    let lastClient = { x: 0, y: 0 };
    let downClient = { x: 0, y: 0 };
    let pressedTile: TileItem | null = null;
    let hoveredTileId: string | null = null;
    let lastContextOpenAt = 0;

    const getRayHit = (clientX: number, clientY: number): THREE.Mesh | null => {
      const rect = renderer.domElement.getBoundingClientRect();
      pointerNDC.x = ((clientX - rect.left) / rect.width) * 2 - 1;
      pointerNDC.y = -((clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointerNDC, camera);
      const hits = raycaster.intersectObjects(state.tileMeshes, false);
      if (hits.length === 0) return null;
      return hits[0].object as THREE.Mesh;
    };

    const isInsideSphere = (clientX: number, clientY: number): boolean => {
      const rect = renderer.domElement.getBoundingClientRect();
      const cx = rect.left + rect.width / 2;
      const cy = rect.top + rect.height / 2;
      const dist = Math.hypot(clientX - cx, clientY - cy);
      return dist <= rect.width * 0.46;
    };

    const onPointerDown = (e: PointerEvent) => {
      if (e.button === 0) {
        isLeftDown = true;
        state.resettingRotation = false;
        leftMovedDist = 0;
        lastClient = { x: e.clientX, y: e.clientY };
        downClient = { x: e.clientX, y: e.clientY };
        const hit = getRayHit(e.clientX, e.clientY);
        pressedTile = hit ? tileMeta.get(hit) ?? null : null;
        renderer.domElement.setPointerCapture(e.pointerId);
      } else if (e.button === 2) {
        isRightDown = true;
        isAltRightRotating = e.altKey;
        rightMovedDist = 0;
        isWindowDragging = false;
        lastClient = { x: e.clientX, y: e.clientY };
        downClient = { x: e.clientX, y: e.clientY };
        if (isAltRightRotating) {
          state.resettingRotation = false;
        }
        renderer.domElement.setPointerCapture(e.pointerId);
      }
    };

    const onPointerMove = (e: PointerEvent) => {
      const inside = isInsideSphere(e.clientX, e.clientY) || isLeftDown || isRightDown;
      callbacksRef.current.onPointerInsideSphere(inside);

      if (isLeftDown) {
        const dx = e.clientX - lastClient.x;
        const dy = e.clientY - lastClient.y;
        leftMovedDist = Math.hypot(e.clientX - downClient.x, e.clientY - downClient.y);
        lastClient = { x: e.clientX, y: e.clientY };

        const sensitivity = 0.0082;
        const qYaw = new THREE.Quaternion().setFromAxisAngle(
          new THREE.Vector3(0, 1, 0),
          dx * sensitivity
        );
        const qPitch = new THREE.Quaternion().setFromAxisAngle(
          new THREE.Vector3(1, 0, 0),
          dy * sensitivity
        );

        globeGroup.quaternion.premultiply(qYaw);
        globeGroup.quaternion.premultiply(qPitch);
        globeGroup.quaternion.normalize();

        state.spinVelocity.x = dy * sensitivity * 0.85;
        state.spinVelocity.y = dx * sensitivity * 0.85;
        return;
      }

      if (isRightDown) {
        rightMovedDist = Math.hypot(e.clientX - downClient.x, e.clientY - downClient.y);
        if (isAltRightRotating || (!isWindowDragging && e.altKey)) {
          isAltRightRotating = true;
          state.resettingRotation = false;
          const dx = e.clientX - lastClient.x;
          lastClient = { x: e.clientX, y: e.clientY };
          const sensitivity = 0.0095;
          const qYaw = new THREE.Quaternion().setFromAxisAngle(
            new THREE.Vector3(0, 1, 0),
            dx * sensitivity
          );
          globeGroup.quaternion.premultiply(qYaw).normalize();
          state.spinVelocity.x = 0;
          state.spinVelocity.y = dx * sensitivity * 0.85;
          return;
        }
        if (!isWindowDragging && rightMovedDist >= 4 && !configRef.current.lockPosition) {
          isWindowDragging = true;
          window.globeAPI?.startWindowDrag();
        }
        return;
      }

      const hit = inside ? getRayHit(e.clientX, e.clientY) : null;
      const tile = hit ? tileMeta.get(hit) ?? null : null;

      if (state.hoveredMesh && state.hoveredMesh !== hit) {
        state.hoveredMesh.userData.targetScale = 1;
      }
      if (hit && tile) {
        hit.userData.targetScale = 1.028;
        state.hoveredMesh = hit;
        hoveredTileId = tile.id;
        renderer.domElement.style.cursor = 'pointer';
        callbacksRef.current.onHoverTile(tile, { x: e.clientX, y: e.clientY });
      } else {
        state.hoveredMesh = null;
        hoveredTileId = null;
        renderer.domElement.style.cursor = inside ? 'grab' : 'default';
        callbacksRef.current.onHoverTile(null);
      }
    };

    const onPointerUp = (e: PointerEvent) => {
      if (e.button === 0 && isLeftDown) {
        isLeftDown = false;
        if (renderer.domElement.hasPointerCapture(e.pointerId)) {
          renderer.domElement.releasePointerCapture(e.pointerId);
        }
        if (leftMovedDist < 5 && pressedTile && !configRef.current.launchOnDoubleClick) {
          if (state.hoveredMesh) {
            state.hoveredMesh.scale.setScalar(0.95);
          }
          callbacksRef.current.onLaunchTile(pressedTile);
        }
        pressedTile = null;
      } else if (e.button === 2 && isRightDown) {
        isRightDown = false;
        if (renderer.domElement.hasPointerCapture(e.pointerId)) {
          renderer.domElement.releasePointerCapture(e.pointerId);
        }
        if (isAltRightRotating) {
          isAltRightRotating = false;
        } else if (isWindowDragging) {
          isWindowDragging = false;
          window.globeAPI?.endWindowDrag();
        } else if (rightMovedDist < 5) {
          const now = performance.now();
          if (now - lastContextOpenAt > 360) {
            lastContextOpenAt = now;
            callbacksRef.current.onOpenContextMenu(e.screenX, e.screenY, hoveredTileId);
          }
        }
      }
    };

    const resetPointerState = () => {
      isLeftDown = false;
      isRightDown = false;
      isAltRightRotating = false;
      if (isWindowDragging) {
        isWindowDragging = false;
        window.globeAPI?.endWindowDrag();
      }
      pressedTile = null;
    };

    const onContextMenu = (e: MouseEvent) => {
      e.preventDefault();
    };

    const onPointerLeave = () => {
      if (!isLeftDown && !isRightDown) {
        callbacksRef.current.onPointerInsideSphere(false);
        callbacksRef.current.onHoverTile(null);
        if (state.hoveredMesh) {
          state.hoveredMesh.userData.targetScale = 1;
          state.hoveredMesh = null;
        }
      }
    };

    const onDoubleClick = (e: MouseEvent) => {
      if (!configRef.current.launchOnDoubleClick) return;
      const hit = getRayHit(e.clientX, e.clientY);
      const tile = hit ? tileMeta.get(hit) ?? null : null;
      if (tile && hit) {
        hit.scale.setScalar(0.95);
        callbacksRef.current.onLaunchTile(tile);
      }
    };

    const onWheel = (e: WheelEvent) => {
      if (configRef.current.scrollToSpin === false) return;
      e.preventDefault();
      state.resettingRotation = false;
      const delta = (Math.abs(e.deltaY) >= Math.abs(e.deltaX) ? e.deltaY : e.deltaX) * 0.00075;
      if (e.shiftKey) {
        state.spinVelocity.x += delta;
      } else {
        state.spinVelocity.y += delta;
      }
    };

    const dom = renderer.domElement;
    dom.addEventListener('pointerdown', onPointerDown);
    dom.addEventListener('dblclick', onDoubleClick);
    dom.addEventListener('wheel', onWheel, { passive: false });
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    window.addEventListener('pointercancel', resetPointerState);
    window.addEventListener('blur', resetPointerState);
    dom.addEventListener('contextmenu', onContextMenu);
    dom.addEventListener('pointerleave', onPointerLeave);

    let rafId = 0;
    let lastTime = performance.now();

    const animate = (now: number) => {
      rafId = requestAnimationFrame(animate);
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;

      if (state.resettingRotation) {
        globeGroup.quaternion.slerp(INITIAL_QUAT, Math.min(1, dt * 11));
        if (globeGroup.quaternion.angleTo(INITIAL_QUAT) < 0.002) {
          globeGroup.quaternion.copy(INITIAL_QUAT);
          state.resettingRotation = false;
        }
      } else if (!isLeftDown) {
        if (Math.abs(state.spinVelocity.x) > 0.0001 || Math.abs(state.spinVelocity.y) > 0.0001) {
          const qY = new THREE.Quaternion().setFromAxisAngle(
            new THREE.Vector3(0, 1, 0),
            state.spinVelocity.y
          );
          const qX = new THREE.Quaternion().setFromAxisAngle(
            new THREE.Vector3(1, 0, 0),
            state.spinVelocity.x
          );
          globeGroup.quaternion.premultiply(qY).premultiply(qX).normalize();
          const damping = Math.pow(0.04, dt);
          state.spinVelocity.x *= damping;
          state.spinVelocity.y *= damping;
        } else if (configRef.current.idleSpinSpeed > 0 && !state.hoveredMesh) {
          const dir = configRef.current.idleSpinDirection ?? 1;
          const pitch = configRef.current.idleSpinPitch ?? 0;
          const speed = configRef.current.idleSpinSpeed;
          const qIdleYaw = new THREE.Quaternion().setFromAxisAngle(
            new THREE.Vector3(0, 1, 0),
            speed * dir * dt * 0.65
          );
          globeGroup.quaternion.premultiply(qIdleYaw);
          if (Math.abs(pitch) > 0.001) {
            const qIdlePitch = new THREE.Quaternion().setFromAxisAngle(
              new THREE.Vector3(1, 0, 0),
              speed * pitch * dt * 0.65
            );
            globeGroup.quaternion.premultiply(qIdlePitch);
          }
          globeGroup.quaternion.normalize();
        }
      }

      for (const mesh of state.tileMeshes) {
        const target = (mesh.userData.targetScale as number) || 1;
        const curr = mesh.scale.x;
        if (Math.abs(target - curr) > 0.0005) {
          const next = curr + (target - curr) * Math.min(1, dt * 16);
          mesh.scale.setScalar(next);
        }
      }

      const lightCfg = state.targetLighting;
      const az = (lightCfg.azimuth * Math.PI) / 180;
      const el = (lightCfg.elevation * Math.PI) / 180;
      const radius = 5.5;
      const targetPos = new THREE.Vector3(
        radius * Math.cos(el) * Math.sin(az),
        radius * Math.sin(el),
        radius * Math.cos(el) * Math.cos(az)
      );
      keyLight.position.lerp(targetPos, Math.min(1, dt * 10));
      keyLight.intensity += (lightCfg.intensity - keyLight.intensity) * Math.min(1, dt * 10);
      keyLight.color.lerp(new THREE.Color(lightCfg.lightColor), Math.min(1, dt * 10));

      ambientLight.intensity +=
        (lightCfg.ambientIntensity - ambientLight.intensity) * Math.min(1, dt * 10);

      if (lightCfg.preset === 'dual-sides') {
        rimLightA.position.lerp(new THREE.Vector3(-5.2, 0.3, -1.2), Math.min(1, dt * 10));
        rimLightB.position.lerp(new THREE.Vector3(5.2, 0.3, -1.2), Math.min(1, dt * 10));
        rimLightA.intensity += (lightCfg.rimIntensity - rimLightA.intensity) * Math.min(1, dt * 10);
        rimLightB.intensity += (lightCfg.rimIntensity - rimLightB.intensity) * Math.min(1, dt * 10);
        rimLightA.color.lerp(new THREE.Color(lightCfg.rimColor), Math.min(1, dt * 10));
        rimLightB.color.lerp(new THREE.Color(lightCfg.lightColor), Math.min(1, dt * 10));
      } else {
        const oppositeSide = new THREE.Vector3(-targetPos.x * 0.9, targetPos.y * 0.35 + 1.1, -1.6);
        rimLightA.position.lerp(oppositeSide, Math.min(1, dt * 10));
        rimLightA.intensity += (lightCfg.rimIntensity - rimLightA.intensity) * Math.min(1, dt * 10);
        rimLightA.color.lerp(new THREE.Color(lightCfg.rimColor), Math.min(1, dt * 10));
        rimLightB.intensity += (0 - rimLightB.intensity) * Math.min(1, dt * 10);
      }

      renderer.render(scene, camera);
    };
    rafId = requestAnimationFrame(animate);

    return () => {
      cancelAnimationFrame(rafId);
      dom.removeEventListener('pointerdown', onPointerDown);
      dom.removeEventListener('dblclick', onDoubleClick);
      dom.removeEventListener('wheel', onWheel);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('pointercancel', resetPointerState);
      window.removeEventListener('blur', resetPointerState);
      dom.removeEventListener('contextmenu', onContextMenu);
      dom.removeEventListener('pointerleave', onPointerLeave);

      for (const mesh of state.tileMeshes) {
        const mat = mesh.material as THREE.MeshStandardMaterial;
        if (mat !== sharedStructuralMat) {
          if (mat.map && mat.map !== structuralTexture) mat.map.dispose();
          mat.dispose();
        }
      }
      uniqueGeos.forEach((g) => g.dispose());
      sharedStructuralMat.dispose();
      structuralTexture.dispose();
      coreGeo.dispose();
      coreMat.dispose();
      capRingGeo.dispose();
      capRingMat.dispose();
      renderer.dispose();
      if (dom.parentNode === container) {
        container.removeChild(dom);
      }
      sceneStateRef.current = null;
    };
  }, []);

  useEffect(() => {
    const state = sceneStateRef.current;
    if (!state) return;
    state.renderer.setSize(diameter, diameter);
  }, [diameter]);

  useEffect(() => {
    const state = sceneStateRef.current;
    if (!state) return;
    state.targetLighting = config.lighting;
  }, [config.lighting]);

  const tilesKey = JSON.stringify({
    tiles: config.tiles,
    layoutMode: config.layoutMode,
    appearance: config.appearance,
  });
  useEffect(() => {
    const state = sceneStateRef.current;
    if (!state) return;
    state.rebuildTiles(configRef.current);
  }, [tilesKey]);

  useEffect(() => {
    if (slidePulse <= 0) return;
    const state = sceneStateRef.current;
    if (!state) return;
    state.spinVelocity = { x: 0, y: 0 };
  }, [slidePulse]);

  useEffect(() => {
    if (resetRotationPulse <= 0) return;
    const state = sceneStateRef.current;
    if (!state) return;
    state.spinVelocity = { x: 0, y: 0 };
    state.resettingRotation = true;
  }, [resetRotationPulse]);

  return <div ref={hostRef} className="globe-canvas-host" style={{ width: diameter, height: diameter }} />;
};
