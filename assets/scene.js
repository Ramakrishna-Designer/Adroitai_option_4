import * as THREE from './vendor/three.module.js';

// Architecture of Intelligence. All geometry and studio illumination are local
// and procedural: no model, HDR, texture or remote rendering dependency.
const canvas = document.getElementById('architecture-canvas');
const stage = canvas?.closest('.architecture-stage');
const motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
const smallScreen = window.matchMedia('(max-width: 767px)').matches;
let renderer, scene, camera, sculpture, observer, resizeObserver, classObserver;
let frame = 0, disposed = false, started = false, visible = true, ready = false;
let environment, lastTime = 0, startTime = 0, averageFrame = 16, qualityAdjusted = false;
let pointerX = 0, pointerY = 0, smoothX = 0, smoothY = 0, scrollProgress = 0;
const parts = [];
const geometries = new Set();
const materials = new Set();
const textures = new Set();
const listeners = [];
const clamp = THREE.MathUtils.clamp;
const palette = { emerald: 0x064e3b, jade: 0x10b981, copper: 0xb8734f, champagne: 0xe8c99b, ivory: 0xf8f5ec, dark: 0x071713 };
const isStill = () => motionQuery.matches || document.documentElement.classList.contains('motion-paused');
const trackGeometry = geometry => (geometries.add(geometry), geometry);
const trackMaterial = material => (materials.add(material), material);
function listen(target, event, callback, options) {
  target.addEventListener(event, callback, options);
  listeners.push(() => target.removeEventListener(event, callback, options));
}
function mesh(geometry, material, parent = sculpture) {
  const object = new THREE.Mesh(trackGeometry(geometry), material);
  parent.add(object);
  return object;
}
function assemble(object, delay, rise = 1.5, twist = 0) {
  parts.push({ object, delay, rise, twist, position: object.position.clone(), rotation: object.rotation.clone() });
  return object;
}
function roundedSlab(width, depth, height, radius = .15) {
  const shape = new THREE.Shape();
  const x = -width / 2, y = -depth / 2, r = radius;
  shape.moveTo(x + r, y);
  shape.lineTo(x + width - r, y);
  shape.quadraticCurveTo(x + width, y, x + width, y + r);
  shape.lineTo(x + width, y + depth - r);
  shape.quadraticCurveTo(x + width, y + depth, x + width - r, y + depth);
  shape.lineTo(x + r, y + depth);
  shape.quadraticCurveTo(x, y + depth, x, y + depth - r);
  shape.lineTo(x, y + r);
  shape.quadraticCurveTo(x, y, x + r, y);
  const geometry = new THREE.ExtrudeGeometry(shape, { depth: height, bevelEnabled: true, bevelThickness: .025, bevelSize: .025, bevelSegments: 2, curveSegments: 8, steps: 1 });
  geometry.rotateX(-Math.PI / 2);
  geometry.translate(0, -height / 2, 0);
  return geometry;
}
function portalGeometry(width, height, rim, depth) {
  const outer = new THREE.Shape();
  const r = width / 2, spring = height - r;
  outer.moveTo(-r, 0);
  outer.lineTo(-r, spring);
  outer.absarc(0, spring, r, Math.PI, 0, true);
  outer.lineTo(r, 0);
  outer.lineTo(r - rim, 0);
  outer.lineTo(r - rim, spring);
  outer.absarc(0, spring, r - rim, 0, Math.PI, false);
  outer.lineTo(-r + rim, 0);
  outer.closePath();
  const geometry = new THREE.ExtrudeGeometry(outer, { depth, bevelEnabled: true, bevelSize: .035, bevelThickness: .035, bevelSegments: 3, curveSegments: smallScreen ? 18 : 32 });
  geometry.translate(0, 0, -depth / 2);
  return geometry;
}
function ribbonGeometry() {
  // An open, ascending fold with a deliberate flat cross section. This is a
  // custom architectural ribbon surface, not a torus or prebuilt primitive.
  const count = smallScreen ? 88 : 150;
  const points = [];
  for (let i = 0; i <= count; i++) {
    const t = i / count;
    const angle = t * Math.PI * 2.0 - .5;
    points.push(new THREE.Vector3(Math.cos(angle) * (1.35 - .3 * t), .65 + t * 4.5, Math.sin(angle) * 1.25));
  }
  const curve = new THREE.CatmullRomCurve3(points);
  const positions = [], uvs = [], indices = [];
  for (let i = 0; i <= count; i++) {
    const t = i / count, point = curve.getPointAt(t), tangent = curve.getTangentAt(t);
    const radial = new THREE.Vector3(point.x, .25, point.z).normalize();
    const across = new THREE.Vector3().crossVectors(tangent, radial).normalize();
    const width = .27 + .13 * Math.sin(t * Math.PI);
    for (let side = -1; side <= 1; side += 2) {
      const vertex = point.clone().addScaledVector(across, width * side);
      positions.push(vertex.x, vertex.y, vertex.z);
      uvs.push(t * 5, (side + 1) / 2);
    }
    if (i < count) {
      const a = i * 2;
      indices.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}
function buildStudio() {
  const studio = new THREE.Scene();
  studio.background = new THREE.Color(0xb9c7b9);
  const box = new THREE.Mesh(new THREE.BoxGeometry(30, 25, 30), new THREE.MeshBasicMaterial({ color: 0x809e8a, side: THREE.BackSide }));
  studio.add(box);
  const panels = [
    [0xfff6e1, 7, 12, -8, 8, 3],
    [0xffffff, 5, 11, 7, 5, 1],
    [0x98f3cd, 9, 8, 1, 8, -8],
    [0xe8c99b, 4, 14, -2, 3, 10],
  ];
  for (const [color, width, height, x, y, z] of panels) {
    const lightPanel = new THREE.Mesh(new THREE.PlaneGeometry(width, height), new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide }));
    lightPanel.material.color.multiplyScalar(3);
    lightPanel.position.set(x, y, z);
    lightPanel.lookAt(0, 2, 0);
    studio.add(lightPanel);
  }
  const pmrem = new THREE.PMREMGenerator(renderer);
  environment = pmrem.fromScene(studio, .04, .1, 80, { size: smallScreen ? 128 : 256 });
  scene.environment = environment.texture;
  scene.environmentIntensity = .95;
  pmrem.dispose();
  studio.traverse(object => { object.geometry?.dispose(); object.material?.dispose(); });
}
function buildScene() {
  sculpture = new THREE.Group();
  scene.add(sculpture);
  const copper = trackMaterial(new THREE.MeshPhysicalMaterial({ color: palette.copper, metalness: .96, roughness: .25, clearcoat: .7, clearcoatRoughness: .2, side: THREE.DoubleSide }));
  const gold = trackMaterial(new THREE.MeshStandardMaterial({ color: palette.champagne, metalness: .85, roughness: .29 }));
  const stone = trackMaterial(new THREE.MeshStandardMaterial({ color: palette.emerald, metalness: .32, roughness: .32 }));
  const black = trackMaterial(new THREE.MeshStandardMaterial({ color: palette.dark, metalness: .5, roughness: .26 }));
  const glass = trackMaterial(new THREE.MeshPhysicalMaterial({ color: 0x46b68b, metalness: .05, roughness: .09, transmission: smallScreen ? .45 : .8, thickness: .6, ior: 1.46, attenuationColor: new THREE.Color(palette.emerald), attenuationDistance: 2.7, clearcoat: 1, clearcoatRoughness: .05, envMapIntensity: 1.4 }));
  const mint = trackMaterial(new THREE.MeshStandardMaterial({ color: 0xc4f5df, metalness: .25, roughness: .28, emissive: 0x10b981, emissiveIntensity: .06 }));

  const foundation = mesh(roundedSlab(5.2, 4.3, .2, .35), black);
  foundation.position.y = -.22;
  foundation.rotation.y = -.12;
  assemble(foundation, 0, .3);
  const trim = mesh(roundedSlab(5.1, 4.2, .055, .32), gold);
  trim.position.y = -.09;
  trim.rotation.y = -.12;
  assemble(trim, .04, .3);
  const base = mesh(roundedSlab(4.9, 4, .16, .28), stone);
  base.position.y = .02;
  base.rotation.y = -.12;
  assemble(base, .1, .35);

  const rearArch = mesh(portalGeometry(3.55, 4.45, .19, .25), copper);
  rearArch.position.set(-.4, .14, -.78);
  rearArch.rotation.y = -.2;
  assemble(rearArch, .2, 2.7, -.25);
  const innerArch = mesh(portalGeometry(2.75, 3.8, .085, .14), gold);
  innerArch.position.set(-.4, .14, -.74);
  innerArch.rotation.y = -.2;
  assemble(innerArch, .31, 2.2, -.14);

  // Elevated emerald floors with transparent structural fins.
  const pavilion = new THREE.Group();
  sculpture.add(pavilion);
  pavilion.position.set(.45, .2, .1);
  pavilion.rotation.y = .18;
  for (let i = 0; i < 3; i++) {
    const floor = mesh(roundedSlab(1.85 - i * .12, 1.65 - i * .08, .105, .07), glass, pavilion);
    floor.position.y = .62 + i * .9;
    assemble(floor, .4 + i * .12, 1.4 + i * .25, .16);
    const edge = mesh(new THREE.BoxGeometry(1.8 - i * .12, .025, .028), gold, pavilion);
    edge.position.set(0, .67 + i * .9, .82 - i * .04);
    assemble(edge, .55 + i * .12, 1.5);
  }
  for (let i = 0; i < 5; i++) {
    const fin = mesh(new THREE.BoxGeometry(.08, 3.05 - Math.abs(i - 2) * .21, 1.45), glass, pavilion);
    fin.position.set(-.76 + i * .38, 1.55 - Math.abs(i - 2) * .105, -.12);
    assemble(fin, .42 + i * .08, 2.1, .12);
  }
  const roof = mesh(roundedSlab(1.95, 1.6, .075, .06), copper, pavilion);
  roof.position.y = 3.15;
  assemble(roof, .98, 2.6);

  const ribbon = mesh(ribbonGeometry(), copper);
  ribbon.position.set(-.15, .04, -.05);
  ribbon.rotation.y = -.3;
  assemble(ribbon, .55, 2, -.38);

  // A glass facade shifts the silhouette away from a symmetrical central core.
  const facade = mesh(new THREE.BoxGeometry(.19, 2.2, 1.3), glass);
  facade.position.set(-1.75, 1.28, .5);
  facade.rotation.y = -.55;
  assemble(facade, .75, 1.9, -.18);
  for (let i = 0; i < 4; i++) {
    const bar = mesh(new THREE.BoxGeometry(.035, 2.25, .035), gold);
    bar.position.set(-2.05 + i * .2, 1.28, .17 + i * .29);
    assemble(bar, .82 + i * .05, 1.8);
  }

  // Rectilinear satellites are deliberate architectural components, not particles.
  const satelliteData = [[1.92, 1.1, .4, .5, .7], [-1.68, 3.25, -.15, .4, .44], [1.1, 4.05, .1, .56, .34]];
  for (let i = 0; i < satelliteData.length; i++) {
    const [x, y, z, w, h] = satelliteData[i];
    const block = mesh(new THREE.BoxGeometry(w, h, .3), i === 1 ? gold : glass);
    block.position.set(x, y, z);
    block.rotation.set(.04, -.25 + i * .22, .05);
    assemble(block, 1 + i * .13, 1.2, .25);
  }

  const stepGeometry = trackGeometry(new THREE.BoxGeometry(.64, .09, .28));
  for (let i = 0; i < 6; i++) {
    const step = new THREE.Mesh(stepGeometry, i === 5 ? gold : mint);
    sculpture.add(step);
    step.position.set(.7 + i * .17, .15 + i * .11, 1.76 - i * .22);
    assemble(step, .25 + i * .07, .55);
  }

  const ambient = new THREE.HemisphereLight(0xfff5de, 0x164e3a, 2.8);
  scene.add(ambient);
  const key = new THREE.DirectionalLight(0xffecd1, 4.2);
  key.position.set(-4, 7, 6);
  scene.add(key);
  const rim = new THREE.DirectionalLight(0xaaf8cf, 3);
  rim.position.set(3, 5, -5);
  scene.add(rim);
  const reflection = new THREE.PointLight(0xffd2a3, 22, 15, 2);
  reflection.position.set(2, 5, 4);
  scene.add(reflection);
  scene.userData.reflection = reflection;

  // Custom atmospheric shader gives the object a soft grounded halo. Its
  // animation is intentionally nearly imperceptible and has no blue component.
  const groundMaterial = trackMaterial(new THREE.ShaderMaterial({
    transparent: true, depthWrite: false,
    uniforms: { uTime: { value: 0 }, uStill: { value: 0 } },
    vertexShader: 'varying vec2 vUv; void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}',
    fragmentShader: `precision highp float;
      varying vec2 vUv; uniform float uTime; uniform float uStill;
      void main(){
        vec2 p=(vUv-.5)*2.0;
        float d=length(p*vec2(.9,1.08));
        float core=exp(-d*d*4.7);
        float sweep=sin(p.x*4.0+p.y*2.0+uTime*.15)*(1.0-uStill)*.035;
        vec3 green=vec3(.025,.25,.16), copper=vec3(.51,.28,.13);
        vec3 color=mix(green,copper,smoothstep(-.7,.9,p.x+sweep));
        gl_FragColor=vec4(color,core*.2*(1.0-smoothstep(.3,1.0,d)));
      }`
  }));
  const ground = mesh(new THREE.PlaneGeometry(11, 9), groundMaterial, scene);
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = -.4;
  ground.renderOrder = -1;
  scene.userData.groundMaterial = groundMaterial;
}
function resize() {
  if (!renderer || disposed) return;
  const width = Math.max(1, stage.clientWidth), height = Math.max(1, stage.clientHeight);
  renderer.setSize(width, height, false);
  camera.aspect = width / height;
  camera.fov = width / height < .9 ? 40 : 32;
  camera.updateProjectionMatrix();
  requestFrame();
}
function readScroll() {
  if (!stage) return;
  const rect = stage.getBoundingClientRect();
  scrollProgress = clamp(-rect.top / Math.max(1, rect.height), 0, 1);
  requestFrame();
}
function requestFrame() {
  if (!frame && !disposed && started && visible && !document.hidden) frame = requestAnimationFrame(render);
}
function render(now) {
  frame = 0;
  if (disposed || !visible || document.hidden || !renderer) return;
  if (!startTime) startTime = now;
  const still = isStill();
  const elapsed = (now - startTime) / 1000;
  const dt = lastTime ? Math.min(40, now - lastTime) : 16;
  lastTime = now;
  averageFrame = averageFrame * .98 + dt * .02;
  if (!qualityAdjusted && elapsed > 4.5 && averageFrame > 28) {
    qualityAdjusted = true;
    renderer.setPixelRatio(smallScreen ? .7 : .9);
    renderer.transmissionResolutionScale = .45;
    resize();
  }
  smoothX += ((still ? 0 : pointerX) - smoothX) * .045;
  smoothY += ((still ? 0 : pointerY) - smoothY) * .045;
  for (const part of parts) {
    const progress = still ? 1 : clamp((elapsed - part.delay) / 1.65, 0, 1);
    const eased = 1 - Math.pow(1 - progress, 4);
    const offset = 1 - eased;
    part.object.position.copy(part.position);
    part.object.position.y += offset * part.rise;
    part.object.rotation.copy(part.rotation);
    part.object.rotation.y += offset * part.twist;
    part.object.scale.setScalar(Math.max(.001, .75 + .25 * eased));
    part.object.visible = progress > .003;
  }
  const scroll = still ? 0 : scrollProgress;
  sculpture.rotation.y = -.28 + smoothX * .09 + scroll * .27 + (still ? 0 : Math.sin(elapsed * .16) * .025);
  sculpture.rotation.x = smoothY * .025;
  sculpture.position.y = (still ? 0 : Math.sin(elapsed * .65) * .035) - scroll * .12;
  camera.position.set(7.9 + smoothX * .28 - scroll * 1.2, 6.1 + smoothY * .18 + scroll * .95, 10.3 - scroll * .6);
  camera.lookAt(0, 2.08 + scroll * .12, 0);
  scene.userData.groundMaterial.uniforms.uTime.value = elapsed;
  scene.userData.groundMaterial.uniforms.uStill.value = still ? 1 : 0;
  scene.userData.reflection.position.x = still ? 2 : 2 + Math.sin(elapsed * .27) * 1.6;
  try {
    renderer.render(scene, camera);
    if (!ready) {
      ready = true;
      stage.classList.remove('webgl-failed');
      stage.classList.add('webgl-ready');
      canvas.dataset.scene = 'ready';
      stage.dispatchEvent(new CustomEvent('architecture-ready', { bubbles: true }));
    }
  } catch (error) {
    fail();
    return;
  }
  if (!still) requestFrame();
}
function fail() {
  stage?.classList.remove('webgl-ready');
  stage?.classList.add('webgl-failed');
  if (canvas) canvas.dataset.scene = 'fallback';
  dispose();
}
function dispose() {
  if (disposed) return;
  disposed = true;
  cancelAnimationFrame(frame);
  observer?.disconnect();
  resizeObserver?.disconnect();
  classObserver?.disconnect();
  listeners.forEach(remove => remove());
  geometries.forEach(geometry => geometry.dispose());
  materials.forEach(material => material.dispose());
  textures.forEach(texture => texture.dispose());
  environment?.dispose();
  renderer?.dispose();
}
function initialize() {
  if (started || disposed || !canvas || !stage) return;
  started = true;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: !smallScreen, powerPreference: smallScreen ? 'low-power' : 'high-performance', stencil: false });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, smallScreen ? .9 : 1.25));
    renderer.setClearColor(0x000000, 0);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.1;
    renderer.transmissionResolutionScale = smallScreen ? .5 : .7;
    scene = new THREE.Scene();
    camera = new THREE.PerspectiveCamera(35, 1, .1, 70);
    buildStudio();
    buildScene();
    resize();
    resizeObserver = new ResizeObserver(resize);
    resizeObserver.observe(stage);
    classObserver = new MutationObserver(requestFrame);
    classObserver.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });
    listen(stage, 'pointermove', event => {
      if (event.pointerType === 'touch' || isStill()) return;
      const rect = stage.getBoundingClientRect();
      pointerX = clamp((event.clientX - rect.left) / rect.width * 2 - 1, -1, 1);
      pointerY = clamp((event.clientY - rect.top) / rect.height * 2 - 1, -1, 1);
    }, { passive: true });
    listen(stage, 'pointerleave', () => { pointerX = pointerY = 0; });
    listen(window, 'scroll', readScroll, { passive: true });
    listen(window, 'resize', resize, { passive: true });
    listen(document, 'visibilitychange', () => { lastTime = 0; requestFrame(); });
    listen(motionQuery, 'change', requestFrame);
    listen(canvas, 'webglcontextlost', event => { event.preventDefault(); fail(); });
    listen(window, 'pagehide', dispose, { once: true });
    readScroll();
    requestFrame();
  } catch (error) {
    fail();
  }
}
if (canvas && stage) {
  canvas.setAttribute('aria-hidden', 'true');
  canvas.style.pointerEvents = 'none';
  if ('IntersectionObserver' in window) {
    observer = new IntersectionObserver(entries => {
      visible = entries[0].isIntersecting;
      if (visible) { initialize(); lastTime = 0; requestFrame(); }
      else { cancelAnimationFrame(frame); frame = 0; }
    }, { rootMargin: '160px' });
    observer.observe(stage);
  } else initialize();
}
