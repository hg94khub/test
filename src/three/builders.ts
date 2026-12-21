import * as THREE from 'three';
import { PlantSpecies } from '../types/farm';
import { ProceduralTextureSet } from './textures';

function tagInteractive(
  group: THREE.Object3D,
  meta: Record<string, string>,
  proxyRadius: number,
  proxyHeight: number,
  clickables: THREE.Object3D[],
) {
  const proxy = new THREE.Mesh(
    new THREE.CylinderGeometry(proxyRadius, proxyRadius, proxyHeight, 10),
    new THREE.MeshBasicMaterial({ visible: false }),
  );
  proxy.position.y = proxyHeight / 2;
  proxy.layers.set(1);
  proxy.userData = meta;
  group.add(proxy);
  clickables.push(proxy);
}

export function buildPlantModel(
  species: PlantSpecies,
  plantId: string,
  zoneId: string,
  clickables: THREE.Object3D[],
): { group: THREE.Group; sensorLedMat: THREE.MeshStandardMaterial } {
  const group = new THREE.Group();
  const swayPivot = new THREE.Group();
  swayPivot.name = 'swayPivot';
  group.add(swayPivot);

  const stemMat = new THREE.MeshStandardMaterial({ color: 0x3f6e33, roughness: 0.8 });
  const leafDark = new THREE.MeshStandardMaterial({ color: 0x26632c, roughness: 0.65 });
  const leafBright = new THREE.MeshStandardMaterial({ color: 0x4b933b, roughness: 0.6 });
  const leafLime = new THREE.MeshStandardMaterial({ color: 0x67a842, roughness: 0.62 });
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x6d4c34, roughness: 0.92 });

  const makeShadow = (mesh: THREE.Mesh) => {
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    return mesh;
  };

  switch (species) {
    case 'marigold': {
      for (let i = 0; i < 5; i++) {
        const angle = (i / 5) * Math.PI * 2;
        const r = i === 0 ? 0 : 0.22;
        const h = i === 0 ? 0.68 : 0.5 + (i % 2) * 0.08;
        const stem = makeShadow(new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.032, h, 6), stemMat));
        stem.position.set(Math.cos(angle) * r, h / 2, Math.sin(angle) * r);
        swayPivot.add(stem);

        const leaves = makeShadow(new THREE.Mesh(new THREE.DodecahedronGeometry(0.14, 0), leafBright));
        leaves.scale.set(1.2, 0.6, 1.2);
        leaves.position.set(Math.cos(angle) * r, h * 0.45, Math.sin(angle) * r);
        swayPivot.add(leaves);

        const flowerMat = new THREE.MeshStandardMaterial({
          color: i % 2 === 0 ? 0xf59e0b : 0xfb923c,
          roughness: 0.55,
        });
        const blossom = makeShadow(new THREE.Mesh(new THREE.IcosahedronGeometry(0.14, 1), flowerMat));
        blossom.scale.set(1, 0.72, 1);
        blossom.position.set(Math.cos(angle) * r, h + 0.06, Math.sin(angle) * r);
        swayPivot.add(blossom);
      }
      break;
    }

    case 'rose': {
      const bush = makeShadow(new THREE.Mesh(new THREE.DodecahedronGeometry(0.36, 1), leafDark));
      bush.scale.set(1.05, 0.9, 1.05);
      bush.position.y = 0.34;
      swayPivot.add(bush);
      const roseMat = new THREE.MeshStandardMaterial({ color: 0xe11d48, roughness: 0.48 });
      const offsets: [number, number, number][] = [
        [0, 0.72, 0],
        [0.24, 0.58, 0.14],
        [-0.22, 0.6, 0.18],
        [0.12, 0.56, -0.24],
        [-0.18, 0.52, -0.18],
      ];
      offsets.forEach(([x, y, z]) => {
        const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.025, y, 5), stemMat);
        stem.position.set(x * 0.85, y / 2, z * 0.85);
        swayPivot.add(stem);
        const bud = makeShadow(new THREE.Mesh(new THREE.DodecahedronGeometry(0.11, 1), roseMat));
        bud.position.set(x, y + 0.04, z);
        swayPivot.add(bud);
      });
      break;
    }

    case 'lavender': {
      const tuft = makeShadow(new THREE.Mesh(new THREE.SphereGeometry(0.3, 10, 8), new THREE.MeshStandardMaterial({ color: 0x5c7f67, roughness: 0.8 })));
      tuft.scale.set(1.15, 0.6, 1.15);
      tuft.position.y = 0.18;
      swayPivot.add(tuft);
      const lavMat = new THREE.MeshStandardMaterial({ color: 0x8b5cf6, roughness: 0.65 });
      for (let i = 0; i < 9; i++) {
        const angle = (i / 9) * Math.PI * 2;
        const tilt = 0.15 + (i % 3) * 0.1;
        const stalk = new THREE.Group();
        stalk.position.set(Math.cos(angle) * 0.12, 0.18, Math.sin(angle) * 0.12);
        stalk.rotation.z = Math.cos(angle) * tilt;
        stalk.rotation.x = Math.sin(angle) * tilt;
        const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.018, 0.55, 5), stemMat);
        stem.position.y = 0.27;
        stalk.add(stem);
        const spike = makeShadow(new THREE.Mesh(new THREE.ConeGeometry(0.055, 0.28, 6), lavMat));
        spike.position.y = 0.58;
        stalk.add(spike);
        swayPivot.add(stalk);
      }
      break;
    }

    case 'hibiscus': {
      const mainStem = makeShadow(new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.06, 0.5, 7), trunkMat));
      mainStem.position.y = 0.25;
      swayPivot.add(mainStem);
      const canopy = makeShadow(new THREE.Mesh(new THREE.DodecahedronGeometry(0.42, 1), leafBright));
      canopy.scale.set(1.1, 0.9, 1.1);
      canopy.position.y = 0.6;
      swayPivot.add(canopy);
      const bloomMat = new THREE.MeshStandardMaterial({ color: 0xf43f5e, roughness: 0.45 });
      const centerMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.4 });
      for (let i = 0; i < 4; i++) {
        const a = (i / 4) * Math.PI * 2 + 0.4;
        const bloom = makeShadow(new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.05, 0.06, 5), bloomMat));
        bloom.position.set(Math.cos(a) * 0.3, 0.72 + (i % 2) * 0.14, Math.sin(a) * 0.3);
        bloom.rotation.z = Math.cos(a) * 0.5;
        bloom.rotation.x = Math.sin(a) * 0.5;
        swayPivot.add(bloom);
        const pistil = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.16, 5), centerMat);
        pistil.position.set(Math.cos(a) * 0.32, 0.78 + (i % 2) * 0.14, Math.sin(a) * 0.32);
        swayPivot.add(pistil);
      }
      break;
    }

    case 'monstera': {
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        const h = 0.55 + (i % 3) * 0.14;
        const petiole = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.03, h, 5), stemMat);
        petiole.position.set(Math.cos(a) * 0.12, h / 2, Math.sin(a) * 0.12);
        petiole.rotation.z = -Math.cos(a) * 0.32;
        petiole.rotation.x = Math.sin(a) * 0.32;
        swayPivot.add(petiole);

        const leafShape = makeShadow(new THREE.Mesh(new THREE.SphereGeometry(0.28, 8, 6), leafDark));
        leafShape.scale.set(1.0, 0.14, 1.35);
        leafShape.position.set(Math.cos(a) * 0.34, h * 0.85, Math.sin(a) * 0.34);
        leafShape.rotation.y = -a + Math.PI / 2;
        leafShape.rotation.x = 0.4;
        swayPivot.add(leafShape);
      }
      break;
    }

    case 'fern': {
      for (let i = 0; i < 10; i++) {
        const a = (i / 10) * Math.PI * 2;
        const frond = makeShadow(new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.68, 5), i % 2 === 0 ? leafBright : leafLime));
        frond.scale.set(1, 1, 0.35);
        frond.position.set(Math.cos(a) * 0.25, 0.28, Math.sin(a) * 0.25);
        frond.rotation.z = -Math.cos(a) * 0.95;
        frond.rotation.x = Math.sin(a) * 0.95;
        frond.rotation.y = -a;
        swayPivot.add(frond);
      }
      break;
    }

    case 'ficus': {
      const trunk = makeShadow(new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.08, 0.85, 8), trunkMat));
      trunk.position.y = 0.42;
      swayPivot.add(trunk);
      const lowTier = makeShadow(new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.44, 0.42, 10), leafDark));
      lowTier.position.y = 0.8;
      swayPivot.add(lowTier);
      const topTier = makeShadow(new THREE.Mesh(new THREE.SphereGeometry(0.32, 10, 8), leafBright));
      topTier.position.y = 1.18;
      swayPivot.add(topTier);
      break;
    }

    case 'pothos': {
      const base = makeShadow(new THREE.Mesh(new THREE.DodecahedronGeometry(0.36, 1), leafLime));
      base.scale.set(1.25, 0.55, 1.25);
      base.position.y = 0.22;
      swayPivot.add(base);
      const top = makeShadow(new THREE.Mesh(new THREE.DodecahedronGeometry(0.26, 1), leafBright));
      top.scale.set(1.05, 0.65, 1.05);
      top.position.set(0.06, 0.38, -0.04);
      swayPivot.add(top);
      break;
    }

    case 'tomato': {
      // Wooden stake support
      const stake = makeShadow(new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.028, 1.15, 6), new THREE.MeshStandardMaterial({ color: 0xa67c52, roughness: 0.9 })));
      stake.position.y = 0.57;
      swayPivot.add(stake);
      const foliage = makeShadow(new THREE.Mesh(new THREE.DodecahedronGeometry(0.36, 1), leafBright));
      foliage.scale.set(0.95, 1.25, 0.95);
      foliage.position.y = 0.56;
      swayPivot.add(foliage);
      const tomMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.28, metalness: 0.05 });
      const spots: [number, number, number][] = [
        [0.24, 0.58, 0.16],
        [-0.22, 0.48, 0.2],
        [0.14, 0.78, -0.2],
        [-0.2, 0.72, -0.14],
        [0.08, 0.4, 0.28],
      ];
      spots.forEach(([x, y, z]) => {
        const tom = makeShadow(new THREE.Mesh(new THREE.SphereGeometry(0.085, 8, 8), tomMat));
        tom.position.set(x, y, z);
        swayPivot.add(tom);
      });
      break;
    }

    case 'lettuce': {
      const coreMat = new THREE.MeshStandardMaterial({ color: 0x84cc16, roughness: 0.6 });
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        const leaf = makeShadow(new THREE.Mesh(new THREE.SphereGeometry(0.18, 8, 6), i % 2 === 0 ? coreMat : leafLime));
        leaf.scale.set(1.1, 0.42, 0.85);
        leaf.position.set(Math.cos(a) * 0.18, 0.14, Math.sin(a) * 0.18);
        leaf.rotation.z = -Math.cos(a) * 0.45;
        leaf.rotation.x = Math.sin(a) * 0.45;
        swayPivot.add(leaf);
      }
      const heart = makeShadow(new THREE.Mesh(new THREE.SphereGeometry(0.16, 8, 6), coreMat));
      heart.scale.set(1, 0.8, 1);
      heart.position.y = 0.2;
      swayPivot.add(heart);
      break;
    }

    case 'basil': {
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.024, 0.44, 5), stemMat);
        stem.position.set(Math.cos(a) * 0.14, 0.22, Math.sin(a) * 0.14);
        swayPivot.add(stem);
        const cluster = makeShadow(new THREE.Mesh(new THREE.DodecahedronGeometry(0.14, 0), leafDark));
        cluster.position.set(Math.cos(a) * 0.14, 0.42, Math.sin(a) * 0.14);
        swayPivot.add(cluster);
      }
      break;
    }

    case 'chili': {
      const bush = makeShadow(new THREE.Mesh(new THREE.DodecahedronGeometry(0.32, 1), leafBright));
      bush.scale.set(1, 1.05, 1);
      bush.position.y = 0.36;
      swayPivot.add(bush);
      const chiliMat = new THREE.MeshStandardMaterial({ color: 0xef4444, roughness: 0.3 });
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        const pepper = new THREE.Mesh(new THREE.ConeGeometry(0.032, 0.16, 5), chiliMat);
        pepper.position.set(Math.cos(a) * 0.25, 0.38 + (i % 2) * 0.14, Math.sin(a) * 0.25);
        pepper.rotation.x = Math.PI;
        pepper.rotation.z = Math.cos(a) * 0.35;
        swayPivot.add(pepper);
      }
      break;
    }

    case 'lime':
    case 'guava':
    case 'kumquat':
    case 'papaya': {
      const isPapaya = species === 'papaya';
      const trunkH = isPapaya ? 1.55 : 1.05;
      const trunk = makeShadow(new THREE.Mesh(new THREE.CylinderGeometry(isPapaya ? 0.08 : 0.065, isPapaya ? 0.12 : 0.1, trunkH, 8), trunkMat));
      trunk.position.y = trunkH / 2;
      swayPivot.add(trunk);

      if (isPapaya) {
        for (let i = 0; i < 7; i++) {
          const a = (i / 7) * Math.PI * 2;
          const pet = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.025, 0.65, 5), stemMat);
          pet.position.set(Math.cos(a) * 0.26, trunkH + 0.12, Math.sin(a) * 0.26);
          pet.rotation.z = -Math.cos(a) * 1.1;
          pet.rotation.x = Math.sin(a) * 1.1;
          swayPivot.add(pet);
          const leaf = makeShadow(new THREE.Mesh(new THREE.SphereGeometry(0.24, 7, 5), leafBright));
          leaf.scale.set(1.25, 0.18, 0.8);
          leaf.position.set(Math.cos(a) * 0.52, trunkH + 0.25, Math.sin(a) * 0.52);
          leaf.rotation.y = -a;
          swayPivot.add(leaf);
        }
        const fruitMat = new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.4 });
        for (let i = 0; i < 4; i++) {
          const a = (i / 4) * Math.PI * 2;
          const f = makeShadow(new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 8), fruitMat));
          f.scale.set(0.8, 1.35, 0.8);
          f.position.set(Math.cos(a) * 0.15, trunkH - 0.18, Math.sin(a) * 0.15);
          swayPivot.add(f);
        }
      } else {
        const crownA = makeShadow(new THREE.Mesh(new THREE.DodecahedronGeometry(0.56, 1), leafDark));
        crownA.position.y = trunkH + 0.22;
        swayPivot.add(crownA);
        const crownB = makeShadow(new THREE.Mesh(new THREE.DodecahedronGeometry(0.38, 1), leafBright));
        crownB.position.set(0.18, trunkH + 0.52, 0.08);
        swayPivot.add(crownB);
        const crownC = makeShadow(new THREE.Mesh(new THREE.DodecahedronGeometry(0.35, 1), leafLime));
        crownC.position.set(-0.22, trunkH + 0.44, -0.1);
        swayPivot.add(crownC);

        const fruitColor = species === 'lime' ? 0x84cc16 : species === 'kumquat' ? 0xf59e0b : 0xbef264;
        const fruitMat = new THREE.MeshStandardMaterial({ color: fruitColor, roughness: 0.35 });
        for (let i = 0; i < 5; i++) {
          const a = (i / 5) * Math.PI * 2 + 0.3;
          const fruit = makeShadow(new THREE.Mesh(new THREE.SphereGeometry(0.085, 8, 8), fruitMat));
          fruit.position.set(Math.cos(a) * 0.45, trunkH + 0.12 + (i % 2) * 0.22, Math.sin(a) * 0.45);
          swayPivot.add(fruit);
        }
      }
      break;
    }
  }

  // Soil Moisture Sensor Probe next to each plant
  const probeGroup = new THREE.Group();
  probeGroup.position.set(0.46, 0, 0.32);
  const prongMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, metalness: 0.85, roughness: 0.25 });
  const p1 = new THREE.Mesh(new THREE.BoxGeometry(0.015, 0.18, 0.025), prongMat);
  p1.position.set(-0.025, 0.06, 0);
  const p2 = new THREE.Mesh(new THREE.BoxGeometry(0.015, 0.18, 0.025), prongMat);
  p2.position.set(0.025, 0.06, 0);
  const cap = new THREE.Mesh(
    new THREE.BoxGeometry(0.11, 0.14, 0.06),
    new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.5, metalness: 0.2 }),
  );
  cap.position.y = 0.2;
  const sensorLedMat = new THREE.MeshStandardMaterial({
    color: 0x15803d,
    emissive: 0x15803d,
    emissiveIntensity: 0.9,
    roughness: 0.3,
  });
  const ledRing = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.025, 10), sensorLedMat);
  ledRing.position.y = 0.285;
  probeGroup.add(p1, p2, cap, ledRing);
  group.add(probeGroup);

  // Hit proxy for clicking the plant
  tagInteractive(
    group,
    { type: 'plant', plantId, zoneId },
    0.58,
    species === 'lime' || species === 'guava' || species === 'kumquat' || species === 'papaya' ? 1.85 : 0.95,
    clickables,
  );

  // Hit proxy for sensor probe
  const sensorProxy = new THREE.Mesh(
    new THREE.CylinderGeometry(0.18, 0.18, 0.42, 8),
    new THREE.MeshBasicMaterial({ visible: false }),
  );
  sensorProxy.position.set(0.46, 0.21, 0.32);
  sensorProxy.layers.set(1);
  sensorProxy.userData = { type: 'sensor', plantId, zoneId };
  group.add(sensorProxy);
  clickables.push(sensorProxy);

  return { group, sensorLedMat };
}

