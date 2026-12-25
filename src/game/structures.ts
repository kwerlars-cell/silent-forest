import * as THREE from 'three';
import { TextureLibrary } from './textures';
import type { BlueprintId, ToolId } from './types';

export function buildStructureMesh(
  id: BlueprintId,
  tex: TextureLibrary,
  isGhost = false,
  valid = true
): THREE.Group {
  const g = new THREE.Group();

  const woodMat = isGhost
    ? new THREE.MeshStandardMaterial({
        color: valid ? 0x34d399 : 0xef4444,
        transparent: true,
        opacity: 0.42,
        roughness: 0.6,
      })
    : new THREE.MeshStandardMaterial({
        map: tex.planks.map,
        bumpMap: tex.planks.bumpMap,
        bumpScale: 0.06,
        roughness: 0.88,
      });

  const logMat = isGhost
    ? woodMat
    : new THREE.MeshStandardMaterial({
        map: tex.bark.map,
        bumpMap: tex.bark.bumpMap,
        bumpScale: 0.07,
        roughness: 0.92,
      });

  const stoneMat = isGhost
    ? woodMat
    : new THREE.MeshStandardMaterial({
        map: tex.rock.map,
        roughness: 0.95,
      });

  const clothMat = isGhost
    ? woodMat
    : new THREE.MeshStandardMaterial({ color: 0xb9aa8c, roughness: 0.95, side: THREE.DoubleSide });

  if (id === 'campfire') {
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const st = new THREE.Mesh(new THREE.DodecahedronGeometry(0.18, 0), stoneMat);
      st.position.set(Math.cos(a) * 0.62, 0.11, Math.sin(a) * 0.62);
      st.castShadow = !isGhost;
      g.add(st);
    }
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2 + 0.35;
      const l = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 0.72, 6), logMat);
      l.position.set(Math.cos(a) * 0.18, 0.16, Math.sin(a) * 0.18);
      l.rotation.z = Math.PI * 0.32;
      l.rotation.y = a;
      g.add(l);
    }
    if (!isGhost) {
      const flame = new THREE.Mesh(
        new THREE.ConeGeometry(0.24, 0.68, 7),
        new THREE.MeshBasicMaterial({ color: 0xff8a2b, transparent: true, opacity: 0.9 })
      );
      flame.position.y = 0.38;
      flame.name = 'flame';
      g.add(flame);

      const light = new THREE.PointLight(0xff8a3d, 3.8, 16, 1.5);
      light.position.y = 0.7;
      light.name = 'fireLight';
      g.add(light);
    }
    return g;
  }

  if (id === 'shelter') {
    // Lean-to survival shelter
    const base = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.14, 2.2), woodMat);
    base.position.y = 0.07;
    base.receiveShadow = !isGhost;
    g.add(base);

    const roof = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.12, 2.8), woodMat);
    roof.position.set(0, 1.12, -0.15);
    roof.rotation.x = 0.55;
    roof.castShadow = !isGhost;
    g.add(roof);

    for (const sx of [-1.1, 1.1]) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.09, 1.85, 6), logMat);
      post.position.set(sx, 0.92, 0.85);
      post.castShadow = !isGhost;
      g.add(post);
    }
    const tarp = new THREE.Mesh(new THREE.PlaneGeometry(2.5, 1.9), clothMat);
    tarp.position.set(0, 1.24, -0.2);
    tarp.rotation.x = -Math.PI / 2 + 0.55;
    g.add(tarp);
    return g;
  }

  if (id === 'cabin') {
    const floor = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.25, 4.2), woodMat);
    floor.position.y = 0.12;
    floor.receiveShadow = !isGhost;
    g.add(floor);

    const back = new THREE.Mesh(new THREE.BoxGeometry(4.2, 2.4, 0.24), logMat);
    back.position.set(0, 1.35, -1.98);
    back.castShadow = !isGhost;
    g.add(back);

    for (const sx of [-1.98, 1.98]) {
      const side = new THREE.Mesh(new THREE.BoxGeometry(0.24, 2.4, 4.2), logMat);
      side.position.set(sx, 1.35, 0);
      side.castShadow = !isGhost;
      g.add(side);
    }

    // Roof slopes
    for (const side of [-1, 1]) {
      const r = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.18, 4.7), woodMat);
      r.position.set(side * 1.1, 2.95, 0);
      r.rotation.z = -side * 0.42;
      r.castShadow = !isGhost;
      g.add(r);
    }
    return g;
  }

  if (id === 'log_wall') {
    for (let i = -3; i <= 3; i++) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.16, 2.1, 6), logMat);
      post.position.set(i * 0.34, 1.05, 0);
      post.castShadow = !isGhost;
      g.add(post);
    }
    return g;
  }

  if (id === 'drying_rack') {
    for (const sx of [-0.9, 0.9]) {
      const p = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, 1.6, 5), logMat);
      p.position.set(sx, 0.8, 0);
      g.add(p);
    }
    const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 2.0, 5), logMat);
    bar.rotation.z = Math.PI / 2;
    bar.position.y = 1.48;
    g.add(bar);
    if (!isGhost) {
      const meatMat = new THREE.MeshStandardMaterial({ color: 0x8f3328, roughness: 0.7 });
      for (const mx of [-0.4, 0, 0.4]) {
        const m = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.32, 0.08), meatMat);
        m.position.set(mx, 1.18, 0);
        g.add(m);
      }
    }
    return g;
  }

  // water_collector
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
    const p = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.05, 1.1, 5), logMat);
    p.position.set(Math.cos(a) * 0.55, 0.55, Math.sin(a) * 0.55);
    g.add(p);
  }
  const funnel = new THREE.Mesh(new THREE.ConeGeometry(0.75, 0.42, 8, 1, true), clothMat);
  funnel.rotation.x = Math.PI;
  funnel.position.y = 0.92;
  g.add(funnel);
  return g;
}

