import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

interface HeroFloorplan3DProps {
  completedStations: boolean[]; // length 7
}

interface RoomGlowTarget {
  floorMat: THREE.MeshStandardMaterial;
  trimMat: THREE.MeshStandardMaterial;
}

/**
 * Isometric 3D apartment floor plan behind the Hero:
 * - Dark teal low walls & architectural slab
 * - Composite furniture blocks in ivory and sage
 * - Faint grid floor & drifting star dots
 * - Slow rotation + gentle mouse tilt with exponential damping
 * - Each of the 7 rooms glows brass when its corresponding station is done
 * - Graceful static gradient fallback when WebGL is unavailable
 */
export default function HeroFloorplan3D({ completedStations }: HeroFloorplan3DProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const completedRef = useRef<boolean[]>(completedStations);
  const [webglFailed, setWebglFailed] = useState(false);

  useEffect(() => {
    completedRef.current = completedStations;
  }, [completedStations]);

  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce), (max-width: 680px)').matches) return;
    const container = mountRef.current;
    if (!container) return;

    // Detect WebGL support & software WebGL guard
    let isSoftwareGl = false;
    try {
      const probeCanvas = document.createElement('canvas');
      const gl = probeCanvas.getContext('webgl2') || probeCanvas.getContext('webgl');
      if (!gl) {
        setWebglFailed(true);
        return;
      }
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
      const gpu = String(gl.getParameter(param) ?? '');
      gl.getExtension('WEBGL_lose_context')?.loseContext();
      isSoftwareGl = /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    } catch {
      setWebglFailed(true);
      return;
    }

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        alpha: true,
        powerPreference: 'high-performance',
      });
    } catch {
      setWebglFailed(true);
      return;
    }

    const width = Math.max(1, container.clientWidth);
    const height = Math.max(1, container.clientHeight);

    renderer.setSize(width, height);
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 1.5));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05;
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.fog = new THREE.FogExp2(0x071a1c, 0.042);

    // Studio environment reflection for brass & matte teal depth
    const pmrem = new THREE.PMREMGenerator(renderer);
    const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTex;
    pmrem.dispose();

    // Isometric orthographic-feeling perspective camera
    const aspect = width / height;
    const frustum = 11.5;
    const camera = new THREE.OrthographicCamera(
      (-frustum * aspect) / 2,
      (frustum * aspect) / 2,
      frustum / 2,
      -frustum / 2,
      0.1,
      100
    );
    camera.position.set(11.5, 11.2, 11.5);
    camera.lookAt(0, -0.3, 0);

    // Warm key + cool hemisphere lighting rig
    const hemi = new THREE.HemisphereLight(0x7cb6b2, 0x061618, 0.72);
    scene.add(hemi);

    const keyLight = new THREE.DirectionalLight(0xf6dfb2, 1.35);
    keyLight.position.set(9, 15, 8);
    if (!isSoftwareGl) {
      keyLight.castShadow = true;
      keyLight.shadow.mapSize.set(1024, 1024);
      keyLight.shadow.camera.left = -8;
      keyLight.shadow.camera.right = 8;
      keyLight.shadow.camera.top = 8;
      keyLight.shadow.camera.bottom = -8;
      keyLight.shadow.bias = -0.0005;
      keyLight.shadow.normalBias = 0.02;
    }
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0x3a8a8e, 0.65);
    rimLight.position.set(-10, 8, -9);
    scene.add(rimLight);

    const rootGroup = new THREE.Group();
    rootGroup.position.set(0.8, -0.4, 0);
    scene.add(rootGroup);

    // Faint architectural grid floor
    const gridHelper = new THREE.GridHelper(28, 28, 0x265256, 0x123235);
    gridHelper.position.y = -0.22;
    const gridMats = Array.isArray(gridHelper.material) ? gridHelper.material : [gridHelper.material];
    gridMats.forEach((m) => {
      m.transparent = true;
      m.opacity = 0.34;
      m.polygonOffset = true;
      m.polygonOffsetFactor = -1;
      m.polygonOffsetUnits = -1;
    });
    rootGroup.add(gridHelper);

    // Shared materials
    const slabMat = new THREE.MeshStandardMaterial({
      color: 0x0b2628,
      roughness: 0.88,
      metalness: 0.08,
    });
    const wallMat = new THREE.MeshStandardMaterial({
      color: 0x133c3f,
      roughness: 0.68,
      metalness: 0.14,
    });
    const wallCapMat = new THREE.MeshStandardMaterial({
      color: 0x2a5458,
      roughness: 0.45,
      metalness: 0.25,
    });
    const ivoryMat = new THREE.MeshStandardMaterial({
      color: 0xe6dfd1,
      roughness: 0.72,
      metalness: 0.04,
    });
    const sageMat = new THREE.MeshStandardMaterial({
      color: 0x6e958d,
      roughness: 0.62,
      metalness: 0.06,
    });
    const woodMat = new THREE.MeshStandardMaterial({
      color: 0x9b8258,
      roughness: 0.55,
      metalness: 0.18,
    });

    // Base plinth slab
    const basePlinth = new THREE.Mesh(new THREE.BoxGeometry(8.6, 0.24, 6.6), slabMat);
    basePlinth.position.set(0, -0.1, 0);
    basePlinth.receiveShadow = true;
    rootGroup.add(basePlinth);

    // 7 distinct apartment zones corresponding to Stations 1..7
    const roomSpecs = [
      { x: -1.8, z: 1.1, w: 3.4, d: 2.8 }, // 1. Living room
      { x: 1.5, z: 1.5, w: 2.6, d: 2.0 }, // 2. Dining area
      { x: 3.1, z: -0.6, w: 2.0, d: 2.2 }, // 3. Kitchen
      { x: -1.8, z: -1.6, w: 3.2, d: 2.4 }, // 4. Master bedroom
      { x: 1.1, z: -1.6, w: 2.2, d: 2.4 }, // 5. Second bedroom
      { x: -3.8, z: 1.1, w: 0.9, d: 2.6 }, // 6. Balcony
      { x: 3.1, z: -2.3, w: 2.0, d: 1.2 }, // 7. Bath & utility
    ];

    const roomGlowTargets: RoomGlowTarget[] = [];

    roomSpecs.forEach((spec) => {
      const floorMat = new THREE.MeshStandardMaterial({
        color: 0x0f2f31,
        emissive: new THREE.Color(0xd4af6a),
        emissiveIntensity: 0.0,
        roughness: 0.82,
        metalness: 0.12,
      });
      const floorMesh = new THREE.Mesh(new THREE.BoxGeometry(spec.w - 0.12, 0.05, spec.d - 0.12), floorMat);
      floorMesh.position.set(spec.x, 0.045, spec.z);
      floorMesh.receiveShadow = true;
      rootGroup.add(floorMesh);

      const trimMat = new THREE.MeshStandardMaterial({
        color: 0x2a5458,
        emissive: new THREE.Color(0xd4af6a),
        emissiveIntensity: 0.0,
        roughness: 0.35,
        metalness: 0.65,
      });
      const trim = new THREE.Mesh(new THREE.BoxGeometry(spec.w - 0.08, 0.03, spec.d - 0.08), trimMat);
      trim.position.set(spec.x, 0.028, spec.z);
      rootGroup.add(trim);

      roomGlowTargets.push({ floorMat, trimMat });
    });

    // Helper to build a low architectural wall with top cap
    const addWall = (x: number, z: number, w: number, d: number, h = 0.82) => {
      const grp = new THREE.Group();
      const body = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), wallMat);
      body.position.y = h / 2 + 0.02;
      body.castShadow = true;
      body.receiveShadow = true;
      const cap = new THREE.Mesh(new THREE.BoxGeometry(w + 0.02, 0.05, d + 0.02), wallCapMat);
      cap.position.y = h + 0.045;
      grp.add(body, cap);
      grp.position.set(x, 0, z);
      rootGroup.add(grp);
    };

    // Outer perimeter low walls (with balcony opening & entrance gap)
    addWall(0.1, -3.15, 8.2, 0.16);
    addWall(0.2, 2.75, 7.6, 0.16);
    addWall(4.15, -0.2, 0.16, 6.0);
    addWall(-3.45, -1.65, 0.16, 3.0);
    addWall(-4.22, 1.1, 0.12, 2.6, 0.42); // Balcony parapet

    // Interior partition walls
    addWall(-0.15, -1.65, 0.14, 2.8, 0.72);
    addWall(2.1, -1.65, 0.14, 2.8, 0.72);
    addWall(-1.8, -0.28, 3.2, 0.14, 0.72);
    addWall(1.4, -0.35, 1.6, 0.14, 0.72);
    addWall(3.1, -1.7, 1.9, 0.14, 0.72);

    // Composite furniture assemblies (ivory + sage + warm brass accents)
    // 1. Living room: L-sofa + cushions + coffee table + rug
    const livingGroup = new THREE.Group();
    const rug = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.025, 1.5), sageMat);
    rug.position.set(-1.7, 0.085, 1.15);
    const sofaBase = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.24, 0.62), ivoryMat);
    sofaBase.position.set(-1.7, 0.2, 0.55);
    const sofaBack = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.42, 0.16), ivoryMat);
    sofaBack.position.set(-1.7, 0.34, 0.28);
    const sofaChaise = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.24, 1.05), ivoryMat);
    sofaChaise.position.set(-2.3, 0.2, 0.85);
    const coffeeTable = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.14, 0.5), woodMat);
    coffeeTable.position.set(-1.55, 0.16, 1.35);
    livingGroup.add(rug, sofaBase, sofaBack, sofaChaise, coffeeTable);
    rootGroup.add(livingGroup);

    // 2. Dining: Table + 4 chairs
    const diningGroup = new THREE.Group();
    const diningTop = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.07, 0.82), ivoryMat);
    diningTop.position.set(1.35, 0.42, 1.5);
    const diningPedestal = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.36, 0.35), woodMat);
    diningPedestal.position.set(1.35, 0.22, 1.5);
    diningGroup.add(diningTop, diningPedestal);
    [
      [0.95, 1.02],
      [1.75, 1.02],
      [0.95, 1.98],
      [1.75, 1.98],
    ].forEach(([cx, cz]) => {
      const chair = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.3, 0.28), sageMat);
      chair.position.set(cx, 0.21, cz);
      diningGroup.add(chair);
    });
    rootGroup.add(diningGroup);

    // 3. Kitchen: L-counter + island block
    const kitchenGroup = new THREE.Group();
    const counterA = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.44, 0.48), ivoryMat);
    counterA.position.set(3.2, 0.28, -1.35);
    const counterB = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.44, 1.4), ivoryMat);
    counterB.position.set(3.75, 0.28, -0.5);
    const island = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.42, 0.42), sageMat);
    island.position.set(2.9, 0.27, -0.35);
    kitchenGroup.add(counterA, counterB, island);
    rootGroup.add(kitchenGroup);

    // 4. Master Bedroom: Bed + headboard + 2 side tables + sage throw
    const bed1Group = new THREE.Group();
    const bed1Frame = new THREE.Mesh(new THREE.BoxGeometry(1.35, 0.24, 1.55), ivoryMat);
    bed1Frame.position.set(-1.85, 0.19, -1.85);
    const bed1Head = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.52, 0.12), woodMat);
    bed1Head.position.set(-1.85, 0.34, -2.62);
    const bed1Throw = new THREE.Mesh(new THREE.BoxGeometry(1.37, 0.06, 0.52), sageMat);
    bed1Throw.position.set(-1.85, 0.32, -1.42);
    const side1 = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.28, 0.32), woodMat);
    side1.position.set(-2.75, 0.21, -2.42);
    const side2 = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.28, 0.32), woodMat);
    side2.position.set(-0.95, 0.21, -2.42);
    bed1Group.add(bed1Frame, bed1Head, bed1Throw, side1, side2);
    rootGroup.add(bed1Group);

    // 5. Second Bedroom: Bed + desk
    const bed2Group = new THREE.Group();
    const bed2Frame = new THREE.Mesh(new THREE.BoxGeometry(1.05, 0.22, 1.4), ivoryMat);
    bed2Frame.position.set(1.05, 0.18, -1.9);
    const bed2Throw = new THREE.Mesh(new THREE.BoxGeometry(1.07, 0.05, 0.45), sageMat);
    bed2Throw.position.set(1.05, 0.3, -1.52);
    const desk = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.36, 0.36), woodMat);
    desk.position.set(1.1, 0.24, -0.75);
    bed2Group.add(bed2Frame, bed2Throw, desk);
    rootGroup.add(bed2Group);

    // 6. Balcony: Planter boxes
    [0.35, 1.1, 1.85].forEach((bz) => {
      const pot = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.26, 0.32), woodMat);
      pot.position.set(-3.82, 0.19, bz);
      const foliage = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.24, 0.24), sageMat);
      foliage.position.set(-3.82, 0.4, bz);
      rootGroup.add(pot, foliage);
    });

    // 7. Bath vanity
    const vanity = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.34, 0.42), ivoryMat);
    vanity.position.set(3.1, 0.23, -2.65);
    rootGroup.add(vanity);

    // Drifting star dots
    const starCount = 120;
    const starPositions = new Float32Array(starCount * 3);
    for (let i = 0; i < starCount; i++) {
      starPositions[i * 3] = (Math.random() - 0.5) * 24;
      starPositions[i * 3 + 1] = Math.random() * 7 + 0.5;
      starPositions[i * 3 + 2] = (Math.random() - 0.5) * 24;
    }
    const starGeo = new THREE.BufferGeometry();
    starGeo.setAttribute('position', new THREE.BufferAttribute(starPositions, 3));
    const starMat = new THREE.PointsMaterial({
      color: 0xd4af6a,
      size: 2.2,
      sizeAttenuation: false,
      transparent: true,
      opacity: 0.42,
    });
    const stars = new THREE.Points(starGeo, starMat);
    scene.add(stars);

    // Gentle mouse tilt tracking
    let targetMouseX = 0;
    let targetMouseY = 0;
    let currentTiltX = 0;
    let currentTiltZ = 0;

    const onPointerMove = (e: PointerEvent) => {
      const nx = (e.clientX / Math.max(1, window.innerWidth)) * 2 - 1;
      const ny = (e.clientY / Math.max(1, window.innerHeight)) * 2 - 1;
      targetMouseX = nx;
      targetMouseY = ny;
    };
    window.addEventListener('pointermove', onPointerMove, { passive: true });

    const onResize = () => {
      if (!container) return;
      const w = Math.max(1, container.clientWidth);
      const h = Math.max(1, container.clientHeight);
      const asp = w / h;
      camera.left = (-frustum * asp) / 2;
      camera.right = (frustum * asp) / 2;
      camera.top = frustum / 2;
      camera.bottom = -frustum / 2;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener('resize', onResize);

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    const clock = new THREE.Clock();
    const baseFloorColor = new THREE.Color(0x0f2f31);
    const doneFloorColor = new THREE.Color(0x4c4428);

    let frameId = 0;
    let disposed = false;

    const afterDraw = (cb: () => void) => {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      if (typeof gl.fenceSync === 'function') {
        const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
        gl.flush();
        const poll = () => {
          if (disposed) return;
          const status = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
          if (status === gl.UNSIGNALED) {
            frameId = window.setTimeout(poll, 8);
          } else {
            if (sync) gl.deleteSync(sync);
            frameId = window.setTimeout(cb, 80);
          }
        };
        frameId = window.setTimeout(poll, 8);
      } else {
        frameId = window.setTimeout(cb, 90);
      }
    };

    const tick = () => {
      if (disposed) return;
      const delta = Math.min(0.1, clock.getDelta());
      const elapsed = clock.getElapsedTime();

      // Very slow architectural orbit + gentle damped mouse tilt
      currentTiltX = THREE.MathUtils.damp(currentTiltX, targetMouseY * 0.08, 3.2, delta);
      currentTiltZ = THREE.MathUtils.damp(currentTiltZ, -targetMouseX * 0.08, 3.2, delta);

      rootGroup.rotation.y = elapsed * 0.065 + targetMouseX * 0.06;
      rootGroup.rotation.x = currentTiltX;
      rootGroup.rotation.z = currentTiltZ;

      // Drift star dots slowly
      stars.rotation.y = elapsed * 0.018;
      stars.position.y = Math.sin(elapsed * 0.35) * 0.25;

      // Smoothly illuminate rooms in brass when their station is complete
      const doneFlags = completedRef.current;
      for (let i = 0; i < roomGlowTargets.length; i++) {
        const isDone = Boolean(doneFlags[i]);
        const targetEmissive = isDone ? 0.55 : 0.0;
        const targetTrimEmissive = isDone ? 0.85 : 0.0;
        roomGlowTargets[i].floorMat.emissiveIntensity = THREE.MathUtils.damp(
          roomGlowTargets[i].floorMat.emissiveIntensity,
          targetEmissive,
          4.0,
          delta
        );
        roomGlowTargets[i].trimMat.emissiveIntensity = THREE.MathUtils.damp(
          roomGlowTargets[i].trimMat.emissiveIntensity,
          targetTrimEmissive,
          4.0,
          delta
        );
        roomGlowTargets[i].floorMat.color.lerp(isDone ? doneFloorColor : baseFloorColor, Math.min(1, delta * 3.5));
      }

      renderer.render(scene, camera);
      if (isSoftwareGl) {
        afterDraw(tick);
      } else {
        frameId = window.requestAnimationFrame(tick);
      }
    };

    tick();

    return () => {
      disposed = true;
      window.cancelAnimationFrame(frameId);
      window.clearTimeout(frameId);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('resize', onResize);

      scene.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) {
          const m = obj as THREE.Mesh;
          m.geometry.dispose();
          if (Array.isArray(m.material)) {
            m.material.forEach((mat) => mat.dispose());
          } else {
            m.material.dispose();
          }
        }
      });
      starGeo.dispose();
      starMat.dispose();
      envTex.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  if (webglFailed) {
    return (
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 overflow-hidden"
        style={{
          background:
            'radial-gradient(circle at 72% 38%, rgba(212, 175, 106, 0.14), transparent 52%), radial-gradient(circle at 22% 72%, rgba(42, 84, 88, 0.35), transparent 60%), linear-gradient(160deg, #071A1C 0%, #0D292B 55%, #071A1C 100%)',
        }}
      />
    );
  }

  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
      <div ref={mountRef} className="h-full w-full opacity-55" />
      {/* Low-contrast readability veil so headline text stays sharp */}
      <div
        className="absolute inset-0"
        style={{
          background:
            'linear-gradient(90deg, rgba(7,26,28,0.88) 0%, rgba(7,26,28,0.62) 52%, rgba(7,26,28,0.45) 100%), linear-gradient(180deg, rgba(7,26,28,0.28) 0%, rgba(7,26,28,0.12) 60%, rgba(7,26,28,0.96) 100%)',
        }}
      />
    </div>
  );
}