export function buildSprinklerAssembly(): { group: THREE.Group; rotor: THREE.Group; nozzleTipY: number } {
  const group = new THREE.Group();
  const pipeMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.45, metalness: 0.1 });
  const accentMat = new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.35, metalness: 0.2 });
  const brassMat = new THREE.MeshStandardMaterial({ color: 0xc29b3c, roughness: 0.28, metalness: 0.85 });

  const baseCollar = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.13, 0.08, 12), accentMat);
  baseCollar.position.y = 0.04;
  group.add(baseCollar);

  const riser = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.048, 0.56, 10), pipeMat);
  riser.position.y = 0.32;
  riser.castShadow = true;
  group.add(riser);

  const rotor = new THREE.Group();
  rotor.position.y = 0.62;
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.065, 0.12, 12), brassMat);
  rotor.add(hub);

  const armL = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.026, 0.34, 8), accentMat);
  armL.rotation.z = Math.PI / 2 - 0.32;
  armL.position.set(-0.15, 0.05, 0);
  const armR = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.026, 0.34, 8), accentMat);
  armR.rotation.z = -Math.PI / 2 + 0.32;
  armR.position.set(0.15, 0.05, 0);
  rotor.add(armL, armR);
  group.add(rotor);

  return { group, rotor, nozzleTipY: 0.7 };
}

