(() => {
  'use strict';

  const viewer = document.getElementById('ktg1-viewer');
  const status = document.getElementById('ktg1-status');
  const reticle = document.getElementById('ktg1-reticle');
  const panReadout = document.getElementById('ktg1-pan');
  const tiltReadout = document.getElementById('ktg1-tilt');
  const controls = document.getElementById('ktg1-controls');
  const instructions = document.getElementById('ktg1-instructions');
  const explodeButton = document.getElementById('ktg1-explode');
  const angles = viewer.querySelector('.angles');
  const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const degrees = Math.PI / 180;
  // Touch screens have no pointer to follow and no arrow keys, so they get their own wording.
  const touch = matchMedia('(hover: none) and (pointer: coarse)').matches;
  const panLimit = 75;
  const tiltLimit = 35;
  const upperBoard = 'Zaxis v2_0-1';
  const pcbBracket = 'KTG-0316A PCB支架A-1';
  const irBracket = 'KTG-0315A IR支架A-1';
  const thermalCamera = 'LMT6412UI-UVC-35 mm F1-2828 TYPE-C-2';
  const panMotorName = 'OR- 2405C-2';
  const tiltMotorName = 'OR- 2405C-1';
  const blackScrew = number => `SA-SK2-4B 低頭梅花螺絲M2x4(黑)-${number}`;
  const stainlessScrew = number => `SA-SA2-4S 內六角螺絲M2x4(白鐵)-${number}`;

  function applyFinishes(nodes) {
    // The CAD export packs the soldered connector bodies and PCB into the same meshes.
    // These are face ranges of the three connector housings in the bundled Z-axis board.
    const connectorFaces = [
      [2, [[10272, 11], [17985, 87], [19214, 2390], [21610, 1], [21623, 1]]],
      [6, [[13, 817], [7011, 55], [9578, 131], [15420, 187], [18427, 1531], [21570, 1],
        [21579, 1], [21597, 1], [21620, 1]]],
      [9, [[6910, 5293], [21627, 1]]],
    ];
    const board = nodes.get(upperBoard);
    const plastic = board.children[2].material.clone();
    plastic.name = 'Ivory connector plastic';
    plastic.color.set(0xe6ddc9);
    plastic.metalness = 0;
    plastic.roughness = .48;
    for (const [meshIndex, faceRanges] of connectorFaces) {
      const mesh = board.children[meshIndex];
      const geometry = mesh.geometry;
      const originalIndex = geometry.index;
      if (originalIndex.count !== 64998) throw new Error('The KTG1 connector geometry has changed.');
      const source = originalIndex.array.slice();
      const selected = faceRanges.reduce((count, [, length]) => count + length * 3, 0);
      let boardOffset = 0;
      let plasticOffset = source.length - selected;
      let cursor = 0;
      for (const [face, length] of faceRanges) {
        const start = face * 3;
        const end = start + length * 3;
        originalIndex.array.set(source.subarray(cursor, start), boardOffset);
        originalIndex.array.set(source.subarray(start, end), plasticOffset);
        boardOffset += start - cursor;
        plasticOffset += end - start;
        cursor = end;
      }
      originalIndex.array.set(source.subarray(cursor), boardOffset);
      originalIndex.needsUpdate = true;
      geometry.clearGroups();
      geometry.addGroup(0, source.length - selected, 0);
      geometry.addGroup(source.length - selected, selected, 1);
      mesh.material = [mesh.material, plastic];
    }

    const bracket = nodes.get(pcbBracket);
    const brandBlue = getComputedStyle(document.documentElement).getPropertyValue('--blue').trim();
    bracket.material = bracket.material.clone();
    bracket.material.name = 'IM blue bracket';
    bracket.material.color.set(brandBlue);
    bracket.material.metalness = .38;
    bracket.material.roughness = .48;

    const camera = nodes.get(thermalCamera);
    const coatedElement = camera.children[12].material;
    const frontElement = camera.children[13].material;
    coatedElement.color.set(0xbabdb7);
    frontElement.color.set(0xa4aba8);
    frontElement.iridescence = .16;
    frontElement.specularColor.set(0xd3d6cc);
  }

  function buildExplosion(parts, camera, assembly, Vector3) {
    const moves = new Map();
    // Offsets in assembly millimetres, with a small stagger between removal steps.
    function stage(names, offset, delay) {
      for (const name of names) moves.set(name, { offset, delay });
    }
    stage(['KTG-0516 軸蓋-2'], [0, 54, 0], .08);
    stage([23, 24, 25, 26].map(blackScrew), [0, 65, 0], 0);
    stage(['Molex 1.25 Socket-1', '線材壓線片-1'], [0, 38, -13], .15);
    stage([upperBoard], [0, 35, 0], .17);
    stage([1, 2, 3, 4].map(number => `公母六角銅柱M2x5-${number}`), [0, 28, 0], .2);
    stage(['KTG-0517 下Z軸殼-1'], [0, 19, 0], .23);
    stage([19, 20, 21].map(blackScrew), [0, 10, 0], .1);
    stage([panMotorName], [0, 7, 0], .26);
    stage([tiltMotorName, ...[6, 7, 10, 11, 12, 13, 14].map(blackScrew)], [-37, 0, 0], .16);
    stage(['KTG-0319B 壓線片B-1'], [-28, 1, -18], .21);
    stage([pcbBracket], [-9, 12, -23], .21);
    stage(['Xaxis v2_1-1', ...[1, 2, 3, 4].map(blackScrew)], [-18, -21, -19], .18);
    stage([irBracket, ...[1, 2, 3, 4, 10].map(stainlessScrew)], [22, 3, -17], .22);
    stage([5, 6, 7].map(stainlessScrew), [7, -36, 19], .12);
    stage([blackScrew(5)], [-49, 0, 0], .08);
    stage(['KTG-0326A 擺臂左A-1', ...[11, 12].map(stainlessScrew)], [34, 0, 0], .18);
    stage(['KTG-0327 擺臂左配重塊-1', ...[8, 9].map(stainlessScrew)], [52, 0, 0], .11);
    stage(['SA-BB1280ZZ-1'], [43, -14, 0], .25);
    stage(['SA-BB1280ZZ-2'], [60, 0, 0], .23);
    stage(['KTG-7974 軸銷螺絲M4-1'], [75, 0, 0], .1);
    stage([thermalCamera], [0, -22, 38], .18);

    const tracks = [];
    function addTrack(object, { offset, delay }) {
      tracks.push({ object, rest: object.position.clone(), delta: new Vector3(...offset).multiplyScalar(.001), delay });
    }
    for (const [name, object] of parts) {
      if (!object.getObjectByProperty('isMesh', true)) continue;
      const move = moves.get(name);
      if (move) {
        addTrack(object, move);
      } else if (name.startsWith('SA-SK2-4B')) {
        const position = assembly.worldToLocal(object.getWorldPosition(new Vector3()));
        const offset = position.y > 0 ? [0, -10, 0] : [-12, 0, 0];
        addTrack(object, { offset, delay: .06 });
      }
    }
    // The camera travels as a unit, then the modeled optical stack opens along its optical axis.
    [17, 26, 8, 12, 35].forEach((distance, index) => {
      addTrack(camera.children[9 + index], { offset: [0, 0, distance], delay: .34 });
    });
    return tracks;
  }

  function rigGimbal(gltf, Group, Vector3) {
    // SolidWorks can reorder nodes on export. Use its part names before Three.js sanitizes them.
    const nodes = new Map();
    const sourceNodes = gltf.parser.json.nodes;
    for (const [object, reference] of gltf.parser.associations) {
      const name = sourceNodes[reference.nodes]?.name;
      if (name) nodes.set(name, object);
    }
    const assembly = nodes.get('KTG-XD0000CS上支架改');
    const panMotor = nodes.get(panMotorName);
    const tiltMotor = nodes.get(tiltMotorName);
    const tiltBearing = nodes.get('SA-BB1280ZZ-1');
    const camera = nodes.get(thermalCamera);
    if (!assembly || !panMotor || !tiltMotor || !tiltBearing || !camera || !nodes.has(upperBoard) || !nodes.has(pcbBracket)) {
      throw new Error('The KTG1 assembly is missing joint references.');
    }
    applyFinishes(nodes);
    // glTF uses Y-up. The CAD Z pan axis therefore maps to local Y here.
    const fixed = new Set([
      'KTG-0517 下Z軸殼-1', 'KTG-0516 軸蓋-2', 'Molex 1.25 Socket-1',
      panMotorName, upperBoard, '線材壓線片-1',
      ...[1, 2, 3, 4].map(number => `公母六角銅柱M2x5-${number}`),
      ...[19, 20, 21, 23, 24, 25, 26].map(blackScrew),
    ]);
    // The payload moves inside the cradle. The other moving nodes pan with the cradle.
    const pitch = new Set([
      'Xaxis v2_1-1', pcbBracket, irBracket, thermalCamera,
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
    const tracks = buildExplosion(parts, camera, assembly, Vector3);
    return { assembly, cradle, payload, tracks };
  }

  function beginInteraction(renderer, scene, perspective, orthographic, rig) {
    const modeButtons = controls.querySelectorAll('[data-mode]');
    const aimInstructions = touch ? 'Tap the model to aim the camera. Tap near an edge to reach its limits.' : instructions.textContent;
    const axisKeys = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] };
    const views = { isometric: [45, Math.atan(1 / Math.sqrt(2)) / degrees], top: [0, 90], front: [0, 0], right: [90, 0] };
    let mode = 'aim';
    let preset = 'isometric';
    let [azimuth, elevation] = views[preset];
    let aspect = 1;
    let drag = null;
    let pan = 0;
    let tilt = 0;
    let panTarget = 0;
    let tiltTarget = 0;
    let frameId = 0;
    let lastFrameTime = 0;
    let explosion = 0;
    let exploded = false;

    function renderView() {
      const camera = preset ? orthographic : perspective;
      const spread = explosion * explosion * (3 - 2 * explosion);
      const normalDistance = .218 * Math.max(1, .87 / aspect);
      const explodedDistance = .48 * Math.max(1, .96 / aspect);
      const distance = normalDistance + (explodedDistance - normalDistance) * spread;
      const centerY = .004 + .01 * spread;
      const centerZ = .043 + .02 * spread;
      if (preset) {
        const halfHeight = distance * Math.tan(perspective.fov * degrees / 2);
        orthographic.top = halfHeight;
        orthographic.bottom = -halfHeight;
        orthographic.right = halfHeight * aspect;
        orthographic.left = -orthographic.right;
        orthographic.updateProjectionMatrix();
      }
      const yaw = azimuth * degrees;
      const pitch = elevation * degrees;
      const horizontal = Math.cos(pitch);
      camera.position.set(
        -.024 + distance * horizontal * Math.sin(yaw),
        centerY + distance * Math.sin(pitch),
        centerZ + distance * horizontal * Math.cos(yaw),
      );
      // Follow the orbit meridian so the view stays upright at the exact top preset.
      camera.up.set(-Math.sin(yaw) * Math.sin(pitch), horizontal, -Math.cos(yaw) * Math.sin(pitch));
      camera.lookAt(-.024, centerY, centerZ);
      renderer.render(scene, camera);
    }

    function resize() {
      const width = Math.max(1, viewer.clientWidth);
      const height = Math.max(1, viewer.clientHeight);
      aspect = width / height;
      perspective.aspect = aspect;
      perspective.updateProjectionMatrix();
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
      const targetPan = exploded || explosion > 0 ? 0 : panTarget;
      const targetTilt = exploded || explosion > 0 ? 0 : tiltTarget;
      pan += (targetPan - pan) * step;
      tilt += (targetTilt - tilt) * step;
      if (Math.abs(pan - targetPan) < .08) pan = targetPan;
      if (Math.abs(tilt - targetTilt) < .08) tilt = targetTilt;
      rig.cradle.rotation.y = pan * degrees;
      rig.payload.rotation.x = -tilt * degrees;
      panReadout.textContent = formatAngle(pan);
      tiltReadout.textContent = formatAngle(tilt);
      const goal = Number(exploded);
      if (explosion !== goal && (!exploded || (pan === 0 && tilt === 0))) {
        const travel = reduceMotion.matches ? 1 : elapsed / 880;
        explosion = exploded ? Math.min(1, explosion + travel) : Math.max(0, explosion - travel);
        for (const { object, rest, delta, delay } of rig.tracks) {
          const phase = Math.max(0, Math.min(1, (explosion - delay) / (1 - delay)));
          const eased = phase * phase * (3 - 2 * phase);
          object.position.copy(rest).addScaledVector(delta, eased);
        }
      }
      angles.hidden = exploded || explosion > 0;
      renderView();
      const aimSettled = exploded || (pan === panTarget && tilt === tiltTarget);
      frameId = explosion === goal && aimSettled ? 0 : requestAnimationFrame(draw);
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
      if (!orbit && exploded) setExploded(false);
      viewer.classList.toggle('orbit', orbit);
      reticle.hidden = true;
      for (const button of modeButtons) button.setAttribute('aria-pressed', String(button.dataset.mode === mode));
      updateInstructions();
    }

    function updateInstructions() {
      if (exploded) {
        status.textContent = 'Exploded view';
        instructions.textContent = touch ? 'Drag to orbit the separated parts. Select Exploded View again to reassemble.' : 'Drag or use the arrow keys to rotate the exploded assembly. Select Exploded View again to reassemble.';
      } else if (mode === 'orbit') {
        status.textContent = 'Model orbit';
        instructions.textContent = touch ? 'Drag to rotate the model.' : 'Drag to rotate the model view. Use the arrow keys to orbit or Home for the front view.';
      } else {
        status.textContent = touch ? 'Tap to aim' : 'Pointer tracking';
        instructions.textContent = aimInstructions;
      }
    }

    function setExploded(nextExploded) {
      exploded = nextExploded;
      explodeButton.setAttribute('aria-pressed', String(exploded));
      if (exploded) {
        setMode('orbit');
        if (explosion === 0) selectView('isometric');
        aim(0, 0);
      }
      updateInstructions();
      requestDraw();
    }

    function selectView(view) {
      preset = view;
      [azimuth, elevation] = views[view];
      requestDraw();
    }

    function orbitBy(horizontal, vertical) {
      preset = null;
      azimuth = (azimuth + horizontal) % 360;
      elevation = Math.max(-90, Math.min(90, elevation + vertical));
      requestDraw();
    }

    const clearThumbnail = globalThis.mountGimbalViewThumbnails(viewer, {
      capture: () => ({ mode, preset, azimuth, elevation, exploded, panTarget, tiltTarget }),
      show(view) {
        if (exploded) setExploded(false);
        setMode('orbit');
        aim(0, 0);
        selectView(view);
      },
      restore(saved) {
        setMode(saved.mode);
        if (saved.exploded) setExploded(true);
        preset = saved.preset;
        azimuth = saved.azimuth;
        elevation = saved.elevation;
        aim(saved.panTarget, saved.tiltTarget);
      },
    });
    for (const button of modeButtons) button.addEventListener('click', () => {
      clearThumbnail();
      setMode(button.dataset.mode);
    });
    explodeButton.addEventListener('click', () => {
      clearThumbnail();
      setExploded(!exploded);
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
        clearThumbnail();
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
      ACESFilmicToneMapping, Group, OrthographicCamera, PerspectiveCamera, Scene,
      Vector3, WebGLRenderer, LoadingManager, GLTFLoader, DRACOLoader,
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
    GimbalStudio.lightGimbal(renderer, scene, new Vector3(-.024, .004, .043));
    GimbalStudio.setGimbalShadows(rig.assembly);
    scene.add(rig.assembly);

    beginInteraction(renderer, scene, perspective, orthographic, rig);
    viewer.classList.add('ready');
  }

  start().catch(error => {
    console.warn('KTG interactive preview unavailable:', error);
    status.textContent = '3D preview unavailable · Still view shown';
    instructions.textContent = 'The still view shows the KTG gimbal.';
  });
})();
