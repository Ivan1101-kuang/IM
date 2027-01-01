(() => {
  'use strict';

  const viewer = document.getElementById('ktg-pro-viewer');
  const status = document.getElementById('ktg-pro-status');
  const toolbar = document.getElementById('ktg-pro-controls');
  const instructions = document.getElementById('ktg-pro-instructions');
  const reticle = document.getElementById('ktg-pro-reticle');
  const angles = document.getElementById('ktg-pro-angles');
  const panReadout = document.getElementById('ktg-pro-pan');
  const tiltReadout = document.getElementById('ktg-pro-tilt');
  // Touch screens have no pointer to follow and no arrow keys, so they get their own wording.
  const touch = matchMedia('(hover: none) and (pointer: coarse)').matches;
  const aimInstructions = touch ? 'Tap the model to aim the camera. Tap near an edge to reach its limits.' : instructions.textContent;
  const radians = Math.PI / 180;
  const panLimit = 75;
  const tiltLimit = 45;
  const home = [45, Math.atan(1 / Math.sqrt(2)) / radians];
  const views = { isometric: home, top: [0, 90], front: [0, 0], right: [90, 0] };
  const arrows = { ArrowLeft: [-8, 0], ArrowRight: [8, 0], ArrowUp: [0, 8], ArrowDown: [0, -8] };
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const movement = [
    // Original PRO node IDs. Offsets are in millimetres in the Y-up assembly.
    { nodes: [5], offset: [-24, 8, -195], start: 0, end: .62 }, // Translucent enclosure
    { nodes: [53, 54, 59, 61, 62], offset: [0, 135, 3], start: .09, end: .76 }, // Top fasteners
    { nodes: [11], offset: [0, 109, 3], start: .20, end: .83 }, // Upper cap
    { nodes: [57], offset: [0, 85, 7], start: .26, end: .88 }, // Pan PCB
    { nodes: [8], offset: [0, 59, 0], start: .30, end: .9 }, // Pan housing
    { nodes: [7, 38, 47, 49, 50], offset: [0, 32, 0], start: .35, end: .9 }, // Pan motor
    { nodes: [2, 64, 65, 69, 71], offset: [-17, 0, -31], start: .26, end: .85 }, // Cable restraint
    { nodes: [6], offset: [-79, 0, 0], start: .32, end: .92 }, // Tilt motor
    { nodes: [37, 40, 41, 48, 66, 67, 68, 70], offset: [-100, 0, 0], start: .23, end: .83 },
    { nodes: [55, 52, 63], offset: [-45, -55, -4], start: .40, end: .96 }, // Tilt PCB
    { nodes: [10, 25, 35, 36], offset: [-30, -27, 43], start: .38, end: .96 }, // PCB bracket
    { nodes: [12, 22, 23, 33, 34, 42], offset: [43, -26, 40], start: .38, end: .97 }, // IR bracket
    { nodes: [26], offset: [60, 0, -6], start: .34, end: .92 }, // Side arm
    { nodes: [32, 43, 44, 45, 46], offset: [81, 3, -6], start: .28, end: .86 }, // Side weight
    { nodes: [29], offset: [66, -28, -3], start: .42, end: .97 },
    { nodes: [31], offset: [88, -28, -3], start: .43, end: .98 }, // Bearings
    { nodes: [28], offset: [115, -28, -3], start: .30, end: .89 }, // Shaft
    { nodes: [21], offset: [0, -40, 116], start: .42, end: 1 }, // Shared thermal camera
  ];

  function prepareModel(gltf, assembly, model, Group, Vector3) {
    const parts = [];
    const objects = new Map();
    const steps = new Map();
    for (const { nodes, offset, start, end } of movement) {
      const delta = new Vector3(...offset).multiplyScalar(.001);
      for (const id of nodes) steps.set(id, { delta, start, end });
    }
    for (const [object, reference] of gltf.parser.associations) {
      if (model.partBounds[reference.nodes]) objects.set(reference.nodes, object);
    }
    if (objects.size !== Object.keys(model.partBounds).length) throw new Error('Incomplete KTG PRO assembly.');

    // The CAD pan axis is Z, represented by Y in this Y-up export. Tilt is local X.
    const fixed = new Set([5, 7, 8, 11, 53, 54, 57, 59, 61, 62, 64, 65, 69]);
    const payload = new Set([10, 12, 21, 22, 23, 25, 33, 34, 35, 36, 42, 52, 55, 63]);
    const panJoint = new Group();
    const tiltJoint = new Group();
    const panOrigin = assembly.worldToLocal(objects.get(7).getWorldPosition(new Vector3()));
    const tiltOrigin = assembly.worldToLocal(objects.get(6).getWorldPosition(new Vector3()))
      .lerp(assembly.worldToLocal(objects.get(29).getWorldPosition(new Vector3())), .5);
    panJoint.position.copy(panOrigin);
    tiltJoint.position.copy(tiltOrigin).sub(panOrigin);
    assembly.add(panJoint);
    panJoint.add(tiltJoint);
    for (const [id, object] of objects) {
      if (!fixed.has(id)) (payload.has(id) ? tiltJoint : panJoint).attach(object);
    }
    for (const [id, object] of objects) {
      const [lower, upper] = model.partBounds[id];
      const min = new Vector3().fromArray(lower);
      const max = new Vector3().fromArray(upper);
      parts.push({
        object,
        cylindrical: id === 5,
        center: min.clone().add(max).multiplyScalar(.5),
        extents: max.sub(min).multiplyScalar(.5),
        origin: object.getWorldPosition(new Vector3()),
        rest: object.position.clone(),
        step: steps.get(id),
      });
    }

    if (parts.filter(part => part.step).length !== steps.size) throw new Error('Incomplete KTG PRO explosion layout.');
    return { parts, panJoint, tiltJoint };
  }

  function runViewer(renderer, scene, camera, rig, Vector3) {
    const modeButtons = toolbar.querySelectorAll('[data-mode]');
    const right = new Vector3();
    const direction = new Vector3();
    const target = new Vector3();
    const position = new Vector3();
    const absRight = new Vector3();
    const absUp = new Vector3();
    let [azimuth, elevation] = home;
    let width = 1;
    let height = 1;
    let mode = 'aim';
    let progress = 0;
    let pan = 0;
    let tilt = 0;
    let panTarget = 0;
    let tiltTarget = 0;
    let frame = 0;
    let lastTime = 0;
    let pointer = null;

    function render() {
      scene.updateMatrixWorld(true);
      const yaw = azimuth * radians;
      const pitch = elevation * radians;
      const sinYaw = Math.sin(yaw);
      const cosYaw = Math.cos(yaw);
      const sinPitch = Math.sin(pitch);
      const cosPitch = Math.cos(pitch);
      right.set(cosYaw, 0, -sinYaw);
      camera.up.set(-sinYaw * sinPitch, cosPitch, -cosYaw * sinPitch);
      direction.set(sinYaw * cosPitch, sinPitch, cosYaw * cosPitch);
      absRight.set(Math.abs(cosYaw), 0, Math.abs(sinYaw));
      absUp.set(Math.abs(camera.up.x), Math.abs(camera.up.y), Math.abs(camera.up.z));

      // Fit the actual silhouettes rather than the empty corners of the whole exploded assembly.
      let left = Infinity;
      let rightEdge = -Infinity;
      let bottom = Infinity;
      let top = -Infinity;
      for (const { object, cylindrical, center, extents, origin } of rig.parts) {
        // The assembled camera stays framed while the joints turn inside the stationary enclosure.
        position.copy(center);
        if (progress > 0) object.getWorldPosition(position).sub(origin).add(center);
        const x = position.dot(right);
        const y = position.dot(camera.up);
        const halfWidth = cylindrical
          ? Math.hypot(right.x, right.y) * extents.x + absRight.z * extents.z
          : extents.dot(absRight);
        const halfHeight = cylindrical
          ? Math.hypot(camera.up.x, camera.up.y) * extents.y + absUp.z * extents.z
          : extents.dot(absUp);
        left = Math.min(left, x - halfWidth);
        rightEdge = Math.max(rightEdge, x + halfWidth);
        bottom = Math.min(bottom, y - halfHeight);
        top = Math.max(top, y + halfHeight);
      }
      target.copy(right).multiplyScalar((left + rightEdge) / 2);
      target.addScaledVector(camera.up, (bottom + top) / 2);
      camera.position.copy(target).add(direction);
      camera.lookAt(target);
      const aspect = width / height;
      const margin = .53 + progress * .03;
      const halfHeight = Math.max(top - bottom, (rightEdge - left) / aspect) * margin;
      camera.top = halfHeight;
      camera.bottom = -halfHeight;
      camera.right = halfHeight * aspect;
      camera.left = -camera.right;
      camera.updateProjectionMatrix();
      renderer.render(scene, camera);
    }

    function fit() {
      width = Math.max(1, viewer.clientWidth);
      height = Math.max(1, viewer.clientHeight);
      renderer.setSize(width, height, false);
      render();
    }

    function applyPose() {
      for (const { object, rest, step } of rig.parts) {
        if (!step) continue;
        const phase = Math.max(0, Math.min(1, (progress - step.start) / (step.end - step.start)));
        const eased = phase * phase * (3 - 2 * phase);
        object.position.copy(rest).addScaledVector(step.delta, eased);
      }
    }

    function report(text) {
      if (status.dataset.label === text) return;
      status.dataset.label = text;
      status.textContent = text;
    }

    function draw(now) {
      frame = 0;
      const elapsed = Math.max(0, (now - lastTime) / 1000);
      lastTime = now;
      const aiming = mode === 'aim' && progress === 0;
      const nextPan = aiming ? panTarget : 0;
      const nextTilt = aiming ? tiltTarget : 0;
      const ease = reducedMotion.matches ? 1 : 1 - Math.exp(-elapsed / .095);
      pan += (nextPan - pan) * ease;
      tilt += (nextTilt - tilt) * ease;
      if (Math.abs(nextPan - pan) < .05) pan = nextPan;
      if (Math.abs(nextTilt - tilt) < .05) tilt = nextTilt;
      rig.panJoint.rotation.y = pan * radians;
      rig.tiltJoint.rotation.x = -tilt * radians;
      panReadout.textContent = formatAngle(pan);
      tiltReadout.textContent = formatAngle(tilt);

      const expanded = mode === 'explode';
      const goal = Number(expanded);
      if (progress !== goal && (!expanded || (pan === 0 && tilt === 0))) {
        const travel = elapsed / 2.3;
        progress = reducedMotion.matches ? goal : Math.max(0, Math.min(1, progress + (expanded ? travel : -travel)));
        applyPose();
      }
      angles.hidden = mode !== 'aim' || progress > 0;
      render();
      if (progress !== goal) report(expanded ? 'Separating assembly' : 'Reassembling');
      else report(expanded ? 'Exploded view' : mode === 'aim' ? touch ? 'Tap to aim' : 'Pointer tracking' : 'Model orbit');
      const aimSettled = mode === 'aim' ? pan === panTarget && tilt === tiltTarget : pan === 0 && tilt === 0;
      if (progress !== goal || !aimSettled) {
        frame = requestAnimationFrame(draw);
      }
    }

    function formatAngle(value) {
      const angle = Math.round(value);
      return (angle > 0 ? '+' : '') + angle + '°';
    }

    function queueAnimation() {
      if (frame) return;
      lastTime = performance.now();
      frame = requestAnimationFrame(draw);
    }

    function setMode(nextMode) {
      if (pointer && viewer.hasPointerCapture(pointer.id)) viewer.releasePointerCapture(pointer.id);
      pointer = null;
      viewer.classList.remove('dragging');
      mode = nextMode;
      viewer.classList.toggle('aim', mode === 'aim');
      reticle.hidden = true;
      panTarget = 0;
      tiltTarget = 0;
      for (const button of modeButtons) button.setAttribute('aria-pressed', String(button.dataset.mode === mode));
      instructions.textContent = mode === 'aim' ? aimInstructions
        : mode === 'explode' ? 'Drag to orbit the separated parts. Select Exploded View again to reassemble.'
        : touch ? 'Drag to rotate the model. Select Exploded View to separate the parts.' : 'Drag or use the arrow keys to orbit. Select Exploded View to separate the parts.';
      queueAnimation();
    }

    function aimAt(event) {
      const bounds = viewer.getBoundingClientRect();
      const x = Math.max(0, Math.min(1, (event.clientX - bounds.left) / bounds.width));
      const y = Math.max(0, Math.min(1, (event.clientY - bounds.top) / bounds.height));
      reticle.style.left = (x * 100) + '%';
      reticle.style.top = (y * 100) + '%';
      reticle.hidden = progress > 0;
      // Reach the physical limits slightly inside each edge, including on a small touch screen.
      panTarget = Math.max(-panLimit, Math.min(panLimit, (2 * x - 1) * panLimit / .84));
      tiltTarget = Math.max(-tiltLimit, Math.min(tiltLimit, (1 - 2 * y) * tiltLimit / .84));
      queueAnimation();
    }

    function selectView(view) {
      [azimuth, elevation] = views[view];
      render();
    }

    function orbitBy(dx, dy) {
      azimuth = (azimuth + dx) % 360;
      elevation = Math.max(-90, Math.min(90, elevation + dy));
      render();
    }

    const clearThumbnail = globalThis.mountGimbalViewThumbnails(viewer, {
      capture: () => ({ mode, azimuth, elevation, panTarget, tiltTarget }),
      show(view) {
        setMode('orbit');
        selectView(view);
      },
      restore(saved) {
        setMode(saved.mode);
        azimuth = saved.azimuth;
        elevation = saved.elevation;
        panTarget = saved.panTarget;
        tiltTarget = saved.tiltTarget;
      },
    });
    for (const button of modeButtons) button.addEventListener('click', () => {
      clearThumbnail();
      const nextMode = button.dataset.mode;
      setMode(nextMode === 'explode' && mode === 'explode' ? 'orbit' : nextMode);
    });
    reducedMotion.addEventListener('change', queueAnimation);
    viewer.addEventListener('pointerdown', event => {
      if (mode === 'aim' || event.button !== 0 || !event.isPrimary) return;
      pointer = { id: event.pointerId, x: event.clientX, y: event.clientY };
      viewer.setPointerCapture(pointer.id);
      viewer.classList.add('dragging');
      viewer.focus({ preventScroll: true });
    });
    viewer.addEventListener('pointermove', event => {
      if (mode === 'aim') {
        if (event.pointerType !== 'touch') aimAt(event);
        return;
      }
      if (pointer?.id !== event.pointerId) return;
      const dx = event.clientX - pointer.x;
      const dy = event.clientY - pointer.y;
      pointer.x = event.clientX;
      pointer.y = event.clientY;
      if (dx || dy) orbitBy(-dx * .45, dy * .45);
    });
    viewer.addEventListener('click', event => {
      if (mode === 'aim' && event.detail > 0) aimAt(event);
    });
    viewer.addEventListener('pointerleave', event => {
      if (mode !== 'aim' || event.pointerType === 'touch') return;
      reticle.hidden = true;
      panTarget = 0;
      tiltTarget = 0;
      queueAnimation();
    });
    for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) {
      viewer.addEventListener(type, event => {
        if (pointer?.id !== event.pointerId) return;
        pointer = null;
        viewer.classList.remove('dragging');
      });
    }
    viewer.addEventListener('keydown', event => {
      const axis = arrows[event.key];
      if (event.key !== 'Home' && !Object.hasOwn(arrows, event.key)) return;
      event.preventDefault();
      if (mode === 'aim') {
        reticle.hidden = true;
        panTarget = axis ? Math.max(-panLimit, Math.min(panLimit, panTarget + axis[0])) : 0;
        tiltTarget = axis ? Math.max(-tiltLimit, Math.min(tiltLimit, tiltTarget + axis[1])) : 0;
        queueAnimation();
      } else if (axis) {
        orbitBy(...axis);
      } else {
        clearThumbnail();
        selectView('isometric');
      }
    });

    toolbar.hidden = false;
    new ResizeObserver(fit).observe(viewer);
    fit();
    setMode('aim');
  }

  async function start() {
    const {
      ACESFilmicToneMapping, GLTFLoader, DRACOLoader, Group, LoadingManager,
      OrthographicCamera, Scene, Vector3, WebGLRenderer,
    } = globalThis.KTG1Render;
    const source = globalThis.KTGProModelData;
    const renderer = new WebGLRenderer({ antialias: true, alpha: false });
    renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 1.6));
    renderer.setClearColor(0xabb6c8);
    renderer.toneMapping = ACESFilmicToneMapping;
    renderer.domElement.setAttribute('aria-hidden', 'true');
    viewer.prepend(renderer.domElement);

    const manager = new LoadingManager().setURLModifier(url => {
      if (url === 'draco_wasm_wrapper.js') return source.decoderWrapper;
      if (url === 'draco_decoder.wasm') return source.decoderWasm;
      return url;
    });
    const draco = new DRACOLoader(manager).setWorkerLimit(2);
    const loader = new GLTFLoader(manager).setDRACOLoader(draco);
    const binary = atob(source.glb);
    const bytes = Uint8Array.from(binary, character => character.charCodeAt(0));
    let gltf;
    try {
      gltf = await loader.parseAsync(bytes.buffer, '');
    } finally {
      draco.dispose();
    }

    const assembly = gltf.scene.getObjectByName('KTG-XD0000CS-B');
    if (!assembly) throw new Error('Missing KTG PRO assembly.');
    const model = prepareModel(gltf, assembly, source, Group, Vector3);
    const scene = new Scene();
    const camera = new OrthographicCamera(-1, 1, 1, -1, .01, 4);
    GimbalStudio.lightGimbal(renderer, scene, new Vector3(-.024, .012, .043));
    GimbalStudio.setGimbalShadows(assembly);
    scene.add(assembly);
    runViewer(renderer, scene, camera, model, Vector3);
    viewer.classList.add('ready');
  }

  start().catch(error => {
    console.warn('KTG PRO interactive preview unavailable:', error);
    status.textContent = '3D preview unavailable';
    instructions.textContent = 'The still image shows the assembled gimbal.';
  });
})();