export function buildWaterTankStation(
  textures: ProceduralTextureSet,
  clickables: THREE.Object3D[],
): { group: THREE.Group; waterLevelMesh: THREE.Mesh } {
  const group = new THREE.Group();

  // Concrete equipment pad
  const pad = new THREE.Mesh(
    new THREE.BoxGeometry(2.6, 0.16, 2.6),
    new THREE.MeshStandardMaterial({ color: 0xd4dad5, roughness: 0.85 }),
  );
  pad.position.y = 0.08;
  pad.receiveShadow = true;
  group.add(pad);

  // Steel stand frame
  const steelMat = new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.75, roughness: 0.38 });
  const legOffsets: [number, number][] = [
    [-0.78, -0.78],
    [0.78, -0.78],
    [-0.78, 0.78],
    [0.78, 0.78],
  ];
  legOffsets.forEach(([lx, lz]) => {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.12, 1.05, 0.12), steelMat);
    leg.position.set(lx, 0.68, lz);
    leg.castShadow = true;
    group.add(leg);
  });

  const deck = new THREE.Mesh(new THREE.CylinderGeometry(1.12, 1.12, 0.12, 20), steelMat);
  deck.position.y = 1.22;
  deck.castShadow = true;
  group.add(deck);

  // Ribbed polyethylene water tank
  const tankBody = new THREE.Mesh(
    new THREE.CylinderGeometry(0.98, 0.98, 2.05, 24),
    new THREE.MeshStandardMaterial({
      map: textures.tankRib,
      roughness: 0.38,
      metalness: 0.08,
    }),
  );
  tankBody.position.y = 2.3;
  tankBody.castShadow = true;
  tankBody.receiveShadow = true;
  group.add(tankBody);

  // Domed top lid
  const dome = new THREE.Mesh(
    new THREE.SphereGeometry(0.98, 24, 10, 0, Math.PI * 2, 0, Math.PI / 2),
    new THREE.MeshStandardMaterial({ color: 0x1e6091, roughness: 0.35 }),
  );
  dome.scale.set(1, 0.28, 1);
  dome.position.y = 3.32;
  dome.castShadow = true;
  group.add(dome);

  const cap = new THREE.Mesh(
    new THREE.CylinderGeometry(0.28, 0.3, 0.14, 14),
    new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.45 }),
  );
  cap.position.y = 3.6;
  group.add(cap);

  // Translucent front sight-glass window showing real-time water level
  const glassFrame = new THREE.Mesh(
    new THREE.BoxGeometry(0.32, 1.78, 0.12),
    new THREE.MeshStandardMaterial({ color: 0x0f172a, metalness: 0.5, roughness: 0.4 }),
  );
  glassFrame.position.set(0, 2.28, 0.96);
  group.add(glassFrame);

  const backing = new THREE.Mesh(
    new THREE.BoxGeometry(0.22, 1.66, 0.08),
    new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.6 }),
  );
  backing.position.set(0, 2.28, 0.99);
  group.add(backing);

  const waterGeo = new THREE.BoxGeometry(0.2, 1.62, 0.1);
  waterGeo.translate(0, 0.81, 0); // bottom-pivot scaling!
  const waterLevelMesh = new THREE.Mesh(
    waterGeo,
    new THREE.MeshStandardMaterial({
      color: 0x0ea5e9,
      emissive: 0x0369a1,
      emissiveIntensity: 0.25,
      roughness: 0.12,
      metalness: 0.1,
    }),
  );
  waterLevelMesh.position.set(0, 1.47, 1.015);
  group.add(waterLevelMesh);

  // Brass outlet flange
  const flange = new THREE.Mesh(
    new THREE.CylinderGeometry(0.14, 0.14, 0.22, 12),
    new THREE.MeshStandardMaterial({ color: 0xc29b3c, metalness: 0.85, roughness: 0.28 }),
  );
  flange.rotation.z = Math.PI / 2;
  flange.position.set(1.04, 1.42, 0);
  group.add(flange);

  tagInteractive(group, { type: 'tank' }, 1.25, 3.7, clickables);
  return { group, waterLevelMesh };
}

