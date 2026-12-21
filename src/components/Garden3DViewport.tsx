import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  ChevronDown,
  ChevronUp,
  Droplets,
  Eye,
  EyeOff,
  Maximize2,
  RotateCcw,
  Tag,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { FarmState, SelectedEntity, ZoneId } from '../types/farm';
import { getMoistureLevel } from '../utils/moisture';
import { createProceduralTextures } from '../three/textures';
import {
  buildPlantModel,
  buildPumpStation,
  buildSprinklerAssembly,
  buildWaterTankStation,
  buildWeatherStation,
} from '../three/builders';

interface Garden3DViewportProps {
  farmState: FarmState;
  compact?: boolean;
  onExpandFull?: () => void;
  onToggleZoneSprinkler?: (zoneId: ZoneId) => void;
  onTogglePump?: () => void;
  onRefillTank?: () => void;
  onWaterSinglePlant?: (plantId: string) => void;
}

const ZONE_CENTERS: Record<ZoneId, [number, number]> = {
  A: [-3.9, -2.3],
  B: [3.9, -2.3],
  C: [-3.9, 3.0],
  D: [3.9, 3.0],
};

const _vec3 = new THREE.Vector3();
const _color = new THREE.Color();
const _drySoil = new THREE.Color(0xb69571);
const _wetSoil = new THREE.Color(0x4b3320);

type CameraPreset = 'iso' | 'top' | 'equip' | 'reset';

const CAMERA_PRESETS: Record<CameraPreset, { pos: THREE.Vector3; target: THREE.Vector3 }> = {
  iso: { pos: new THREE.Vector3(12.5, 11.2, 13.5), target: new THREE.Vector3(0, 0.5, -0.5) },
  top: { pos: new THREE.Vector3(0, 22, 2.2), target: new THREE.Vector3(0, 0, -0.5) },
  equip: { pos: new THREE.Vector3(1.8, 4.2, -1.8), target: new THREE.Vector3(-2.4, 1.4, -7.2) },
  reset: { pos: new THREE.Vector3(12.5, 11.2, 13.5), target: new THREE.Vector3(0, 0.5, -0.5) },
};

