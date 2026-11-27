import { useEffect, useRef } from "react";
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import type { Board, Player } from "../game/logic";
import type { Theme } from "../game/themes";

interface Props {
  board: Board;
  winningLine: number[] | null;
  currentPlayer: Player;
  lastMove: number | null;
  theme: Theme;
  interactive: boolean;
  autoRotate: boolean;
  resetSignal: number;
  onTileClick: (index: number) => void;
}

const TILE_SPACING = 2.05;

function tilePos(index: number) {
  const row = Math.floor(index / 3);
  const col = index % 3;
  return { x: (col - 1) * TILE_SPACING, z: (row - 1) * TILE_SPACING };
}

function easeOutBounce(t: number): number {
  const n1 = 7.5625;
  const d1 = 2.75;
  if (t < 1 / d1) return n1 * t * t;
  if (t < 2 / d1) return n1 * (t -= 1.5 / d1) * t + 0.75;
  if (t < 2.5 / d1) return n1 * (t -= 2.25 / d1) * t + 0.9375;
  return n1 * (t -= 2.625 / d1) * t + 0.984375;
}

function createXMesh(color: number, ghost = false): THREE.Group {
  const group = new THREE.Group();
  const mat = new THREE.MeshPhysicalMaterial({
    color,
    emissive: color,
    emissiveIntensity: ghost ? 0.15 : 0.32,
    roughness: 0.22,
    metalness: 0.08,
    clearcoat: 1,
    clearcoatRoughness: 0.25,
    transparent: ghost,
    opacity: ghost ? 0.45 : 1,
    depthWrite: !ghost,
  });
  const geo = new THREE.BoxGeometry(1.18, 0.34, 0.34);
  const a = new THREE.Mesh(geo, mat);
  a.rotation.y = Math.PI / 4;
  a.castShadow = true;
  const b = new THREE.Mesh(geo, mat);
  b.rotation.y = -Math.PI / 4;
  b.castShadow = true;
  group.add(a, b);
  group.userData.material = mat;
  return group;
}

function createOMesh(color: number, ghost = false): THREE.Group {
  const group = new THREE.Group();
  const mat = new THREE.MeshPhysicalMaterial({
    color,
    emissive: color,
    emissiveIntensity: ghost ? 0.15 : 0.32,
    roughness: 0.22,
    metalness: 0.08,
    clearcoat: 1,
    clearcoatRoughness: 0.25,
    transparent: ghost,
    opacity: ghost ? 0.45 : 1,
    depthWrite: !ghost,
  });
  const geo = new THREE.TorusGeometry(0.46, 0.18, 22, 44);
  const mesh = new THREE.Mesh(geo, mat);
  mesh.rotation.x = Math.PI / 2;
  mesh.castShadow = true;
  group.add(mesh);
  group.userData.material = mat;
  return group;
}