export function buildPumpStation(
  textures: ProceduralTextureSet,
  clickables: THREE.Object3D[],
): {
  group: THREE.Group;
  pumpLedMat: THREE.MeshStandardMaterial;
  gaugeNeedle: THREE.Mesh;
  fanBlade: THREE.Mesh;
} {
  const group = new THREE.Group();

  // Concrete base
  const pad = new THREE.Mesh(
    new THREE.BoxGeometry(2.3, 0.16, 1.9),
    new THREE.MeshStandardMaterial({ color: 0xd4dad5, roughness: 0.85 }),
  );
  pad.position.y = 0.08;
  pad.receiveShadow = true;
  group.add(pad);

  // Steel skid
  const skid = new THREE.Mesh(
    new THREE.BoxGeometry(1.5, 0.1, 0.9),
    new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.75, roughness: 0.4 }),
  );
  skid.position.set(-0.2, 0.21, 0);
  skid.castShadow = true;
  group.add(skid);

  // Centrifugal pump motor body
  const motorMat = new THREE.MeshStandardMaterial({ color: 0x0369a1, metalness: 0.55, roughness: 0.3 });
  const motor = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.75, 16), motorMat);
  motor.rotation.z = Math.PI / 2;
  motor.position.set(-0.42, 0.54, 0);
  motor.castShadow = true;
  group.add(motor);

  // Motor cooling fins
  for (let i = -2; i <= 2; i++) {
    const fin = new THREE.Mesh(
      new THREE.CylinderGeometry(0.32, 0.32, 0.03, 16),
      new THREE.MeshStandardMaterial({ color: 0x075985, metalness: 0.65, roughness: 0.32 }),
    );
    fin.rotation.z = Math.PI / 2;
    fin.position.set(-0.42 + i * 0.11, 0.54, 0);
    group.add(fin);
  }

  // Spinning impeller indicator fan on rear of motor
  const fanBlade = new THREE.Mesh(
    new THREE.BoxGeometry(0.05, 0.42, 0.12),
    new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.35 }),
  );
  fanBlade.position.set(-0.84, 0.54, 0);
  group.add(fanBlade);

  // Impeller volute housing
  const volute = new THREE.Mesh(
    new THREE.CylinderGeometry(0.32, 0.32, 0.26, 16),
    new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.75, roughness: 0.3 }),
  );
  volute.rotation.z = Math.PI / 2;
  volute.position.set(0.14, 0.54, 0);
  volute.castShadow = true;
  group.add(volute);

  // Pressure gauge on outlet pipe
  const gaugeStem = new THREE.Mesh(
    new THREE.CylinderGeometry(0.03, 0.03, 0.34, 8),
    new THREE.MeshStandardMaterial({ color: 0xc29b3c, metalness: 0.85, roughness: 0.25 }),
  );
  gaugeStem.position.set(0.14, 0.96, 0);
  group.add(gaugeStem);

  const gaugeBody = new THREE.Mesh(
    new THREE.CylinderGeometry(0.19, 0.19, 0.07, 18),
    new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.8, roughness: 0.2 }),
  );
  gaugeBody.rotation.x = Math.PI / 2;
  gaugeBody.position.set(0.14, 1.24, 0);
  group.add(gaugeBody);

  const dialFace = new THREE.Mesh(
    new THREE.CircleGeometry(0.16, 18),
    new THREE.MeshStandardMaterial({ map: textures.gaugeDial, roughness: 0.4 }),
  );
  dialFace.position.set(0.14, 1.24, 0.04);
  group.add(dialFace);

  const needleGeo = new THREE.BoxGeometry(0.018, 0.13, 0.012);
  needleGeo.translate(0, 0.05, 0);
  const gaugeNeedle = new THREE.Mesh(
    needleGeo,
    new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.35 }),
  );
  gaugeNeedle.position.set(0.14, 1.24, 0.05);
  gaugeNeedle.rotation.z = 1.9;
  group.add(gaugeNeedle);

  // IoT ESP32 Relay Control Cabinet
  const pole = new THREE.Mesh(
    new THREE.CylinderGeometry(0.045, 0.045, 1.35, 8),
    new THREE.MeshStandardMaterial({ color: 0x475569, metalness: 0.7, roughness: 0.35 }),
  );
  pole.position.set(0.75, 0.8, -0.35);
  pole.castShadow = true;
  group.add(pole);

  const box = new THREE.Mesh(
    new THREE.BoxGeometry(0.56, 0.66, 0.32),
    new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.42, metalness: 0.15 }),
  );
  box.position.set(0.75, 1.28, -0.35);
  box.castShadow = true;
  group.add(box);

  const pumpLedMat = new THREE.MeshStandardMaterial({
    color: 0x94a3b8,
    emissive: 0x0f172a,
    emissiveIntensity: 0.4,
    roughness: 0.25,
  });
  const led = new THREE.Mesh(new THREE.SphereGeometry(0.05, 10, 10), pumpLedMat);
  led.position.set(0.75, 1.44, -0.175);
  group.add(led);

  const antenna = new THREE.Mesh(
    new THREE.CylinderGeometry(0.015, 0.02, 0.32, 6),
    new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.4 }),
  );
  antenna.position.set(0.92, 1.76, -0.35);
  group.add(antenna);

  tagInteractive(group, { type: 'pump' }, 1.15, 1.85, clickables);
  return { group, pumpLedMat, gaugeNeedle, fanBlade };
}

