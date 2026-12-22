(() => {
  'use strict';

  const viewer = document.getElementById('ktg1-viewer');
  const status = document.getElementById('ktg1-status');
  const reticle = document.getElementById('ktg1-reticle');
  const panReadout = document.getElementById('ktg1-pan');
  const tiltReadout = document.getElementById('ktg1-tilt');
  const controls = document.getElementById('ktg1-controls');
  const instructions = document.getElementById('ktg1-instructions');
  const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const degrees = Math.PI / 180;
  const panLimit = 75;
  const tiltLimit = 35;

  function rigGimbal(gltf, Group, Vector3) {
    // SolidWorks can reorder nodes on export. Use its part names before Three.js sanitizes them.
    const nodes = new Map();
    const sourceNodes = gltf.parser.json.nodes;
    for (const [object, reference] of gltf.parser.associations) {
      const name = sourceNodes[reference.nodes]?.name;
      if (name) nodes.set(name, object);
    }
    const assembly = nodes.get('KTG-XD0000CS上支架改');
    const panMotorName = 'OR- 2405C-2';
    const panMotor = nodes.get(panMotorName);
    const tiltMotor = nodes.get('OR- 2405C-1');
    const tiltBearing = nodes.get('SA-BB1280ZZ-1');
    const lens = 'LMT6412UI-UVC-35 mm F1-2828 TYPE-C-2';
    if (!assembly || !panMotor || !tiltMotor || !tiltBearing || !nodes.has(lens)) {
      throw new Error('The KTG1 assembly is missing joint references.');
    }
    // glTF uses Y-up. The CAD Z pan axis therefore maps to local Y here.
    const blackScrew = number => `SA-SK2-4B 低頭梅花螺絲M2x4(黑)-${number}`;
    const stainlessScrew = number => `SA-SA2-4S 內六角螺絲M2x4(白鐵)-${number}`;
    const fixed = new Set([
      'KTG-0517 下Z軸殼-1', 'KTG-0516 軸蓋-2', 'Molex 1.25 Socket-1',
      panMotorName, 'Zaxis v2_0-1', '線材壓線片-1',
      ...[1, 2, 3, 4].map(number => `公母六角銅柱M2x5-${number}`),
      ...[19, 20, 21, 23, 24, 25, 26].map(blackScrew),
    ]);
    // The payload moves inside the cradle. The other moving nodes pan with the cradle.
    const pitch = new Set([
      'Xaxis v2_1-1', 'KTG-0316A PCB支架A-1', 'KTG-0315A IR支架A-1', lens,
      ...[1, 2, 3, 4, 5, 6, 7, 10].map(stainlessScrew),
      ...[1, 2, 3, 4, 5, 6, 7].map(blackScrew),
    ]);
    const cradle = new Group();
    const payload = new Group();
    cradle.name = 'KTG1_Pan';
    payload.name = 'KTG1_Tilt';
    const parts = Array.from(nodes).filter(([, object]) => object.parent === assembly);
    const yawCenter = assembly.worldToLocal(panMotor.getWorldPosition(new Vector3()));
    const pitchCenter = assembly.worldToLocal(tiltMotor.getWorldPosition(new Vector3()))
      .lerp(assembly.worldToLocal(tiltBearing.getWorldPosition(new Vector3())), .5);
    cradle.position.copy(yawCenter);
    payload.position.copy(pitchCenter).sub(yawCenter);
    assembly.add(cradle);
    cradle.add(payload);
    for (const [name, object] of parts) {
      if (!fixed.has(name)) (pitch.has(name) ? payload : cradle).attach(object);
    }
    return { assembly, cradle, payload };
  }

  function beginInteraction(renderer, scene, perspective, orthographic, rig) {
    const modeButtons = controls.querySelectorAll('[data-mode]');
    const viewButtons = controls.querySelectorAll('[data-view]');
    const aimInstructions = instructions.textContent;
    const axisKeys = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] };
    const views = { isometric: [45, Math.atan(1 / Math.sqrt(2)) / degrees], top: [0, 90], front: [0, 0], right: [90, 0] };
    let mode = 'aim';
    let preset = null;
    let azimuth = 7.4;
    let elevation = 4.5;
    let distance = .218;
    let drag = null;
    let pan = 0;
    let tilt = 0;
    let panTarget = 0;
    let tiltTarget = 0;
    let frameId = 0;
    let lastFrameTime = 0;

    function renderView() {
      const camera = preset ? orthographic : perspective;
      const yaw = azimuth * degrees;
      const pitch = elevation * degrees;
      const horizontal = Math.cos(pitch);
      camera.position.set(
        -.024 + distance * horizontal * Math.sin(yaw),
        .004 + distance * Math.sin(pitch),
        .043 + distance * horizontal * Math.cos(yaw),
      );
      // Follow the orbit meridian so the view stays upright at the exact top preset.
      camera.up.set(-Math.sin(yaw) * Math.sin(pitch), horizontal, -Math.cos(yaw) * Math.sin(pitch));
      camera.lookAt(-.024, .004, .043);
      renderer.render(scene, camera);
    }

    function resize() {
      const width = Math.max(1, viewer.clientWidth);
      const height = Math.max(1, viewer.clientHeight);
      const aspect = width / height;
      // Fit the moving assembly at both portrait and landscape aspect ratios.
      distance = .218 * Math.max(1, .87 / aspect);
      perspective.aspect = aspect;
      perspective.updateProjectionMatrix();
      const halfHeight = distance * Math.tan(perspective.fov * degrees / 2);
      orthographic.top = halfHeight;
      orthographic.bottom = -halfHeight;
      orthographic.right = halfHeight * aspect;
      orthographic.left = -orthographic.right;
      orthographic.updateProjectionMatrix();
      renderer.setSize(width, height, false);
      renderView();
    }

    function requestDraw() {
      if (frameId) return;
      lastFrameTime = performance.now();
      frameId = requestAnimationFrame(draw);
    }

    function draw(now) {
      const elapsed = Math.max(0, Math.min(now - lastFrameTime, 32));
      const step = reduceMotion.matches ? 1 : 1 - Math.exp(-elapsed / 95);
      lastFrameTime = now;
      pan += (panTarget - pan) * step;
      tilt += (tiltTarget - tilt) * step;
      if (Math.abs(pan - panTarget) < .08) pan = panTarget;
      if (Math.abs(tilt - tiltTarget) < .08) tilt = tiltTarget;
      rig.cradle.rotation.y = pan * degrees;
      rig.payload.rotation.x = -tilt * degrees;
      panReadout.textContent = formatAngle(pan);
      tiltReadout.textContent = formatAngle(tilt);
      renderView();
      frameId = pan === panTarget && tilt === tiltTarget ? 0 : requestAnimationFrame(draw);
    }

    function formatAngle(angle) {
      const rounded = Math.round(angle);
      return (rounded > 0 ? '+' : '') + rounded + '°';
    }

    function aim(nextPan, nextTilt) {
      panTarget = Math.max(-panLimit, Math.min(panLimit, nextPan));
      tiltTarget = Math.max(-tiltLimit, Math.min(tiltLimit, nextTilt));
      requestDraw();
    }

    function edgeAim(fraction) {
      // Leave eight percent of the viewport at each edge for a reachable stop.
      return (2 * fraction - 1) / .84;
    }

    function pointAt(event) {
      const bounds = viewer.getBoundingClientRect();
      const horizontal = Math.max(0, Math.min(1, (event.clientX - bounds.left) / bounds.width));
      const vertical = Math.max(0, Math.min(1, (event.clientY - bounds.top) / bounds.height));
      reticle.hidden = false;
      reticle.style.left = (horizontal * 100) + '%';
      reticle.style.top = (vertical * 100) + '%';
      aim(edgeAim(horizontal) * panLimit, -edgeAim(vertical) * tiltLimit);
    }

    function finishDrag(event) {
      if (!drag || (event && drag.id !== event.pointerId)) return;
      const id = drag.id;
      drag = null;
      viewer.classList.remove('dragging');
      if (viewer.hasPointerCapture(id)) viewer.releasePointerCapture(id);
    }

    function setMode(nextMode) {
      finishDrag();
      mode = nextMode;
      const orbit = mode === 'orbit';
      viewer.classList.toggle('orbit', orbit);
      reticle.hidden = true;
      for (const button of modeButtons) button.setAttribute('aria-pressed', String(button.dataset.mode === mode));
      status.textContent = orbit ? 'MODEL ORBIT' : 'POINTER TRACKING';
      instructions.textContent = orbit
        ? 'Drag to rotate the model view. Use the arrow keys to orbit or Home for the front view.'
        : aimInstructions;
    }

    function setPreset(nextPreset) {
      preset = nextPreset;
      for (const button of viewButtons) button.setAttribute('aria-pressed', String(button.dataset.view === preset));
    }

    function selectView(view) {
      setPreset(view);
      [azimuth, elevation] = views[view];
      requestDraw();
    }

    function orbitBy(horizontal, vertical) {
      if (preset) setPreset(null);
      azimuth = (azimuth + horizontal) % 360;
      elevation = Math.max(-90, Math.min(90, elevation + vertical));
      requestDraw();
    }

    for (const button of modeButtons) button.addEventListener('click', () => setMode(button.dataset.mode));
    for (const button of viewButtons) button.addEventListener('click', () => {
      setMode('orbit');
      selectView(button.dataset.view);
    });
    viewer.addEventListener('pointerdown', event => {
      if (mode !== 'orbit' || event.button !== 0 || !event.isPrimary) return;
      drag = { id: event.pointerId, x: event.clientX, y: event.clientY };
      viewer.setPointerCapture(event.pointerId);
      viewer.classList.add('dragging');
      viewer.focus({ preventScroll: true });
    });
    viewer.addEventListener('pointermove', event => {
      if (mode === 'aim') {
        if (event.pointerType !== 'touch') pointAt(event);
        return;
      }
      if (!drag || event.pointerId !== drag.id) return;
      const dx = event.clientX - drag.x;
      const dy = event.clientY - drag.y;
      drag.x = event.clientX;
      drag.y = event.clientY;
      if (dx || dy) orbitBy(-dx * .45, dy * .45);
    });
    for (const event of ['pointerup', 'pointercancel', 'lostpointercapture']) viewer.addEventListener(event, finishDrag);
    viewer.addEventListener('click', event => {
      if (mode === 'aim' && event.detail > 0) pointAt(event);
    });
    viewer.addEventListener('pointerleave', event => {
      if (mode !== 'aim' || event.pointerType === 'touch') return;
      reticle.hidden = true;
      aim(0, 0);
    });
    viewer.addEventListener('keydown', event => {
      if (event.key !== 'Home' && !Object.hasOwn(axisKeys, event.key)) return;
      event.preventDefault();
      reticle.hidden = true;
      if (event.key === 'Home') {
        if (mode === 'orbit') selectView('front');
        else aim(0, 0);
        return;
      }
      const [x, y] = axisKeys[event.key];
      if (mode === 'orbit') orbitBy(x * 8, y * 8);
      else aim(panTarget + x * 5, tiltTarget + y * 5);
    });
    controls.hidden = false;
    new ResizeObserver(resize).observe(viewer);
    resize();
    setMode('aim');
  }

  async function start() {
    const {
      ACESFilmicToneMapping, Group, HemisphereLight, OrthographicCamera, PerspectiveCamera, PMREMGenerator, Scene,
      Vector3, WebGLRenderer, LoadingManager, GLTFLoader, DRACOLoader, RoomEnvironment,
    } = globalThis.KTG1Render;
    const model = globalThis.KTG1ModelData;
    const renderer = new WebGLRenderer({ antialias: true, alpha: false });
    renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 1.6));
    renderer.transmissionResolutionScale = .65;
    renderer.setClearColor(0xf0f2f8);
    renderer.toneMapping = ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1;
    renderer.domElement.setAttribute('aria-hidden', 'true');
    viewer.prepend(renderer.domElement);

    const manager = new LoadingManager();
    manager.setURLModifier(url => {
      if (url === 'draco_wasm_wrapper.js') return model.decoderWrapper;
      if (url === 'draco_decoder.wasm') return model.decoderWasm;
      return url;
    });
    const draco = new DRACOLoader(manager);
    const loader = new GLTFLoader(manager).setDRACOLoader(draco);
    const decoded = atob(model.glb);
    const bytes = new Uint8Array(decoded.length);
    for (let i = 0; i < decoded.length; i++) bytes[i] = decoded.charCodeAt(i);
    let gltf;
    try {
      gltf = await loader.parseAsync(bytes.buffer, '');
    } finally {
      draco.dispose();
    }

    const rig = rigGimbal(gltf, Group, Vector3);
    const scene = new Scene();
    const perspective = new PerspectiveCamera(34, 1, .01, 3);
    const orthographic = new OrthographicCamera(-1, 1, 1, -1, .01, 3);
    const room = new RoomEnvironment();
    const reflections = new PMREMGenerator(renderer);
    scene.environment = reflections.fromScene(room, .045).texture;
    scene.environmentIntensity = .62;
    room.dispose();
    reflections.dispose();
    scene.add(new HemisphereLight(0xffffff, 0x8c93b0, 1.15));
    scene.add(rig.assembly);

    beginInteraction(renderer, scene, perspective, orthographic, rig);
    viewer.classList.add('ready');
  }

  start().catch(error => {
    console.warn('KTG1 interactive preview unavailable:', error);
    status.textContent = '3D preview unavailable · Still view shown';
    instructions.textContent = 'The still view shows the KTG1 gimbal.';
  });
})();