export function Garden3DViewport({
  farmState,
  compact = false,
  onExpandFull,
  onToggleZoneSprinkler,
  onTogglePump,
  onRefillTank,
  onWaterSinglePlant,
}: Garden3DViewportProps) {
  const mountRef = useRef<HTMLDivElement>(null);
  const labelContainerRef = useRef<HTMLDivElement>(null);
  const labelRefs = useRef<Map<string, HTMLButtonElement>>(new Map());
  const zoneLabelRefs = useRef<Map<ZoneId, HTMLButtonElement>>(new Map());

  const farmRef = useRef(farmState);
  farmRef.current = farmState;

  const [selected, setSelected] = useState<SelectedEntity>(null);
  const selectedRef = useRef<SelectedEntity>(null);
  selectedRef.current = selected;

  const [showLabels, setShowLabels] = useState(!compact);
  const showLabelsRef = useRef(showLabels);
  showLabelsRef.current = showLabels;

  const [dockOpen, setDockOpen] = useState(true);
  const [webglError, setWebglError] = useState(false);

  const cameraActionRef = useRef<{
    setPreset: (preset: CameraPreset) => void;
    zoomBy: (factor: number) => void;
  } | null>(null);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    // Detect software WebGL strictly from renderer string
    const isSoftwareGl = (() => {
      try {
        const probe = document.createElement('canvas').getContext('webgl2');
        if (!probe) return true;
        const ext = probe.getExtension('WEBGL_debug_renderer_info');
        const param = ext ? ext.UNMASKED_RENDERER_WEBGL : probe.RENDERER;
        const gpu = String(probe.getParameter(param));
        probe.getExtension('WEBGL_lose_context')?.loseContext();
        return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
      } catch {
        return true;
      }
    })();

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        powerPreference: 'high-performance',
      });
    } catch {
      setWebglError(true);
      return;
    }

    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.setSize(container.clientWidth || 800, container.clientHeight || 500);
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const handleContextLost = (e: Event) => {
      e.preventDefault();
      setWebglError(true);
    };
    const handleContextRestored = () => {
      setWebglError(false);
    };
    renderer.domElement.addEventListener('webglcontextlost', handleContextLost);
    renderer.domElement.addEventListener('webglcontextrestored', handleContextRestored);

    const scene = new THREE.Scene();
    const skyColor = new THREE.Color(0xdceef7);
    scene.background = skyColor;
    scene.fog = new THREE.FogExp2(0xdceef7, 0.015);

    // Studio environment map for PBR reflections
    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    scene.environment = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
    pmremGenerator.dispose();

    const textures = createProceduralTextures(renderer.capabilities.getMaxAnisotropy());

    // Camera
    const camera = new THREE.PerspectiveCamera(
      42,
      (container.clientWidth || 800) / Math.max(1, container.clientHeight || 500),
      0.1,
      140,
    );
    camera.position.copy(CAMERA_PRESETS.iso.pos);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.copy(CAMERA_PRESETS.iso.target);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.07;
    controls.maxPolarAngle = Math.PI / 2 - 0.06;
    controls.minDistance = 4;
    controls.maxDistance = 36;
    controls.update();

    // Camera smooth transition target state
    let camTransition: { pos: THREE.Vector3; target: THREE.Vector3 } | null = null;
    controls.addEventListener('start', () => {
      camTransition = null;
    });

    cameraActionRef.current = {
      setPreset: (preset) => {
        const p = CAMERA_PRESETS[preset];
        camTransition = { pos: p.pos.clone(), target: p.target.clone() };
      },
      zoomBy: (factor) => {
        camTransition = null;
        _vec3.copy(camera.position).sub(controls.target);
        const newLen = THREE.MathUtils.clamp(_vec3.length() * factor, controls.minDistance, controls.maxDistance);
        _vec3.setLength(newLen);
        camera.position.copy(controls.target).add(_vec3);
        controls.update();
      },
    };

    // Lighting Rig: Warm Sun Key + Cool Sky/Ground Hemisphere + Subtle Rim
    const hemiLight = new THREE.HemisphereLight(0xbde0fe, 0x5c7c48, 0.72);
    scene.add(hemiLight);

    const sunLight = new THREE.DirectionalLight(0xfff4dd, 1.55);
    sunLight.position.set(14, 22, 12);
    sunLight.castShadow = !isSoftwareGl;
    sunLight.shadow.mapSize.set(1024, 1024);
    sunLight.shadow.camera.near = 2;
    sunLight.shadow.camera.far = 60;
    sunLight.shadow.camera.left = -15;
    sunLight.shadow.camera.right = 15;
    sunLight.shadow.camera.top = 15;
    sunLight.shadow.camera.bottom = -15;
    sunLight.shadow.bias = -0.0005;
    sunLight.shadow.normalBias = 0.03;
    scene.add(sunLight);

    const rimLight = new THREE.DirectionalLight(0xc2e9fb, 0.45);
    rimLight.position.set(-14, 10, -14);
    scene.add(rimLight);

    // Natural extended ground field (no floating box in void!)
    const ground = new THREE.Mesh(
      new THREE.CircleGeometry(72, 48),
      new THREE.MeshStandardMaterial({ map: textures.grass, roughness: 0.94 }),
    );
    ground.rotation.x = -Math.PI / 2;
    ground.receiveShadow = true;
    scene.add(ground);

    // Stone courtyard walkways separating the 4 zones
    const paverMat = new THREE.MeshStandardMaterial({ map: textures.paver, roughness: 0.85 });
    const crossPathZ = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.06, 13.8), paverMat);
    crossPathZ.position.set(0, 0.03, -0.35);
    crossPathZ.receiveShadow = true;
    scene.add(crossPathZ);

    const crossPathX = new THREE.Mesh(new THREE.BoxGeometry(12.8, 0.06, 1.4), paverMat);
    crossPathX.position.set(0, 0.03, 0.35);
    crossPathX.receiveShadow = true;
    scene.add(crossPathX);

    // Rustic low split-rail wooden fence around garden perimeter
    const fenceWood = new THREE.MeshStandardMaterial({ color: 0x9b7049, roughness: 0.88 });
    const addFenceSegment = (x1: number, z1: number, x2: number, z2: number, posts: number) => {
      for (let i = 0; i <= posts; i++) {
        const t = i / posts;
        const px = THREE.MathUtils.lerp(x1, x2, t);
        const pz = THREE.MathUtils.lerp(z1, z2, t);
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.95, 0.16), fenceWood);
        post.position.set(px, 0.47, pz);
        post.castShadow = true;
        scene.add(post);
      }
      const len = Math.hypot(x2 - x1, z2 - z1);
      const angle = Math.atan2(x2 - x1, z2 - z1);
      [0.34, 0.72].forEach((ry) => {
        const rail = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.09, len), fenceWood);
        rail.position.set((x1 + x2) / 2, ry, (z1 + z2) / 2);
        rail.rotation.y = angle;
        scene.add(rail);
      });
    };
    addFenceSegment(-9.2, -9.8, 9.2, -9.8, 8);
    addFenceSegment(-9.2, 7.6, -9.2, -9.8, 8);
    addFenceSegment(9.2, 7.6, 9.2, -9.8, 8);
    addFenceSegment(-9.2, 7.6, -2.0, 7.6, 3);
    addFenceSegment(2.0, 7.6, 9.2, 7.6, 3);

    // Surrounding stylized background trees (Instanced / composite) for outdoor depth
    const bgTrunkMat = new THREE.MeshStandardMaterial({ color: 0x6b4f3a, roughness: 0.92 });
    const bgLeafMatA = new THREE.MeshStandardMaterial({ color: 0x4c7c44, roughness: 0.85 });
    const bgLeafMatB = new THREE.MeshStandardMaterial({ color: 0x5e9150, roughness: 0.82 });
    const bgTreeCoords: [number, number, number][] = [
      [-14, -12, 1.3],
      [-7, -15, 1.5],
      [4, -16, 1.4],
      [13, -12, 1.2],
      [15, -2, 1.35],
      [14, 9, 1.25],
      [-15, -1, 1.4],
      [-14, 10, 1.2],
    ];
    bgTreeCoords.forEach(([tx, tz, sc], idx) => {
      const tree = new THREE.Group();
      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.22 * sc, 0.34 * sc, 2.2 * sc, 7), bgTrunkMat);
      trunk.position.y = 1.1 * sc;
      const crown = new THREE.Mesh(
        new THREE.DodecahedronGeometry(1.45 * sc, 1),
        idx % 2 === 0 ? bgLeafMatA : bgLeafMatB,
      );
      crown.position.y = 2.8 * sc;
      crown.scale.set(1.05, 1.15, 1.05);
      tree.add(trunk, crown);
      tree.position.set(tx, 0, tz);
      scene.add(tree);
    });

    // Clickable proxy list
    const clickables: THREE.Object3D[] = [];

    // Selection highlight ring
    const selectRing = new THREE.Mesh(
      new THREE.RingGeometry(0.55, 0.72, 28),
      new THREE.MeshBasicMaterial({ color: 0x0284c7, side: THREE.DoubleSide }),
    );
    selectRing.rotation.x = -Math.PI / 2;
    selectRing.visible = false;
    scene.add(selectRing);

    // 4 Raised Garden Zones
    const soilMats: Record<ZoneId, THREE.MeshStandardMaterial> = {} as Record<ZoneId, THREE.MeshStandardMaterial>;
    const valveLedMats: Record<ZoneId, THREE.MeshStandardMaterial> = {} as Record<ZoneId, THREE.MeshStandardMaterial>;
    const sprinklerRotors: Record<ZoneId, THREE.Group> = {} as Record<ZoneId, THREE.Group>;
    const pipeFlowMeshes: Record<ZoneId, { mesh: THREE.Mesh; mat: THREE.MeshBasicMaterial }[]> = {
      A: [],
      B: [],
      C: [],
      D: [],
    };
    const plantEntries: {
      id: string;
      zoneId: ZoneId;
      worldPos: THREE.Vector3;
      swayPivot: THREE.Object3D | undefined;
      sensorLedMat: THREE.MeshStandardMaterial;
      phase: number;
    }[] = [];

    const bedW = 5.4;
    const bedD = 3.8;
    const bedH = 0.42;

    const woodMat = new THREE.MeshStandardMaterial({ map: textures.wood, roughness: 0.78 });
    const cornerMetalMat = new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.75, roughness: 0.35 });

    (['A', 'B', 'C', 'D'] as ZoneId[]).forEach((zoneId) => {
      const [zx, zz] = ZONE_CENTERS[zoneId];
      const zGroup = new THREE.Group();
      zGroup.position.set(zx, 0, zz);

      // Raised bed wood walls
      const wallN = new THREE.Mesh(new THREE.BoxGeometry(bedW, bedH, 0.22), woodMat);
      wallN.position.set(0, bedH / 2, -bedD / 2);
      wallN.castShadow = true;
      wallN.receiveShadow = true;
      const wallS = wallN.clone();
      wallS.position.z = bedD / 2;

      const wallW = new THREE.Mesh(new THREE.BoxGeometry(0.22, bedH, bedD + 0.22), woodMat);
      wallW.position.set(-bedW / 2, bedH / 2, 0);
      wallW.castShadow = true;
      wallW.receiveShadow = true;
      const wallE = wallW.clone();
      wallE.position.x = bedW / 2;
      zGroup.add(wallN, wallS, wallW, wallE);

      // Corner metal brackets
      [
        [-bedW / 2, -bedD / 2],
        [bedW / 2, -bedD / 2],
        [-bedW / 2, bedD / 2],
        [bedW / 2, bedD / 2],
      ].forEach(([cx, cz]) => {
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.28, bedH + 0.04, 0.28), cornerMetalMat);
        post.position.set(cx, bedH / 2 + 0.02, cz);
        zGroup.add(post);
      });

      // Zone color plaque strip on front edge
      const plaque = new THREE.Mesh(
        new THREE.BoxGeometry(1.15, 0.14, 0.05),
        new THREE.MeshStandardMaterial({ color: farmRef.current.zones[zoneId].color, roughness: 0.4 }),
      );
      plaque.position.set(0, 0.23, bedD / 2 + 0.12);
      zGroup.add(plaque);

      // Soil surface (dynamic moisture tint!)
      const soilMat = new THREE.MeshStandardMaterial({
        map: textures.soil,
        color: 0xffffff,
        roughness: 0.94,
      });
      soilMats[zoneId] = soilMat;
      const soilMesh = new THREE.Mesh(new THREE.BoxGeometry(bedW - 0.18, bedH - 0.06, bedD - 0.18), soilMat);
      soilMesh.position.y = (bedH - 0.06) / 2;
      soilMesh.receiveShadow = true;
      soilMesh.layers.set(1);
      soilMesh.userData = { type: 'zone', zoneId };
      clickables.push(soilMesh);
      zGroup.add(soilMesh);

      // Central rotating sprinkler
      const spr = buildSprinklerAssembly();
      spr.group.position.set(0, bedH - 0.06, 0);
      sprinklerRotors[zoneId] = spr.rotor;
      zGroup.add(spr.group);

      // Solenoid valve box mounted on bed border facing center walkway
      const valveX = zoneId === 'A' || zoneId === 'C' ? bedW / 2 + 0.18 : -bedW / 2 - 0.18;
      const valveBox = new THREE.Mesh(
        new THREE.BoxGeometry(0.32, 0.26, 0.36),
        new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.5, metalness: 0.3 }),
      );
      valveBox.position.set(valveX, 0.26, -0.5);
      valveBox.castShadow = true;
      zGroup.add(valveBox);

      const ledMat = new THREE.MeshStandardMaterial({
        color: 0x64748b,
        emissive: 0x0f172a,
        emissiveIntensity: 0.4,
      });
      valveLedMats[zoneId] = ledMat;
      const vLed = new THREE.Mesh(new THREE.SphereGeometry(0.055, 8, 8), ledMat);
      vLed.position.set(valveX, 0.42, -0.5);
      zGroup.add(vLed);

      // Add 4 plants for this zone
      const zonePlants = farmRef.current.plants.filter((p) => p.zoneId === zoneId);
      zonePlants.forEach((p, idx) => {
        const { group: plantGroup, sensorLedMat } = buildPlantModel(p.species, p.id, zoneId, clickables);
        const [lx, lz] = p.localOffset;
        plantGroup.position.set(lx, bedH - 0.06, lz);
        zGroup.add(plantGroup);
        plantEntries.push({
          id: p.id,
          zoneId,
          worldPos: new THREE.Vector3(zx + lx, bedH + 1.05, zz + lz),
          swayPivot: plantGroup.getObjectByName('swayPivot'),
          sensorLedMat,
          phase: idx * 1.4 + (zoneId.charCodeAt(0) - 65) * 0.9,
        });
      });

      scene.add(zGroup);
    });

    // Equipment Pad: Tank, Pump Station, DHT22 Weather Mast
    const tankStation = buildWaterTankStation(textures, clickables);
    tankStation.group.position.set(-4.3, 0, -7.2);
    scene.add(tankStation.group);

    const pumpStation = buildPumpStation(textures, clickables);
    pumpStation.group.position.set(-1.35, 0, -7.2);
    scene.add(pumpStation.group);

    const weatherStation = buildWeatherStation(textures, clickables);
    weatherStation.position.set(2.4, 0, -7.2);
    scene.add(weatherStation);

    // PVC Pipe Network with glowing water flow overlay
    const pvcMat = new THREE.MeshStandardMaterial({
      color: 0xe2e8f0,
      roughness: 0.36,
      metalness: 0.06,
      transparent: true,
      opacity: 0.88,
    });
    const makePipe = (points: THREE.Vector3[], zoneTag?: ZoneId | 'MAIN') => {
      const curve = new THREE.CatmullRomCurve3(points, false, 'catmullrom', 0.08);
      const outerGeo = new THREE.TubeGeometry(curve, 24, 0.075, 10, false);
      const outer = new THREE.Mesh(outerGeo, pvcMat);
      outer.castShadow = true;
      scene.add(outer);

      const flowMat = new THREE.MeshBasicMaterial({
        map: textures.waterFlow,
        color: 0x38bdf8,
        transparent: true,
        opacity: 0,
      });
      const innerGeo = new THREE.TubeGeometry(curve, 24, 0.055, 8, false);
      const inner = new THREE.Mesh(innerGeo, flowMat);
      scene.add(inner);

      if (zoneTag === 'MAIN') {
        (['A', 'B', 'C', 'D'] as ZoneId[]).forEach((z) => pipeFlowMeshes[z].push({ mesh: inner, mat: flowMat }));
      } else if (zoneTag) {
        pipeFlowMeshes[zoneTag].push({ mesh: inner, mat: flowMat });
      }
    };

    // Tank -> Pump -> Main Manifold
    makePipe(
      [
        new THREE.Vector3(-3.3, 1.42, -7.2),
        new THREE.Vector3(-2.65, 1.42, -7.2),
        new THREE.Vector3(-2.65, 0.54, -7.2),
        new THREE.Vector3(-2.15, 0.54, -7.2),
      ],
      'MAIN',
    );
    makePipe(
      [
        new THREE.Vector3(-1.2, 0.54, -7.2),
        new THREE.Vector3(-0.35, 0.54, -7.2),
        new THREE.Vector3(-0.35, 0.16, -6.2),
        new THREE.Vector3(-0.35, 0.16, -2.8),
      ],
      'MAIN',
    );

    // Branch pipes to each zone valve -> central sprinkler riser
    makePipe(
      [
        new THREE.Vector3(-0.35, 0.16, -2.8),
        new THREE.Vector3(-1.05, 0.16, -2.8),
        new THREE.Vector3(-1.05, 0.22, -2.3),
        new THREE.Vector3(-3.9, 0.22, -2.3),
      ],
      'A',
    );
    makePipe(
      [
        new THREE.Vector3(-0.35, 0.16, -2.8),
        new THREE.Vector3(1.05, 0.16, -2.8),
        new THREE.Vector3(1.05, 0.22, -2.3),
        new THREE.Vector3(3.9, 0.22, -2.3),
      ],
      'B',
    );
    makePipe(
      [
        new THREE.Vector3(-0.35, 0.16, -2.8),
        new THREE.Vector3(-0.35, 0.16, 2.5),
        new THREE.Vector3(-1.05, 0.16, 2.5),
        new THREE.Vector3(-3.9, 0.22, 3.0),
      ],
      'C',
    );
    makePipe(
      [
        new THREE.Vector3(-0.35, 0.16, 2.5),
        new THREE.Vector3(1.05, 0.16, 2.5),
        new THREE.Vector3(3.9, 0.22, 3.0),
      ],
      'D',
    );

    // Sprinkler Water Droplet Particle System (zero GC inside animation loop!)
    const PARTICLES_PER_ZONE = 160;
    const totalParticles = PARTICLES_PER_ZONE * 4;
    const positions = new Float32Array(totalParticles * 3);
    const velocities = new Float32Array(totalParticles * 3);
    const ages = new Float32Array(totalParticles);
    const maxAges = new Float32Array(totalParticles);
    const zonesList: ZoneId[] = ['A', 'B', 'C', 'D'];

    const resetParticle = (i: number, zoneIdx: number, randomAge = false) => {
      const zId = zonesList[zoneIdx];
      const [zx, zz] = ZONE_CENTERS[zId];
      const nozzleY = bedH - 0.06 + 0.68;
      const armSign = i % 2 === 0 ? 1 : -1;
      const angle = sprinklerRotors[zId].rotation.y + (armSign === 1 ? 0 : Math.PI) + (Math.random() - 0.5) * 0.28;
      const speed = 2.0 + Math.random() * 1.45;
      positions[i * 3] = zx;
      positions[i * 3 + 1] = nozzleY;
      positions[i * 3 + 2] = zz;
      velocities[i * 3] = Math.cos(angle) * speed;
      velocities[i * 3 + 1] = 1.9 + Math.random() * 0.85;
      velocities[i * 3 + 2] = Math.sin(angle) * speed;
      maxAges[i] = 0.72 + Math.random() * 0.35;
      ages[i] = randomAge ? Math.random() * maxAges[i] : 0;
    };

    for (let i = 0; i < totalParticles; i++) {
      const zIdx = Math.floor(i / PARTICLES_PER_ZONE);
      resetParticle(i, zIdx, true);
      positions[i * 3 + 1] = -20; // hidden until active
    }

    const dropGeo = new THREE.BufferGeometry();
    dropGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const dropMat = new THREE.PointsMaterial({
      size: 0.28,
      map: textures.droplet,
      transparent: true,
      opacity: 0.88,
      depthWrite: false,
      color: 0xe0f2fe,
    });
    const dropletPoints = new THREE.Points(dropGeo, dropMat);
    dropletPoints.frustumCulled = false;
    scene.add(dropletPoints);

    // Raycasting on pointer click (ignore drag!)
    const raycaster = new THREE.Raycaster();
    raycaster.layers.set(1);
    const pointer = new THREE.Vector2();
    let downX = 0;
    let downY = 0;

    const onPointerDown = (e: PointerEvent) => {
      downX = e.clientX;
      downY = e.clientY;
    };

    const onPointerUp = (e: PointerEvent) => {
      if (Math.hypot(e.clientX - downX, e.clientY - downY) > 6) return;
      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObjects(clickables, false);
      if (hits.length > 0) {
        const meta = hits[0].object.userData as {
          type: string;
          plantId?: string;
          zoneId?: ZoneId;
        };
        if (meta.type === 'plant' && meta.plantId) {
          setSelected({ type: 'plant', plantId: meta.plantId });
        } else if (meta.type === 'sensor' && meta.plantId) {
          setSelected({ type: 'sensor', plantId: meta.plantId });
        } else if (meta.type === 'zone' && meta.zoneId) {
          setSelected({ type: 'zone', zoneId: meta.zoneId });
        } else if (meta.type === 'tank') {
          setSelected({ type: 'tank' });
        } else if (meta.type === 'pump') {
          setSelected({ type: 'pump' });
        } else if (meta.type === 'weather') {
          setSelected({ type: 'weather' });
        }
      }
    };
    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    renderer.domElement.addEventListener('pointerup', onPointerUp);

    // ResizeObserver for crisp responsive sizing
    const ro = new ResizeObserver(() => {
      const w = container.clientWidth;
      const h = Math.max(1, container.clientHeight);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    });
    ro.observe(container);

    // Animation loop with software WebGL pacing
    let frameId = 0;
    let disposed = false;
    let lastTime = performance.now();

    function afterDraw(cb: () => void) {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync?.(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (disposed) {
          if (sync) gl.deleteSync(sync);
          return;
        }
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
      const now = performance.now();
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;
      const elapsed = now * 0.001;

      const state = farmRef.current;

      // Smooth damped camera transition
      if (camTransition) {
        camera.position.x = THREE.MathUtils.damp(camera.position.x, camTransition.pos.x, 5.5, dt);
        camera.position.y = THREE.MathUtils.damp(camera.position.y, camTransition.pos.y, 5.5, dt);
        camera.position.z = THREE.MathUtils.damp(camera.position.z, camTransition.pos.z, 5.5, dt);
        controls.target.x = THREE.MathUtils.damp(controls.target.x, camTransition.target.x, 5.5, dt);
        controls.target.y = THREE.MathUtils.damp(controls.target.y, camTransition.target.y, 5.5, dt);
        controls.target.z = THREE.MathUtils.damp(controls.target.z, camTransition.target.z, 5.5, dt);
        if (camera.position.distanceTo(camTransition.pos) < 0.08 && controls.target.distanceTo(camTransition.target) < 0.08) {
          camTransition = null;
        }
      }
      controls.update();

      // Update Water Tank visual level
      const tankPct = THREE.MathUtils.clamp(state.tank.currentLiters / state.tank.capacityLiters, 0.02, 1);
      tankStation.waterLevelMesh.scale.y = THREE.MathUtils.damp(tankStation.waterLevelMesh.scale.y, tankPct, 4, dt);

      // Update Pump fan, pressure gauge needle, and LED
      const pumpActive = state.pump.isOn && !state.pump.emergencyStop && !state.pump.lowWaterLocked;
      if (pumpActive) {
        pumpStation.fanBlade.rotation.x += dt * 18;
        pumpStation.pumpLedMat.color.setHex(0x0ea5e9);
        pumpStation.pumpLedMat.emissive.setHex(0x0284c7);
        pumpStation.pumpLedMat.emissiveIntensity = 1.4;
      } else if (state.pump.emergencyStop || state.pump.lowWaterLocked) {
        pumpStation.pumpLedMat.color.setHex(0xdc2626);
        pumpStation.pumpLedMat.emissive.setHex(0xb91c1c);
        pumpStation.pumpLedMat.emissiveIntensity = 1.2;
      } else {
        pumpStation.pumpLedMat.color.setHex(0x16a34a);
        pumpStation.pumpLedMat.emissive.setHex(0x15803d);
        pumpStation.pumpLedMat.emissiveIntensity = 0.6;
      }
      const targetNeedle = pumpActive ? -0.45 : 1.9;
      pumpStation.gaugeNeedle.rotation.z = THREE.MathUtils.damp(pumpStation.gaugeNeedle.rotation.z, targetNeedle, 6, dt);

      // Animated water flow texture scroll
      textures.waterFlow.offset.x -= dt * (pumpActive ? 2.4 : 0);

      // Update Zone soil colors, valve LEDs, sprinkler rotation & active pipe pulses
      zonesList.forEach((zId, zIdx) => {
        const z = state.zones[zId];
        const zPlants = state.plants.filter((p) => p.zoneId === zId);
        const avgM = zPlants.length > 0 ? zPlants.reduce((s, p) => s + p.moisture, 0) / zPlants.length : 50;
        _color.lerpColors(_drySoil, _wetSoil, THREE.MathUtils.clamp(avgM / 100, 0, 1));
        soilMats[zId].color.copy(_color);

        const spraying = pumpActive && z.sprinklerActive;
        if (spraying) {
          sprinklerRotors[zId].rotation.y += dt * 4.2;
          valveLedMats[zId].color.setHex(0x0ea5e9);
          valveLedMats[zId].emissive.setHex(0x0284c7);
          valveLedMats[zId].emissiveIntensity = 1.4;
        } else {
          valveLedMats[zId].color.setHex(0x64748b);
          valveLedMats[zId].emissive.setHex(0x0f172a);
          valveLedMats[zId].emissiveIntensity = 0.25;
        }

        pipeFlowMeshes[zId].forEach(({ mat }) => {
          mat.opacity = THREE.MathUtils.damp(mat.opacity, spraying ? 0.92 : 0, 6, dt);
        });

        // Update droplets for this zone
        const start = zIdx * PARTICLES_PER_ZONE;
        for (let k = 0; k < PARTICLES_PER_ZONE; k++) {
          const i = start + k;
          if (!spraying) {
            positions[i * 3 + 1] = -20;
            continue;
          }
          ages[i] += dt;
          if (ages[i] >= maxAges[i] || positions[i * 3 + 1] < bedH - 0.05) {
            resetParticle(i, zIdx, false);
          } else {
            velocities[i * 3 + 1] -= 5.4 * dt; // gravity
            positions[i * 3] += velocities[i * 3] * dt;
            positions[i * 3 + 1] += velocities[i * 3 + 1] * dt;
            positions[i * 3 + 2] += velocities[i * 3 + 2] * dt;
          }
        }
      });
      dropGeo.attributes.position.needsUpdate = true;

      // Update plant wind sway & sensor LED colors
      plantEntries.forEach((entry) => {
        const plant = state.plants.find((p) => p.id === entry.id);
        if (!plant) return;
        const meta = getMoistureLevel(plant.moisture);
        entry.sensorLedMat.color.set(meta.color);
        entry.sensorLedMat.emissive.set(meta.color);

        if (entry.swayPivot) {
          const windAmp = state.environment.weather === 'rainy' ? 0.065 : 0.028;
          entry.swayPivot.rotation.z = Math.sin(elapsed * 1.6 + entry.phase) * windAmp;
          entry.swayPivot.rotation.x = Math.cos(elapsed * 1.2 + entry.phase) * windAmp * 0.6;
        }
      });

      // Selection highlight ring
      const sel = selectedRef.current;
      if (!sel) {
        selectRing.visible = false;
      } else if ((sel.type === 'plant' || sel.type === 'sensor') && sel.plantId) {
        const p = state.plants.find((item) => item.id === sel.plantId);
        if (p) {
          const [zx, zz] = ZONE_CENTERS[p.zoneId];
          selectRing.position.set(zx + p.localOffset[0], bedH - 0.02, zz + p.localOffset[1]);
          selectRing.scale.setScalar(1.0);
          selectRing.visible = true;
        }
      } else if (sel.type === 'zone') {
        const [zx, zz] = ZONE_CENTERS[sel.zoneId];
        selectRing.position.set(zx, 0.08, zz);
        selectRing.scale.setScalar(4.4);
        selectRing.visible = true;
      } else if (sel.type === 'tank') {
        selectRing.position.set(-4.3, 0.18, -7.2);
        selectRing.scale.setScalar(2.1);
        selectRing.visible = true;
      } else if (sel.type === 'pump') {
        selectRing.position.set(-1.35, 0.18, -7.2);
        selectRing.scale.setScalar(1.8);
        selectRing.visible = true;
      } else if (sel.type === 'weather') {
        selectRing.position.set(2.4, 0.18, -7.2);
        selectRing.scale.setScalar(1.1);
        selectRing.visible = true;
      }

      // Project floating HTML labels smoothly without React re-renders
      if (labelContainerRef.current) {
        const w = container.clientWidth;
        const h = container.clientHeight;
        const visibleLabels = showLabelsRef.current;

        plantEntries.forEach((entry) => {
          const el = labelRefs.current.get(entry.id);
          if (!el) return;
          if (!visibleLabels) {
            el.style.opacity = '0';
            el.style.pointerEvents = 'none';
            return;
          }
          _vec3.copy(entry.worldPos).project(camera);
          if (_vec3.z > 1 || _vec3.z < -1) {
            el.style.opacity = '0';
            el.style.pointerEvents = 'none';
            return;
          }
          const x = (_vec3.x * 0.5 + 0.5) * w;
          const y = (-_vec3.y * 0.5 + 0.5) * h;
          if (x < -40 || x > w + 40 || y < -30 || y > h + 30) {
            el.style.opacity = '0';
            el.style.pointerEvents = 'none';
            return;
          }
          el.style.opacity = '1';
          el.style.pointerEvents = 'auto';
          el.style.transform = `translate3d(${x}px, ${y}px, 0) translate(-50%, -100%)`;
        });

        zonesList.forEach((zId) => {
          const el = zoneLabelRefs.current.get(zId);
          if (!el) return;
          const [zx, zz] = ZONE_CENTERS[zId];
          _vec3.set(zx, bedH + 0.1, zz + bedD / 2 + 0.2).project(camera);
          if (_vec3.z > 1 || _vec3.z < -1) {
            el.style.opacity = '0';
            return;
          }
          const x = (_vec3.x * 0.5 + 0.5) * w;
          const y = (-_vec3.y * 0.5 + 0.5) * h;
          el.style.opacity = visibleLabels ? '1' : '0';
          el.style.transform = `translate3d(${x}px, ${y}px, 0) translate(-50%, -50%)`;
        });
      }

      renderer.render(scene, camera);

      if (isSoftwareGl) afterDraw(tick);
      else frameId = requestAnimationFrame(tick);
    };

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }
    tick();

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      ro.disconnect();
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      renderer.domElement.removeEventListener('pointerup', onPointerUp);
      renderer.domElement.removeEventListener('webglcontextlost', handleContextLost);
      renderer.domElement.removeEventListener('webglcontextrestored', handleContextRestored);
      controls.dispose();
      textures.dispose();
      renderer.dispose();
    };
  }, []);

  const tankPct = Math.round((farmState.tank.currentLiters / farmState.tank.capacityLiters) * 100);

  const selectedPlant =
    selected && (selected.type === 'plant' || selected.type === 'sensor')
      ? farmState.plants.find((p) => p.id === selected.plantId) || null
      : null;

  const selectedZone =
    selected && selected.type === 'zone' ? farmState.zones[selected.zoneId] : null;

  if (webglError) {
    return (
      <div className="flex h-full min-h-[340px] flex-col items-center justify-center rounded-2xl border border-[#d7e2db] bg-gradient-to-br from-[#e7f4ec] to-[#e0f2fe] p-8 text-center">
        <Droplets className="mb-3 h-10 w-10 text-[#0284c7]" />
        <h3 className="font-display text-lg font-semibold text-[#132219]">
          เบราว์เซอร์ไม่รองรับ WebGL 3D ในขณะนี้
        </h3>
        <p className="mt-1 max-w-md text-sm text-[#42594b]">
          คุณยังสามารถใช้งาน Dashboard ระบบควบคุมปั๊มน้ำ ตั้งเวลา และรายงานสถิติทั้งหมดได้ตามปกติ
        </p>
      </div>
    );
  }

  return (
    <div
      className={`relative overflow-hidden ${
        compact ? 'h-[360px] rounded-2xl border border-[#d7e2db]' : 'h-full min-h-[540px] w-full'
      } bg-[#dceef7]`}
    >
      {/* Dedicated WebGL Mount Container */}
      <div ref={mountRef} className="h-full w-full cursor-grab active:cursor-grabbing" />

      {/* Projected Floating Moisture Labels (no backdrop-blur over WebGL) */}
      <div ref={labelContainerRef} className="pointer-events-none absolute inset-0 overflow-hidden">
        {farmState.plants.map((plant) => {
          const meta = getMoistureLevel(plant.moisture);
          const isSelected =
            (selected?.type === 'plant' || selected?.type === 'sensor') && selected.plantId === plant.id;
          return (
            <button
              key={plant.id}
              type="button"
              ref={(el) => {
                if (el) labelRefs.current.set(plant.id, el);
                else labelRefs.current.delete(plant.id);
              }}
              onClick={() => setSelected({ type: 'plant', plantId: plant.id })}
              className="absolute left-0 top-0 flex items-center gap-1.5 rounded-lg border bg-white/95 px-2 py-0.5 text-[11px] font-medium text-[#132219] shadow-sm transition-shadow hover:shadow-md whitespace-nowrap"
              style={{
                borderColor: isSelected ? '#0284c7' : meta.color,
                opacity: 0,
              }}
            >
              <span
                className="inline-block h-2 w-2 shrink-0 rounded-full"
                style={{ backgroundColor: meta.color }}
              />
              <span>{plant.name}</span>
              <span className="font-mono tabular-nums font-semibold" style={{ color: meta.textColor }}>
                {Math.round(plant.moisture)}%
              </span>
            </button>
          );
        })}

        {(['A', 'B', 'C', 'D'] as ZoneId[]).map((zId) => {
          const z = farmState.zones[zId];
          const active = farmState.pump.isOn && z.sprinklerActive;
          return (
            <button
              key={zId}
              type="button"
              ref={(el) => {
                if (el) zoneLabelRefs.current.set(zId, el);
                else zoneLabelRefs.current.delete(zId);
              }}
              onClick={() => setSelected({ type: 'zone', zoneId: zId })}
              className="pointer-events-auto absolute left-0 top-0 rounded-md border px-2 py-0.5 font-display text-[11px] font-semibold shadow-sm whitespace-nowrap"
              style={{
                backgroundColor: active ? '#0284c7' : 'rgba(19,34,25,0.88)',
                color: '#ffffff',
                borderColor: active ? '#7dd3fc' : 'rgba(255,255,255,0.2)',
                opacity: 0,
              }}
            >
              โซน {zId} · {z.category} {active ? '· กำลังรดน้ำ' : ''}
            </button>
          );
        })}
      </div>

      {/* Minimal Top-Left Corner Info (compact preview shows expand CTA) */}
      <div className="pointer-events-none absolute left-4 top-4 right-4 flex items-start justify-between gap-3">
        <div className="hud-panel pointer-events-auto rounded-xl px-3.5 py-2">
          <p className="font-display text-xs font-semibold text-[#132219]">
            สวนอัจฉริยะ 3 มิติ · {farmState.mode === 'auto' ? 'โหมดอัตโนมัติ' : 'โหมดควบคุมเอง'}
          </p>
          <p className="text-[11px] text-[#42594b] tabular-nums">
            คลิกต้นไม้ โซน ปั๊มน้ำ หรือถังน้ำเพื่อดูรายละเอียด · ลากเพื่อหมุน 360°
          </p>
        </div>

        {compact && onExpandFull && (
          <button
            type="button"
            onClick={onExpandFull}
            className="hud-panel pointer-events-auto flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-medium text-[#132219] hover:bg-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Maximize2 className="h-3.5 w-3.5 text-[#15803d]" />
            <span>เปิดเต็มหน้าจอ</span>
          </button>
        )}
      </div>

      {/* Selected Entity Inspection Card (only appears when user clicks an object) */}
      {selected && !compact && (
        <div className="hud-panel absolute left-4 top-20 z-20 w-[290px] rounded-2xl p-4">
          <div className="flex items-start justify-between gap-2">
            <div>
              <p className="text-[11px] font-medium text-[#667d6f]">
                {selected.type === 'plant' && 'ข้อมูลต้นไม้'}
                {selected.type === 'sensor' && 'เซนเซอร์วัดความชื้นในดิน'}
                {selected.type === 'zone' && 'ข้อมูลโซนสวน'}
                {selected.type === 'tank' && 'ถังเก็บน้ำสำรอง'}
                {selected.type === 'pump' && 'ปั๊มน้ำและตู้ควบคุม ESP32'}
                {selected.type === 'weather' && 'สถานีตรวจอากาศ DHT22'}
              </p>
              <h4 className="font-display text-base font-semibold text-[#132219]">
                {selectedPlant?.name}
                {selectedZone?.name}
                {selected.type === 'tank' && 'ถังเก็บน้ำ 1,000 ลิตร'}
                {selected.type === 'pump' && 'ปั๊มน้ำหลัก + Relay'}
                {selected.type === 'weather' && 'เซนเซอร์ DHT22 + โซลาร์เซลล์'}
              </h4>
            </div>
            <button
              type="button"
              onClick={() => setSelected(null)}
              aria-label="ปิดรายละเอียด"
              className="rounded-lg p-1 text-[#667d6f] hover:bg-[#eaf1ec] hover:text-[#132219] cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {selectedPlant && (() => {
            const meta = getMoistureLevel(selectedPlant.moisture);
            const zone = farmState.zones[selectedPlant.zoneId];
            return (
              <div className="mt-3 space-y-3 text-sm">
                <div className="flex items-center justify-between text-xs text-[#667d6f]">
                  <span className="italic">{selectedPlant.scientificName}</span>
                  <span className="font-mono">{selectedPlant.sensorId}</span>
                </div>
                <div>
                  <div className="flex items-baseline justify-between">
                    <span className="text-xs text-[#42594b]">ความชื้นในดิน</span>
                    <span className="font-mono text-xl font-semibold tabular-nums" style={{ color: meta.textColor }}>
                      {selectedPlant.moisture.toFixed(1)}%
                    </span>
                  </div>
                  <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-[#eaf1ec]">
                    <div
                      className="h-full rounded-full transition-all duration-300"
                      style={{
                        width: `${Math.min(100, Math.max(0, selectedPlant.moisture))}%`,
                        backgroundColor: meta.color,
                      }}
                    />
                  </div>
                  <p className="mt-1 text-xs font-medium" style={{ color: meta.textColor }}>
                    {meta.label} · แนะนำ {selectedPlant.recommendedMin}–{selectedPlant.recommendedMax}%
                  </p>
                </div>
                <p className="text-xs leading-relaxed text-[#42594b]">{selectedPlant.healthNote}</p>
                <div className="flex gap-2 pt-1">
                  {onWaterSinglePlant && (
                    <button
                      type="button"
                      onClick={() => onWaterSinglePlant(selectedPlant.id)}
                      className="flex-1 rounded-lg bg-[#0284c7] px-3 py-2 text-xs font-medium text-white hover:bg-[#0369a1] cursor-pointer"
                    >
                      รดน้ำต้นนี้ (+15%)
                    </button>
                  )}
                  {onToggleZoneSprinkler && (
                    <button
                      type="button"
                      onClick={() => onToggleZoneSprinkler(selectedPlant.zoneId)}
                      className="rounded-lg border border-[#d7e2db] bg-white px-3 py-2 text-xs font-medium text-[#132219] hover:bg-[#eaf1ec] cursor-pointer"
                    >
                      {zone.sprinklerActive ? 'ปิดโซน ' + zone.id : 'เปิดโซน ' + zone.id}
                    </button>
                  )}
                </div>
              </div>
            );
          })()}

          {selectedZone && (() => {
            const zPlants = farmState.plants.filter((p) => p.zoneId === selectedZone.id);
            const avg = zPlants.reduce((s, p) => s + p.moisture, 0) / Math.max(1, zPlants.length);
            const meta = getMoistureLevel(avg);
            return (
              <div className="mt-3 space-y-2.5 text-xs text-[#42594b]">
                <p className="leading-relaxed">{selectedZone.description}</p>
                <div className="flex justify-between border-t border-[#eaf1ec] pt-2">
                  <span>ความชื้นเฉลี่ย</span>
                  <span className="font-mono font-semibold tabular-nums" style={{ color: meta.textColor }}>
                    {avg.toFixed(1)}% ({meta.shortLabel})
                  </span>
                </div>
                <div className="flex justify-between">
                  <span>เกณฑ์อัตโนมัติ</span>
                  <span className="font-mono tabular-nums text-[#132219]">
                    {selectedZone.minMoisture}% – {selectedZone.targetMoisture}%
                  </span>
                </div>
                <div className="flex justify-between">
                  <span>ใช้น้ำวันนี้</span>
                  <span className="font-mono tabular-nums text-[#132219]">
                    {selectedZone.todayWaterLiters.toFixed(1)} ลิตร
                  </span>
                </div>
                {onToggleZoneSprinkler && (
                  <button
                    type="button"
                    onClick={() => onToggleZoneSprinkler(selectedZone.id)}
                    className={`mt-2 w-full rounded-lg px-3 py-2 text-xs font-medium text-white cursor-pointer ${
                      selectedZone.sprinklerActive ? 'bg-[#dc2626] hover:bg-[#b91c1c]' : 'bg-[#0284c7] hover:bg-[#0369a1]'
                    }`}
                  >
                    {selectedZone.sprinklerActive ? 'ปิดสปริงเกอร์โซนนี้' : 'เปิดสปริงเกอร์โซนนี้'}
                  </button>
                )}
              </div>
            );
          })()}

          {selected.type === 'tank' && (
            <div className="mt-3 space-y-2.5 text-xs text-[#42594b]">
              <div className="flex items-baseline justify-between">
                <span>ปริมาณน้ำคงเหลือ</span>
                <span className="font-mono text-lg font-semibold tabular-nums text-[#0284c7]">
                  {Math.round(farmState.tank.currentLiters)} L ({tankPct}%)
                </span>
              </div>
              <div className="h-2.5 overflow-hidden rounded-full bg-[#eaf1ec]">
                <div
                  className="h-full rounded-full transition-all"
                  style={{
                    width: `${tankPct}%`,
                    backgroundColor: tankPct <= farmState.tank.lowThresholdPct ? '#dc2626' : '#0284c7',
                  }}
                />
              </div>
              <p>เกณฑ์ป้องกันปั๊มน้ำแห้ง (Dry-run): ต่ำกว่า {farmState.tank.lowThresholdPct}%</p>
              {onRefillTank && (
                <button
                  type="button"
                  onClick={onRefillTank}
                  className="mt-1 w-full rounded-lg bg-[#0284c7] px-3 py-2 text-xs font-medium text-white hover:bg-[#0369a1] cursor-pointer"
                >
                  เติมน้ำเต็มถัง (จำลอง)
                </button>
              )}
            </div>
          )}

          {selected.type === 'pump' && (
            <div className="mt-3 space-y-2 text-xs text-[#42594b]">
              <div className="flex justify-between">
                <span>สถานะปั๊มน้ำ</span>
                <span className="font-semibold text-[#132219]">
                  {farmState.pump.emergencyStop
                    ? 'หยุดฉุกเฉิน'
                    : farmState.pump.lowWaterLocked
                      ? 'ล็อกป้องกันน้ำแห้ง'
                      : farmState.pump.isOn
                        ? 'กำลังทำงาน'
                        : 'พร้อมทำงาน (สแตนด์บาย)'}
                </span>
              </div>
              <div className="flex justify-between">
                <span>แรงดันท่อจ่าย</span>
                <span className="font-mono tabular-nums text-[#132219]">
                  {farmState.pump.pressureBar.toFixed(1)} bar
                </span>
              </div>
              <div className="flex justify-between">
                <span>อัตราการไหล</span>
                <span className="font-mono tabular-nums text-[#132219]">
                  {farmState.pump.isOn ? farmState.pump.flowRateLpm.toFixed(1) : '0.0'} ลิตร/นาที
                </span>
              </div>
              {onTogglePump && (
                <button
                  type="button"
                  onClick={onTogglePump}
                  className={`mt-2 w-full rounded-lg px-3 py-2 text-xs font-medium text-white cursor-pointer ${
                    farmState.pump.isOn ? 'bg-[#dc2626] hover:bg-[#b91c1c]' : 'bg-[#15803d] hover:bg-[#166534]'
                  }`}
                >
                  {farmState.pump.isOn ? 'ปิดปั๊มน้ำ' : 'เปิดปั๊มน้ำ'}
                </button>
              )}
            </div>
          )}

          {selected.type === 'weather' && (
            <div className="mt-3 space-y-2 text-xs text-[#42594b]">
              <div className="flex justify-between">
                <span>อุณหภูมิอากาศ</span>
                <span className="font-mono font-semibold tabular-nums text-[#132219]">
                  {farmState.environment.temperatureC.toFixed(1)} °C
                </span>
              </div>
              <div className="flex justify-between">
                <span>ความชื้นสัมพัทธ์อากาศ</span>
                <span className="font-mono font-semibold tabular-nums text-[#0284c7]">
                  {Math.round(farmState.environment.humidityPct)}% RH
                </span>
              </div>
              <div className="flex justify-between">
                <span>แหล่งพลังงาน</span>
                <span className="text-[#132219]">แผงโซลาร์เซลล์จำลอง 5V</span>
              </div>
              <p className="pt-1 text-[11px] text-[#667d6f]">
                หมายเหตุ: เป็นข้อมูลจำลองเพื่อการเรียนรู้ ยังไม่ได้เชื่อมต่อ DHT22 จริง
              </p>
            </div>
          )}
        </div>
      )}

      {/* Unified Collapsible Bottom Control Dock (Zero Viewport Occlusion) */}
      <div className="pointer-events-none absolute bottom-3 left-1/2 z-20 flex -translate-x-1/2 flex-col items-center">
        {!compact && (
          <button
            type="button"
            onClick={() => setDockOpen((v) => !v)}
            className="hud-panel pointer-events-auto mb-1.5 flex items-center gap-1 rounded-full px-3 py-1 text-[11px] font-medium text-[#132219] hover:bg-white cursor-pointer whitespace-nowrap"
          >
            {dockOpen ? <ChevronDown className="h-3.5 w-3.5" /> : <ChevronUp className="h-3.5 w-3.5" />}
            <span>{dockOpen ? 'ซ่อนแถบควบคุม' : 'แสดงแถบควบคุม'}</span>
          </button>
        )}

        {(dockOpen || compact) && (
          <div className="hud-panel pointer-events-auto flex max-w-[94vw] items-center gap-1 overflow-x-auto rounded-2xl px-2 py-1.5">
            <button
              type="button"
              onClick={() => cameraActionRef.current?.setPreset('iso')}
              className="rounded-xl px-2.5 py-1.5 text-xs font-medium text-[#132219] hover:bg-[#eaf1ec] whitespace-nowrap shrink-0 cursor-pointer"
            >
              Isometric
            </button>
            <button
              type="button"
              onClick={() => cameraActionRef.current?.setPreset('top')}
              className="rounded-xl px-2.5 py-1.5 text-xs font-medium text-[#132219] hover:bg-[#eaf1ec] whitespace-nowrap shrink-0 cursor-pointer"
            >
              Top View
            </button>
            {!compact && (
              <button
                type="button"
                onClick={() => cameraActionRef.current?.setPreset('equip')}
                className="rounded-xl px-2.5 py-1.5 text-xs font-medium text-[#132219] hover:bg-[#eaf1ec] whitespace-nowrap shrink-0 cursor-pointer"
              >
                ปั๊มและถังน้ำ
              </button>
            )}
            <div className="mx-1 h-4 w-px bg-[#d7e2db]" />
            <button
              type="button"
              onClick={() => cameraActionRef.current?.zoomBy(0.82)}
              aria-label="ขยายมุมมอง"
              className="rounded-xl p-1.5 text-[#132219] hover:bg-[#eaf1ec] cursor-pointer shrink-0"
            >
              <ZoomIn className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => cameraActionRef.current?.zoomBy(1.22)}
              aria-label="ย่อมุมมอง"
              className="rounded-xl p-1.5 text-[#132219] hover:bg-[#eaf1ec] cursor-pointer shrink-0"
            >
              <ZoomOut className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => cameraActionRef.current?.setPreset('reset')}
              aria-label="รีเซ็ตมุมกล้อง"
              className="rounded-xl p-1.5 text-[#132219] hover:bg-[#eaf1ec] cursor-pointer shrink-0"
            >
              <RotateCcw className="h-4 w-4" />
            </button>
            <div className="mx-1 h-4 w-px bg-[#d7e2db]" />
            <button
              type="button"
              onClick={() => setShowLabels((v) => !v)}
              className={`flex items-center gap-1 rounded-xl px-2.5 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer ${
                showLabels ? 'bg-[#15803d] text-white' : 'text-[#132219] hover:bg-[#eaf1ec]'
              }`}
            >
              {showLabels ? <Eye className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5" />}
              <Tag className="h-3.5 w-3.5 hidden sm:inline" />
              <span>ป้ายค่าความชื้น</span>
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