export function buildWeatherStation(
  textures: ProceduralTextureSet,
  clickables: THREE.Object3D[],
): THREE.Group {
  const group = new THREE.Group();
  const base = new THREE.Mesh(
    new THREE.CylinderGeometry(0.32, 0.38, 0.14, 12),
    new THREE.MeshStandardMaterial({ color: 0xcbd5d0, roughness: 0.85 }),
  );
  base.position.y = 0.07;
  group.add(base);

  const pole = new THREE.Mesh(
    new THREE.CylinderGeometry(0.05, 0.06, 2.5, 10),
    new THREE.MeshStandardMaterial({ color: 0x64748b, metalness: 0.8, roughness: 0.3 }),
  );
  pole.position.y = 1.32;
  pole.castShadow = true;
  group.add(pole);

  // Louvered DHT22 radiation shield
  const whitePlastic = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.38 });
  for (let i = 0; i < 4; i++) {
    const disc = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.22, 0.06, 12), whitePlastic);
    disc.position.set(0.24, 2.0 + i * 0.08, 0);
    group.add(disc);
  }
  const arm = new THREE.Mesh(
    new THREE.BoxGeometry(0.28, 0.04, 0.04),
    new THREE.MeshStandardMaterial({ color: 0x475569, metalness: 0.7, roughness: 0.35 }),
  );
  arm.position.set(0.12, 2.1, 0);
  group.add(arm);

  // Solar panel
  const panelFrame = new THREE.Mesh(
    new THREE.BoxGeometry(0.84, 0.05, 0.56),
    new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.65, roughness: 0.35 }),
  );
  panelFrame.position.set(-0.08, 2.62, 0.14);
  panelFrame.rotation.x = 0.42;
  panelFrame.castShadow = true;
  group.add(panelFrame);

  const panelCells = new THREE.Mesh(
    new THREE.BoxGeometry(0.76, 0.02, 0.48),
    new THREE.MeshStandardMaterial({ map: textures.solar, metalness: 0.4, roughness: 0.2 }),
  );
  panelCells.position.set(-0.08, 2.65, 0.14);
  panelCells.rotation.x = 0.42;
  group.add(panelCells);

  tagInteractive(group, { type: 'weather' }, 0.6, 2.9, clickables);
  return group;
}