export default function TicTacToeCanvas({
  board,
  winningLine,
  currentPlayer,
  lastMove,
  theme,
  interactive,
  autoRotate,
  resetSignal,
  onTileClick,
}: Props) {
  const containerRef = useRef<HTMLDivElement>(null);
  const onTileClickRef = useRef(onTileClick);
  onTileClickRef.current = onTileClick;

  const stateRef = useRef<{
    scene: THREE.Scene;
    camera: THREE.PerspectiveCamera;
    renderer: THREE.WebGLRenderer;
    controls: OrbitControls;
    tiles: THREE.Mesh[];
    tileMats: THREE.MeshStandardMaterial[];
    baseMat: THREE.MeshStandardMaterial;
    groundMat: THREE.MeshStandardMaterial;
    edgeMats: THREE.MeshStandardMaterial[];
    pieces: Map<number, THREE.Group>;
    ghost: THREE.Group | null;
    ghostX: THREE.Group;
    ghostO: THREE.Group;
    winLine: THREE.Mesh;
    winMat: THREE.MeshStandardMaterial;
    particles: THREE.Points;
    particleData: { vel: Float32Array; life: number };
    dust: THREE.Points;
    lastRing: THREE.Mesh;
    ringMat: THREE.MeshBasicMaterial;
    pointX: THREE.PointLight;
    pointO: THREE.PointLight;
    hovered: number | null;
    boardGroup: THREE.Group;
    introT: number;
    cameraTargetPos: THREE.Vector3;
    camAnim: number; // 0 = idle, 1 = animating to target
  } | null>(null);

  // ---- Init scene once ----
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const scene = new THREE.Scene();
    scene.fog = new THREE.Fog(0x070714, 14, 30);

    const coarse = window.matchMedia("(pointer: coarse)").matches;
    const homePos = coarse ? new THREE.Vector3(4.3, 5.3, 5.8) : new THREE.Vector3(5.6, 6.2, 7.2);
    const camera = new THREE.PerspectiveCamera(coarse ? 48 : 42, container.clientWidth / container.clientHeight, 0.1, 100);
    camera.position.set(11, 11, 11);

    const renderer = new THREE.WebGLRenderer({ antialias: !coarse, alpha: true });
    renderer.setSize(container.clientWidth, container.clientHeight);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, coarse ? 1.5 : 2));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    container.appendChild(renderer.domElement);
    renderer.domElement.style.touchAction = "none";

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.06;
    controls.minDistance = 5;
    controls.maxDistance = 15;
    controls.maxPolarAngle = Math.PI * 0.46;
    controls.minPolarAngle = 0.15;
    controls.target.set(0, 0.3, 0);
    controls.autoRotateSpeed = 1.4;
    controls.rotateSpeed = coarse ? 0.85 : 1;
    controls.zoomSpeed = coarse ? 0.7 : 1;
    controls.enablePan = false;
    controls.touches = { ONE: THREE.TOUCH.ROTATE, TWO: THREE.TOUCH.DOLLY_PAN };

    // Lights
    scene.add(new THREE.AmbientLight(0xffffff, 0.55));
    const dir = new THREE.DirectionalLight(0xffffff, 2.2);
    dir.position.set(6, 12, 4);
    dir.castShadow = true;
    dir.shadow.mapSize.set(coarse ? 1024 : 2048, coarse ? 1024 : 2048);
    dir.shadow.camera.left = -8;
    dir.shadow.camera.right = 8;
    dir.shadow.camera.top = 8;
    dir.shadow.camera.bottom = -8;
    dir.shadow.bias = -0.0004;
    scene.add(dir);

    const pointX = new THREE.PointLight(0x22d3ee, 28, 22, 1.8);
    pointX.position.set(-5, 3.5, -5);
    scene.add(pointX);
    const pointO = new THREE.PointLight(0xf472b6, 28, 22, 1.8);
    pointO.position.set(5, 3.5, 5);
    scene.add(pointO);
    const rim = new THREE.DirectionalLight(0xffffff, 0.5);
    rim.position.set(-4, 6, -8);
    scene.add(rim);

    // Board group
    const boardGroup = new THREE.Group();
    scene.add(boardGroup);

    // Ground
    const groundMat = new THREE.MeshStandardMaterial({ color: 0x0a0a1a, roughness: 1, metalness: 0 });
    const ground = new THREE.Mesh(new THREE.CircleGeometry(16, 64), groundMat);
    ground.rotation.x = -Math.PI / 2;
    ground.position.y = -0.55;
    ground.receiveShadow = true;
    scene.add(ground);

    const grid = new THREE.PolarGridHelper(9, 12, 6, 64, 0x334155, 0x1e293b);
    grid.position.y = -0.54;
    (grid.material as THREE.Material).transparent = true;
    (grid.material as THREE.Material).opacity = 0.35;
    scene.add(grid);

    // Base platform
    const baseMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.35, metalness: 0.35 });
    const base = new THREE.Mesh(new THREE.BoxGeometry(6.6, 0.4, 6.6), baseMat);
    base.position.y = -0.2;
    base.receiveShadow = true;
    base.castShadow = true;
    boardGroup.add(base);

    // Glowing edge frame
    const edgeMats: THREE.MeshStandardMaterial[] = [];
    const edgeGeoLong = new THREE.BoxGeometry(6.7, 0.07, 0.07);
    const edgeGeoShort = new THREE.BoxGeometry(0.07, 0.07, 6.7);
    const mkEdge = (geo: THREE.BoxGeometry, x: number, z: number) => {
      const m = new THREE.MeshStandardMaterial({ color: 0x22d3ee, emissive: 0x22d3ee, emissiveIntensity: 1.4, roughness: 0.4 });
      edgeMats.push(m);
      const mesh = new THREE.Mesh(geo, m);
      mesh.position.set(x, 0.02, z);
      boardGroup.add(mesh);
    };
    mkEdge(edgeGeoLong, 0, -3.35);
    mkEdge(edgeGeoLong, 0, 3.35);
    mkEdge(edgeGeoShort, -3.35, 0);
    mkEdge(edgeGeoShort, 3.35, 0);

    // Tiles
    const tiles: THREE.Mesh[] = [];
    const tileMats: THREE.MeshStandardMaterial[] = [];
    const tileGeo = new THREE.BoxGeometry(1.78, 0.2, 1.78);
    for (let i = 0; i < 9; i++) {
      const mat = new THREE.MeshStandardMaterial({
        color: 0x1e293b,
        roughness: 0.32,
        metalness: 0.25,
        emissive: 0x000000,
        emissiveIntensity: 0,
      });
      tileMats.push(mat);
      const tile = new THREE.Mesh(tileGeo, mat);
      const { x, z } = tilePos(i);
      tile.position.set(x, 0.1, z);
      tile.castShadow = true;
      tile.receiveShadow = true;
      tile.userData.index = i;
      boardGroup.add(tile);
      tiles.push(tile);
    }

    // Ghost pieces
    const ghostX = createXMesh(0x22d3ee, true);
    const ghostO = createOMesh(0xf472b6, true);
    ghostX.visible = false;
    ghostO.visible = false;
    boardGroup.add(ghostX, ghostO);

    // Win line
    const winMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      emissive: 0xffffff,
      emissiveIntensity: 2,
      transparent: true,
      opacity: 0,
      roughness: 0.3,
    });
    const winLine = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, 1, 16), winMat);
    winLine.visible = false;
    boardGroup.add(winLine);

    // Last move ring
    const ringMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.85, side: THREE.DoubleSide });
    const lastRing = new THREE.Mesh(new THREE.RingGeometry(0.78, 0.88, 40), ringMat);
    lastRing.rotation.x = -Math.PI / 2;
    lastRing.position.y = 0.22;
    lastRing.visible = false;
    boardGroup.add(lastRing);

    // Win particles
    const pCount = 320;
    const pGeo = new THREE.BufferGeometry();
    const pPos = new Float32Array(pCount * 3);
    pGeo.setAttribute("position", new THREE.BufferAttribute(pPos, 3));
    const pMat = new THREE.PointsMaterial({ color: 0xffffff, size: 0.09, transparent: true, opacity: 0, depthWrite: false });
    const particles = new THREE.Points(pGeo, pMat);
    particles.visible = false;
    boardGroup.add(particles);
    const particleData = { vel: new Float32Array(pCount * 3), life: 0 };

    // Dust / stars
    const dustCount = 500;
    const dustGeo = new THREE.BufferGeometry();
    const dustPos = new Float32Array(dustCount * 3);
    for (let i = 0; i < dustCount; i++) {
      const r = 9 + Math.random() * 14;
      const theta = Math.random() * Math.PI * 2;
      const y = Math.random() * 9 - 0.5;
      dustPos[i * 3] = Math.cos(theta) * r;
      dustPos[i * 3 + 1] = y;
      dustPos[i * 3 + 2] = Math.sin(theta) * r;
    }
    dustGeo.setAttribute("position", new THREE.BufferAttribute(dustPos, 3));
    const dust = new THREE.Points(dustGeo, new THREE.PointsMaterial({ color: 0x94a3b8, size: 0.05, transparent: true, opacity: 0.55, depthWrite: false }));
    scene.add(dust);

    stateRef.current = {
      scene,
      camera,
      renderer,
      controls,
      tiles,
      tileMats,
      baseMat,
      groundMat,
      edgeMats,
      pieces: new Map(),
      ghost: null,
      ghostX,
      ghostO,
      winLine,
      winMat,
      particles,
      particleData,
      dust,
      lastRing,
      ringMat,
      pointX,
      pointO,
      hovered: null,
      boardGroup,
      introT: 0,
      cameraTargetPos: homePos.clone(),
      camAnim: 1,
    };

    // Raycasting
    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    let downX = 0;
    let downY = 0;

    const setPointer = (e: PointerEvent) => {
      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
    };

    const pickTile = (): number | null => {
      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObjects(tiles, false);
      return hits.length ? (hits[0].object.userData.index as number) : null;
    };

    const onMove = (e: PointerEvent) => {
      setPointer(e);
      const idx = pickTile();
      if (stateRef.current) stateRef.current.hovered = idx;
      renderer.domElement.style.cursor = idx !== null ? "pointer" : "grab";
    };

    const onDown = (e: PointerEvent) => {
      downX = e.clientX;
      downY = e.clientY;
    };

    const onUp = (e: PointerEvent) => {
      const dist = Math.hypot(e.clientX - downX, e.clientY - downY);
      if (dist > 14) return;
      setPointer(e);
      const idx = pickTile();
      if (idx !== null) onTileClickRef.current(idx);
    };

    const onContext = (e: Event) => e.preventDefault();
    renderer.domElement.addEventListener("pointermove", onMove);
    renderer.domElement.addEventListener("pointerdown", onDown);
    renderer.domElement.addEventListener("pointerup", onUp);
    renderer.domElement.addEventListener("contextmenu", onContext);

    // Resize
    const ro = new ResizeObserver(() => {
      const w = container.clientWidth;
      const h = container.clientHeight;
      if (!w || !h) return;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    });
    ro.observe(container);

    // Animation loop
    const clock = new THREE.Clock();
    let raf = 0;
    const animate = () => {
      raf = requestAnimationFrame(animate);
      const dt = Math.min(clock.getDelta(), 0.05);
      const t = clock.elapsedTime;
      const s = stateRef.current;
      if (!s) return;

      // Intro camera
      if (s.introT < 1) {
        s.introT = Math.min(1, s.introT + dt / 1.6);
        const e = 1 - Math.pow(1 - s.introT, 3);
        camera.position.lerpVectors(new THREE.Vector3(11, 11, 11), s.cameraTargetPos, e);
      } else if (s.camAnim === 1) {
        camera.position.lerp(s.cameraTargetPos, 0.08);
        if (camera.position.distanceTo(s.cameraTargetPos) < 0.05) s.camAnim = 0;
      }

      // Tile hover lift + emissive
      const winLineNow = winnerRef.current;
      s.tiles.forEach((tile, i) => {
        const isHovered = s.hovered === i && !winLineNow;
        const targetY = isHovered ? 0.22 : 0.1;
        tile.position.y += (targetY - tile.position.y) * 0.22;
        const mat = s.tileMats[i];
        if (winLineNow?.includes(i)) return; // keep win highlight
        if (isHovered) {
          mat.emissive.setHex(currentPlayerRef.current === "X" ? themeRef.current.xColor : themeRef.current.oColor);
        }
        const targetEmissive = isHovered ? 0.4 : 0;
        mat.emissiveIntensity += (targetEmissive - mat.emissiveIntensity) * 0.2;
      });

      // Ghost positioning
      const ghost = currentPlayerRef.current === "X" ? s.ghostX : s.ghostO;
      const otherGhost = currentPlayerRef.current === "X" ? s.ghostO : s.ghostX;
      otherGhost.visible = false;
      const showGhost = interactiveRef.current && s.hovered !== null && boardRef.current[s.hovered] === null && !winnerRef.current;
      ghost.visible = showGhost;
      if (showGhost && s.hovered !== null) {
        const { x, z } = tilePos(s.hovered);
        ghost.position.set(x, 0.55 + Math.sin(t * 4) * 0.05, z);
        ghost.rotation.y = t * 1.2;
      }

      // Piece drop animations
      s.pieces.forEach((group) => {
        const anim = group.userData.anim as { t: number } | undefined;
        if (anim && anim.t < 1) {
          anim.t = Math.min(1, anim.t + dt / 0.55);
          const e = easeOutBounce(anim.t);
          group.position.y = THREE.MathUtils.lerp(3.2, 0.42, e);
          group.rotation.y = (1 - e) * 1.2;
          const sc = 0.6 + 0.4 * Math.min(1, anim.t * 2);
          group.scale.setScalar(sc);
        }
      });

      // Win line pulse
      if (s.winLine.visible) {
        s.winMat.emissiveIntensity = 1.6 + Math.sin(t * 6) * 0.7;
        const pulse = 1 + Math.sin(t * 6) * 0.12;
        s.winLine.scale.x = pulse;
        s.winLine.scale.z = pulse;
      }

      // Last move ring pulse
      if (s.lastRing.visible) {
        const sc = 1 + Math.sin(t * 5) * 0.08;
        s.lastRing.scale.setScalar(sc);
        s.ringMat.opacity = 0.6 + Math.sin(t * 5) * 0.25;
      }

      // Particles
      if (s.particles.visible && s.particleData.life > 0) {
        s.particleData.life -= dt;
        const posAttr = s.particles.geometry.getAttribute("position") as THREE.BufferAttribute;
        const arr = posAttr.array as Float32Array;
        for (let i = 0; i < arr.length; i += 3) {
          arr[i] += s.particleData.vel[i] * dt;
          arr[i + 1] += s.particleData.vel[i + 1] * dt;
          arr[i + 2] += s.particleData.vel[i + 2] * dt;
          s.particleData.vel[i + 1] -= 4.5 * dt;
        }
        posAttr.needsUpdate = true;
        (s.particles.material as THREE.PointsMaterial).opacity = Math.max(0, Math.min(1, s.particleData.life));
        if (s.particleData.life <= 0) s.particles.visible = false;
      }

      // Dust drift
      s.dust.rotation.y = t * 0.02;
      s.dust.position.y = Math.sin(t * 0.3) * 0.2;

      // Gentle board float
      s.boardGroup.position.y = Math.sin(t * 0.8) * 0.06;

      controls.update();
      renderer.render(scene, camera);
    };
    animate();

    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      controls.dispose();
      renderer.domElement.removeEventListener("pointermove", onMove);
      renderer.domElement.removeEventListener("pointerdown", onDown);
      renderer.domElement.removeEventListener("pointerup", onUp);
      renderer.domElement.removeEventListener("contextmenu", onContext);
      scene.traverse((obj) => {
        const mesh = obj as THREE.Mesh;
        if (mesh.geometry) mesh.geometry.dispose();
        const mat = (mesh as THREE.Mesh).material as THREE.Material | THREE.Material[] | undefined;
        if (Array.isArray(mat)) mat.forEach((m) => m.dispose());
        else if (mat) mat.dispose();
      });
      renderer.dispose();
      if (renderer.domElement.parentElement === container) container.removeChild(renderer.domElement);
      stateRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Refs for loop access
  const boardRef = useRef(board);
  boardRef.current = board;
  const currentPlayerRef = useRef(currentPlayer);
  currentPlayerRef.current = currentPlayer;
  const interactiveRef = useRef(interactive);
  interactiveRef.current = interactive;
  const winnerRef = useRef(winningLine);
  winnerRef.current = winningLine;
  const themeRef = useRef(theme);
  themeRef.current = theme;

  // ---- Sync theme ----
  useEffect(() => {
    const s = stateRef.current;
    if (!s) return;
    s.scene.background = new THREE.Color(theme.sceneBg);
    s.scene.fog = new THREE.Fog(theme.fog, 14, 30);
    s.baseMat.color.setHex(theme.base);
    s.groundMat.color.setHex(theme.ground);
    s.tileMats.forEach((m) => {
      m.color.setHex(theme.tile);
      m.emissive.setHex(theme.xColor);
    });
    s.edgeMats.forEach((m) => {
      m.color.setHex(theme.xColor);
      m.emissive.setHex(theme.xColor);
    });
    s.pointX.color.setHex(theme.xColor);
    s.pointO.color.setHex(theme.oColor);
    // Recolor existing pieces
    s.pieces.forEach((group, idx) => {
      const player = boardRef.current[idx];
      const color = player === "X" ? theme.xColor : theme.oColor;
      const mat = group.userData.material as THREE.MeshPhysicalMaterial;
      mat.color.setHex(color);
      mat.emissive.setHex(color);
    });
    (s.ghostX.userData.material as THREE.MeshPhysicalMaterial).color.setHex(theme.xColor);
    (s.ghostX.userData.material as THREE.MeshPhysicalMaterial).emissive.setHex(theme.xColor);
    (s.ghostO.userData.material as THREE.MeshPhysicalMaterial).color.setHex(theme.oColor);
    (s.ghostO.userData.material as THREE.MeshPhysicalMaterial).emissive.setHex(theme.oColor);
    if (winningLine) {
      const winner = boardRef.current[winningLine[0]];
      const c = winner === "X" ? theme.xColor : theme.oColor;
      s.winMat.color.setHex(c);
      s.winMat.emissive.setHex(c);
      (s.particles.material as THREE.PointsMaterial).color.setHex(c);
    }
  }, [theme, winningLine]);

  // ---- Sync board pieces ----
  useEffect(() => {
    const s = stateRef.current;
    if (!s) return;

    // Remove pieces that no longer exist
    for (const [idx, group] of Array.from(s.pieces.entries())) {
      if (board[idx] === null) {
        s.boardGroup.remove(group);
        group.traverse((o) => {
          const m = o as THREE.Mesh;
          if (m.geometry) m.geometry.dispose();
          const mat = m.material as THREE.Material | undefined;
          if (mat) mat.dispose();
        });
        s.pieces.delete(idx);
      }
    }

    // Add new pieces
    board.forEach((cell, idx) => {
      if (cell && !s.pieces.has(idx)) {
        const color = cell === "X" ? theme.xColor : theme.oColor;
        const group = cell === "X" ? createXMesh(color) : createOMesh(color);
        const { x, z } = tilePos(idx);
        group.position.set(x, 3.2, z);
        group.userData.anim = { t: 0 };
        s.boardGroup.add(group);
        s.pieces.set(idx, group);
      }
    });
  }, [board, theme]);

  // ---- Sync winning line + particles ----
  useEffect(() => {
    const s = stateRef.current;
    if (!s) return;
    if (winningLine && winningLine.length === 3) {
      const winner = board[winningLine[0]];
      const color = winner === "X" ? theme.xColor : theme.oColor;
      s.winMat.color.setHex(color);
      s.winMat.emissive.setHex(color);
      s.winMat.opacity = 0.95;

      const a = tilePos(winningLine[0]);
      const b = tilePos(winningLine[2]);
      const start = new THREE.Vector3(a.x, 0.55, a.z);
      const end = new THREE.Vector3(b.x, 0.55, b.z);
      const mid = start.clone().add(end).multiplyScalar(0.5);
      const len = start.distanceTo(end);
      s.winLine.position.copy(mid);
      s.winLine.scale.set(1, len, 1);
      s.winLine.lookAt(end.x, 0.55, end.z);
      s.winLine.rotateX(Math.PI / 2);
      s.winLine.visible = true;

      // Highlight winning tiles
      s.tileMats.forEach((m, i) => {
        if (winningLine.includes(i)) {
          m.emissive.setHex(color);
          m.emissiveIntensity = 0.55;
        }
      });

      // Burst particles at center
      const posAttr = s.particles.geometry.getAttribute("position") as THREE.BufferAttribute;
      const arr = posAttr.array as Float32Array;
      for (let i = 0; i < arr.length; i += 3) {
        arr[i] = mid.x;
        arr[i + 1] = 0.6;
        arr[i + 2] = mid.z;
        const theta = Math.random() * Math.PI * 2;
        const speed = 1.2 + Math.random() * 2.6;
        s.particleData.vel[i] = Math.cos(theta) * speed;
        s.particleData.vel[i + 1] = 2.2 + Math.random() * 3.2;
        s.particleData.vel[i + 2] = Math.sin(theta) * speed;
      }
      posAttr.needsUpdate = true;
      (s.particles.material as THREE.PointsMaterial).color.setHex(color);
      (s.particles.material as THREE.PointsMaterial).opacity = 1;
      s.particles.visible = true;
      s.particleData.life = 1.8;
    } else {
      s.winLine.visible = false;
      s.winMat.opacity = 0;
      s.tileMats.forEach((m) => {
        m.emissiveIntensity = 0;
      });
    }
  }, [winningLine, board, theme]);

  // ---- Sync last move ring ----
  useEffect(() => {
    const s = stateRef.current;
    if (!s) return;
    if (lastMove !== null && !winningLine) {
      const { x, z } = tilePos(lastMove);
      s.lastRing.position.set(x, 0.22, z);
      const player = board[lastMove];
      s.ringMat.color.setHex(player === "X" ? theme.xColor : theme.oColor);
      s.lastRing.visible = true;
    } else {
      s.lastRing.visible = false;
    }
  }, [lastMove, winningLine, board, theme]);

  // ---- Sync autoRotate ----
  useEffect(() => {
    const s = stateRef.current;
    if (s) s.controls.autoRotate = autoRotate;
  }, [autoRotate]);

  // ---- Camera reset ----
  useEffect(() => {
    const s = stateRef.current;
    if (s && resetSignal > 0) {
      const coarsePointer = window.matchMedia("(pointer: coarse)").matches;
      s.cameraTargetPos.set(coarsePointer ? 4.3 : 5.6, coarsePointer ? 5.3 : 6.2, coarsePointer ? 5.8 : 7.2);
      s.camAnim = 1;
      s.controls.target.set(0, 0.3, 0);
    }
  }, [resetSignal]);

  return <div ref={containerRef} className="absolute inset-0" />;
}