export function createHeldToolMesh(tool: ToolId, tex: TextureLibrary): THREE.Group {
  const g = new THREE.Group();
  const handleMat = new THREE.MeshStandardMaterial({
    map: tex.planks.map,
    roughness: 0.8,
  });

  if (tool === 'axe' || tool === 'stone_axe') {
    const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.03, 0.82, 7), handleMat);
    handle.position.y = 0.1;
    g.add(handle);

    const bladeMat =
      tool === 'axe'
        ? new THREE.MeshStandardMaterial({ color: 0xb8c0c8, metalness: 0.8, roughness: 0.28 })
        : new THREE.MeshStandardMaterial({ map: tex.rock.map, roughness: 0.92 });
    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.17, 0.24), bladeMat);
    blade.position.set(0, 0.42, -0.09);
    g.add(blade);
    return g;
  }

  if (tool === 'spear') {
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.022, 1.35, 6), handleMat);
    shaft.rotation.x = -Math.PI * 0.42;
    shaft.position.set(0, 0.08, -0.25);
    g.add(shaft);
    const tip = new THREE.Mesh(
      new THREE.ConeGeometry(0.045, 0.2, 6),
      new THREE.MeshStandardMaterial({ color: 0xaab2ba, metalness: 0.7, roughness: 0.35 })
    );
    tip.rotation.x = -Math.PI * 0.92;
    tip.position.set(0, 0.24, -0.92);
    g.add(tip);
    return g;
  }

  if (tool === 'torch') {
    const stick = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.03, 0.7, 6), handleMat);
    g.add(stick);
    const cloth = new THREE.Mesh(
      new THREE.SphereGeometry(0.065, 6, 6),
      new THREE.MeshStandardMaterial({ color: 0x3b2c20, roughness: 0.95 })
    );
    cloth.position.y = 0.36;
    g.add(cloth);
    const flame = new THREE.Mesh(
      new THREE.ConeGeometry(0.07, 0.2, 6),
      new THREE.MeshBasicMaterial({ color: 0xff9a33 })
    );
    flame.position.y = 0.47;
    flame.name = 'heldFlame';
    g.add(flame);
    const pl = new THREE.PointLight(0xff8e36, 2.2, 11, 1.5);
    pl.position.y = 0.5;
    pl.name = 'heldLight';
    g.add(pl);
    return g;
  }

  // lighter
  const body = new THREE.Mesh(
    new THREE.BoxGeometry(0.06, 0.095, 0.03),
    new THREE.MeshStandardMaterial({ color: 0xd0d4d8, metalness: 0.85, roughness: 0.22 })
  );
  g.add(body);
  const flame = new THREE.Mesh(
    new THREE.ConeGeometry(0.022, 0.075, 5),
    new THREE.MeshBasicMaterial({ color: 0xffb347 })
  );
  flame.position.y = 0.085;
  flame.name = 'heldFlame';
  g.add(flame);
  const pl = new THREE.PointLight(0xffa044, 1.4, 8, 1.6);
  pl.position.y = 0.1;
  pl.name = 'heldLight';
  g.add(pl);
  return g;
}

export function createLogPickupMesh(tex: TextureLibrary): THREE.Mesh {
  const geo = new THREE.CylinderGeometry(0.14, 0.16, 1.35, 7);
  geo.rotateZ(Math.PI / 2);
  const mat = new THREE.MeshStandardMaterial({
    map: tex.bark.map,
    bumpMap: tex.bark.bumpMap,
    bumpScale: 0.06,
    roughness: 0.92,
  });
  const m = new THREE.Mesh(geo, mat);
  m.castShadow = true;
  m.receiveShadow = true;
  return m;
}
