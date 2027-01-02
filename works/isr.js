(() => {
  'use strict';

  const viewer = document.getElementById('isr-viewer');
  const controls = document.getElementById('isr-controls');
  const status = document.getElementById('isr-status');
  const instructions = document.getElementById('isr-instructions');
  const reticle = document.getElementById('isr-reticle');
  const radians = Math.PI / 180;
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  // Touch screens have no pointer to follow and no arrow keys, so they get their own wording.
  const touch = matchMedia('(hover: none) and (pointer: coarse)').matches;
  const aimLabel = touch ? 'TAP TO AIM' : 'POINTER TRACKING';
  const halfTurn = 180;
  const tiltLimit = 60;
  const views = { isometric: [-45, Math.atan(1 / Math.sqrt(2)) / radians], top: [0, 90], front: [0, 0], right: [90, 0] };
  const arrows = { ArrowLeft: [-8, 0], ArrowRight: [8, 0], ArrowUp: [0, 8], ArrowDown: [0, -8] };
  // Original node IDs. Offsets are in millimetres in the Y-up assembly, mainly along the lens axis.
  const movement = [
    { nodes: [149], offset: [0, 0, 145], start: 0, end: .62 }, // Front cover
    { nodes: [197], offset: [0, 0, -72], start: 0, end: .62 }, // Rear cover
    { nodes: [198], offset: [0, 0, -185], start: .04, end: .72 }, // Outer yoke
    { nodes: [153], offset: [-10, 40, 42], start: .22, end: .86 }, // Tele camera
    { nodes: [154], offset: [-10, 0, 42], start: .25, end: .88 }, // Thermal camera
    { nodes: [155], offset: [-10, -38, 42], start: .28, end: .90 }, // CT11 35 mm camera
    { nodes: [179], offset: [36, -34, 42], start: .28, end: .90 }, // CT11 13.4 mm camera
    { nodes: [2], offset: [44, 20, 42], start: .25, end: .88 }, // Fifth camera
    { nodes: [150], offset: [34, 50, -20], start: .38, end: 1 }, // Camera brackets
    { nodes: [199], offset: [44, 2, -24], start: .38, end: 1 },
    { nodes: [152], offset: [-10, 18, -16], start: .38, end: 1 },
    { nodes: [151], offset: [-10, -18, -18], start: .38, end: 1 },
    { nodes: [200], offset: [-10, -58, -18], start: .38, end: 1 },
    { nodes: [202], offset: [-40, -38, -14], start: .38, end: 1 },
    { nodes: [203], offset: [66, -36, -28], start: .38, end: 1 },
    { nodes: [176], offset: [-34, -4, 0], start: .34, end: .94 }, // Tilt axis and motor
    { nodes: [177], offset: [-62, -4, 0], start: .32, end: .92 },
    { nodes: [178], offset: [-94, -4, 0], start: .30, end: .90 },
    { nodes: [201], offset: [74, -4, -6], start: .32, end: .92 }, // Bearing
  ];
  const lenses = {
    tele: {
      title: 'CEO Tele', caption: 'TELEPHOTO ILLUSTRATION', crop: .30, aperture: [.0138, .0111, .071], radius: .0087,
      description: 'The tightest crop brings the kingfisher’s eye and feather detail closer.',
    },
    thermal: {
      title: 'CEO Thermal 40D', caption: 'THERMAL ILLUSTRATION', crop: 1, aperture: [.0135, -.0165, .0797], radius: .0094,
      description: 'A false-color treatment of the photograph illustrates how the bird could stand out from cooler surroundings.',
    },
    ct35: {
      title: 'CT11 · 35 mm', caption: '35 MM · NARROWER VIEW', crop: 13.4 / 35,
      aperture: [.0135, -.0527, .075], radius: .0165, rimNormal: [-.20, -.52, .83],
      description: 'The longer focal length shows a narrower part of the same scene.',
    },
    ct13: {
      title: 'CT11 · 13.4 mm', caption: '13.4 MM · WIDER VIEW', crop: 1,
      aperture: [.0483, -.0494, .0755], radius: .0111, rimNormal: [.08, -.16, .984],
      description: 'The shorter focal length shows more of the surroundings.',
    },
  };
  let focusLens = () => {};

  function setupLensPreview() {
    const panel = document.getElementById('isr-lenses');
    const title = document.getElementById('isr-lens-title');
    const description = document.getElementById('isr-lens-description');
    const frames = document.getElementById('isr-lens-frames');
    const figures = frames.querySelectorAll('figure');
    const compare = document.getElementById('isr-lens-compare');
    const thermalKey = document.getElementById('isr-thermal-key');
    const note = document.getElementById('isr-lens-note');
    const picker = viewer.querySelector('.lens-picker');
    const buttons = picker.querySelectorAll('[data-lens]');
    let current = 'ct35';
    let comparing = true;
    let previewVersion = 0;

    function renderPreview() {
      const { title: name, description: detail } = lenses[current];
      const thermal = current === 'thermal';
      const ct11 = current === 'ct35' || current === 'ct13';
      const showingComparison = ct11 && comparing;
      title.textContent = name;
      description.textContent = detail;
      compare.hidden = !ct11;
      compare.setAttribute('aria-pressed', String(showingComparison));
      thermalKey.hidden = !thermal;
      frames.classList.toggle('compare', showingComparison);
      figures[1].hidden = !showingComparison;
      const shown = showingComparison ? ['ct13', 'ct35'] : [current];
      note.textContent = ct11
        ? 'Illustrative framing from a fixed viewpoint with equal sensor sizes.'
        : thermal ? 'Simulated thermal palette applied to a wildlife photograph. No measured temperatures.' : 'Illustrative crop.';
      for (const button of buttons) button.setAttribute('aria-pressed', String(button.dataset.lens === current));

      const version = ++previewVersion;
      isrLensScene.loaded.then(() => {
        if (version !== previewVersion) return;
        shown.forEach((key, index) => {
          const { caption, crop } = lenses[key];
          const figure = figures[index];
          const canvas = figure.querySelector('canvas');
          canvas.setAttribute('aria-label', `${caption}. A kingfisher perched on a branch.`);
          figure.querySelector('figcaption').textContent = caption;
          isrLensScene.draw(canvas, crop, thermal);
        });
      }).catch(() => {
        if (version === previewVersion) note.textContent = 'The kingfisher photograph could not be loaded.';
      });
    }

    for (const button of buttons) button.addEventListener('click', () => {
      current = button.dataset.lens;
      renderPreview();
      focusLens(current);
    });
    compare.addEventListener('click', () => {
      comparing = !comparing;
      renderPreview();
    });
    renderPreview();
    panel.hidden = false;
    picker.hidden = false;
  }

  async function createLensGlow(loader) {
    const steps = 64;
    const bands = [
      [.74, 0], [.85, .14], [.94, .58], [.99, .97], [1.06, .97],
      [1.14, .56], [1.25, .24], [1.4, 0],
    ];
    const outerRadius = bands.at(-1)[0];
    const vertexCount = steps * bands.length;
    const vertices = new Float32Array(vertexCount * 7);
    const indices = new Uint16Array(steps * (bands.length - 1) * 6);
    let index = 0;
    for (const [band, [radius, alpha]] of bands.entries()) {
      for (let segment = 0; segment < steps; segment++) {
        const angle = segment * Math.PI * 2 / steps;
        const vertex = band * steps + segment;
        vertices.set([radius * Math.cos(angle), radius * Math.sin(angle), 0, .012, .105, .9, alpha], vertex * 7);
        if (band === bands.length - 1) continue;
        const next = band * steps + (segment + 1) % steps;
        indices.set([vertex, vertex + steps, next, next, vertex + steps, next + steps], index);
        index += 6;
      }
    }
    const bytes = new Uint8Array(vertices.byteLength + indices.byteLength);
    bytes.set(new Uint8Array(vertices.buffer));
    bytes.set(new Uint8Array(indices.buffer), vertices.byteLength);
    const uri = 'data:application/octet-stream;base64,' + btoa(String.fromCharCode(...bytes));
    const model = {
      asset: { version: '2.0' }, extensionsUsed: ['KHR_materials_unlit'],
      scenes: [{ nodes: [0] }], nodes: [{ mesh: 0 }],
      meshes: [{ primitives: [{ attributes: { POSITION: 0, COLOR_0: 1 }, indices: 2, material: 0 }] }],
      materials: [{ alphaMode: 'BLEND', extensions: { KHR_materials_unlit: {} } }],
      buffers: [{ uri, byteLength: bytes.byteLength }],
      bufferViews: [
        { buffer: 0, byteLength: vertices.byteLength, byteStride: 28, target: 34962 },
        { buffer: 0, byteOffset: vertices.byteLength, byteLength: indices.byteLength, target: 34963 },
      ],
      accessors: [
        { bufferView: 0, componentType: 5126, count: vertexCount, type: 'VEC3', min: [-outerRadius, -outerRadius, 0], max: [outerRadius, outerRadius, 0] },
        { bufferView: 0, byteOffset: 12, componentType: 5126, count: vertexCount, type: 'VEC4' },
        { bufferView: 1, componentType: 5123, count: indices.length, type: 'SCALAR' },
      ],
    };
    const { scene } = await loader.parseAsync(JSON.stringify(model), '');
    const glow = scene.children[0];
    // Keep the UI highlight saturated against the light housing after scene tone mapping.
    glow.material.toneMapped = false;
    glow.visible = false;
    return glow;
  }

  async function createOpticalInsert(loader) {
    const steps = 64;
    // A convex front element meets a narrow recessed retaining ring.
    const profile = [
      [0, .17], [.25, .16], [.5, .13], [.72, .085], [.9, .035], [1, 0],
      [1.025, -.006], [1.05, -.046], [1.092, -.046], [1.124, -.025], [1.147, -.025], [1.16, -.1],
    ];
    const glassBands = 5;
    const count = profile.length * steps;
    const vertices = new Float32Array(count * 6);
    const indices = new Uint16Array(steps * (profile.length - 1) * 6);
    for (const [layer, [radius, depth]] of profile.entries()) {
      const [r0, z0] = profile[Math.max(0, layer - 1)];
      const [r1, z1] = profile[Math.min(profile.length - 1, layer + 1)];
      const slope = layer ? (z0 - z1) / (r1 - r0) : 0;
      const normal = 1 / Math.hypot(1, slope);
      for (let step = 0; step < steps; step++) {
        const angle = step / steps * 2 * Math.PI;
        const x = Math.cos(angle);
        const y = Math.sin(angle);
        const vertex = layer * steps + step;
        vertices.set([radius * x, radius * y, depth, x * slope * normal, y * slope * normal, normal], vertex * 6);
        if (layer < profile.length - 1) {
          const next = layer * steps + (step + 1) % steps;
          indices.set([vertex, vertex + steps, next, next, vertex + steps, next + steps], vertex * 6);
        }
      }
    }
    const bytes = new Uint8Array(vertices.byteLength + indices.byteLength);
    bytes.set(new Uint8Array(vertices.buffer));
    bytes.set(new Uint8Array(indices.buffer), vertices.byteLength);
    const uri = 'data:application/octet-stream;base64,' + btoa(String.fromCharCode(...bytes));
    const glassCount = glassBands * steps * 6;
    const model = {
      asset: { version: '2.0' }, extensionsUsed: ['KHR_materials_clearcoat'],
      scenes: [{ nodes: [0] }], nodes: [{ mesh: 0 }],
      meshes: [{ primitives: [
        { attributes: { POSITION: 0, NORMAL: 1 }, indices: 2, material: 0 },
        { attributes: { POSITION: 0, NORMAL: 1 }, indices: 3, material: 1 },
      ] }],
      materials: [
        { pbrMetallicRoughness: { metallicFactor: 0, roughnessFactor: .15 },
          extensions: { KHR_materials_clearcoat: { clearcoatFactor: .58, clearcoatRoughnessFactor: .15 } } },
        { pbrMetallicRoughness: { baseColorFactor: [.009, .010, .012, 1], metallicFactor: .40, roughnessFactor: .41 } },
      ],
      buffers: [{ uri, byteLength: bytes.byteLength }],
      bufferViews: [
        { buffer: 0, byteLength: vertices.byteLength, byteStride: 24, target: 34962 },
        { buffer: 0, byteOffset: vertices.byteLength, byteLength: indices.byteLength, target: 34963 },
      ],
      accessors: [
        { bufferView: 0, componentType: 5126, count, type: 'VEC3', min: [-1.16, -1.16, -.1], max: [1.16, 1.16, .17] },
        { bufferView: 0, byteOffset: 12, componentType: 5126, count, type: 'VEC3' },
        { bufferView: 1, componentType: 5123, count: glassCount, type: 'SCALAR' },
        { bufferView: 1, byteOffset: glassCount * 2, componentType: 5123, count: indices.length - glassCount, type: 'SCALAR' },
      ],
    };
    const { scene } = await loader.parseAsync(JSON.stringify(model), '');
    return scene.children[0];
  }

  function finishGlass(template, shade, tint, studio, { sideLight = 0, film, silverCoating = 0 } = {}) {
    const material = template.clone();
    material.color.set(shade);
    material.envMapIntensity = .48;
    const coating = material.color.clone().set(tint);
    const nearFilm = material.color.clone().set(film?.[0] ?? 0);
    const grazingFilm = material.color.clone().set(film?.[1] ?? 0);
    material.onBeforeCompile = shader => {
      shader.uniforms.isrCoating = { value: coating };
      shader.uniforms.isrSideLight = { value: sideLight };
      shader.uniforms.isrFilmNear = { value: nearFilm };
      shader.uniforms.isrFilmGrazing = { value: grazingFilm };
      shader.uniforms.isrFilmStrength = { value: film?.[2] ?? 0 };
      shader.uniforms.isrSilverCoating = { value: silverCoating };
      shader.uniforms.isrKeyDirection = { value: studio.key };
      shader.uniforms.isrRimDirection = { value: studio.rim };
      shader.uniforms.isrFillDirection = { value: studio.fill };
      shader.fragmentShader = shader.fragmentShader.replace('#include <common>', /* glsl */`
        #include <common>
        uniform vec3 isrCoating;
        uniform float isrSideLight;
        uniform vec3 isrFilmNear;
        uniform vec3 isrFilmGrazing;
        uniform float isrFilmStrength;
        uniform float isrSilverCoating;
        uniform vec3 isrKeyDirection;
        uniform vec3 isrRimDirection;
        uniform vec3 isrFillDirection;

        float isrStudioCard(vec3 direction, vec3 center, vec2 size) {
          center = normalize(center);
          vec3 side = normalize(cross(vec3(0.12, 1.0, 0.0), center));
          vec3 up = cross(center, side);
          vec2 aperture = vec2(dot(side, direction), dot(up, direction)) / size;
          return exp(-2.1 * dot(aperture, aperture)) * smoothstep(0.70, 0.96, dot(center, direction));
        }
      `).replace('#include <opaque_fragment>', /* glsl */`
        vec3 lensEye = isOrthographic ? vec3(0.0, 0.0, 1.0) : normalize(vViewPosition);
        vec3 lensReflection = inverseTransformDirection(reflect(-lensEye, normal), viewMatrix);
        float incidence = saturate(dot(normal, lensEye));
        float lensEdge = pow(1.0 - incidence, 2.5);
        float key = isrStudioCard(lensReflection, isrKeyDirection, vec2(0.30, 0.34));
        float strip = isrStudioCard(lensReflection, isrRimDirection, vec2(0.12, 0.32));
        float sideStrip = isrStudioCard(lensReflection, isrFillDirection, vec2(0.24, 0.25));
        float field = pow(max(dot(lensReflection, isrFillDirection), 0.0), 5.0);
        outgoingLight += isrCoating * (0.028 * field + 0.16 * lensEdge + 0.065 * strip);
        // Keep the film on the reflected highlights and let the tint shift at grazing angles.
        float filmShift = smoothstep(0.09, 0.66, 1.0 - incidence);
        float filmReflection = 0.095 * key + 0.095 * field + 0.15 * lensEdge + 0.095 * strip + 0.21 * isrSideLight * sideStrip;
        outgoingLight += mix(isrFilmNear, isrFilmGrazing, filmShift) * (filmReflection * isrFilmStrength);

        // Reflect the studio lights in the silver film, leaving the glass visible through the coating.
        vec3 silverReflection = vec3(0.21, 0.25, 0.30) * (0.23 + 0.65 * field + 0.45 * lensEdge)
          + vec3(0.88, 0.94, 1.0) * (0.50 * key + 0.39 * strip + 0.24 * sideStrip);
        float silverReflectance = isrSilverCoating * mix(0.58, 1.0, lensEdge);
        outgoingLight = mix(outgoingLight, silverReflection, silverReflectance);
        #include <opaque_fragment>
      `);
    };
    return material;
  }

  function applyHousingFinishes(gltf, environment) {
    const titanium = { name: 'Fine matte titanium grey', color: 0x555d64, metalness: .43, roughness: .53 };
    const graphite = { name: 'Satin graphite grey', color: 0x30363d, metalness: .28, roughness: .48 };
    const finishes = new Map([[198, titanium], [149, graphite], [197, graphite]]);
    for (const [object, reference] of gltf.parser.associations) {
      const finish = finishes.get(reference.nodes);
      if (!finish || !object.isMesh) continue;
      const material = object.material.clone();
      material.name = finish.name;
      material.color.set(finish.color);
      material.metalness = finish.metalness;
      material.roughness = finish.roughness;
      material.envMap = environment;
      material.envMapIntensity = .83;
      material.onBeforeCompile = shader => {
        shader.vertexShader = shader.vertexShader.replace('#include <common>', /* glsl */`
          #include <common>
          varying vec3 vIsrFinishPosition;
        `).replace('#include <begin_vertex>', /* glsl */`
          #include <begin_vertex>
          vIsrFinishPosition = position;
        `);
        shader.fragmentShader = shader.fragmentShader.replace('#include <common>', /* glsl */`
          #include <common>
          varying vec3 vIsrFinishPosition;
        `).replace('#include <roughnessmap_fragment>', /* glsl */`
          #include <roughnessmap_fragment>
          // Fine variation in the matte finish fades out when its grain falls below a pixel.
          vec3 isrGrainPosition = vIsrFinishPosition * 3000.0;
          float isrGrainSize = max(length(dFdx(isrGrainPosition)), length(dFdy(isrGrainPosition)));
          float isrGrain = fract(sin(dot(floor(isrGrainPosition), vec3(27.19, 81.43, 47.77))) * 43758.55);
          roughnessFactor += (isrGrain - 0.5) * 0.13 * (1.0 - smoothstep(0.4, 0.9, isrGrainSize));
        `);
      };
      object.material = material;
    }
  }

  // Replace the CAD identification colors on the internal parts, which only the exploded view shows.
  function applyInternalFinishes(gltf, rig) {
    const finishes = {
      black: [0x1c1f23, .25, .5], aluminum: [0xa3abb3, .6, .42], steel: [0xc2c8ce, .8, .3],
      graphite: [0x3a4047, .35, .5], board: [0x1d4d3b, .1, .55],
    };
    const byPart = new Map();
    const assign = (finish, ids) => ids.forEach(id => byPart.set(id, finish));
    assign('black', [2, 118, 153, 154, 155, 179]);
    assign('aluminum', [128, 150, 151, 152, 177, 199, 200, 202, 203]);
    assign('graphite', [140, 176, 178]);
    assign('steel', [201]);
    assign('board', [110, 144, 175, 181]);
    const materials = new Map();
    for (const stage of new Set(rig.stages.values())) {
      stage.traverse(object => {
        if (!object.isMesh) return;
        let finish;
        for (let part = object; part !== stage && !finish; part = part.parent) {
          finish = byPart.get(gltf.parser.associations.get(part)?.nodes);
        }
        if (!finish) return;
        if (!materials.has(finish)) {
          const [color, metalness, roughness] = finishes[finish];
          const material = object.material.clone();
          material.name = `ISR internal ${finish}`;
          material.color.set(color);
          Object.assign(material, { metalness, roughness });
          materials.set(finish, material);
        }
        object.material = materials.get(finish);
      });
    }
  }

  async function addLensFinishes(loader, gltf, rig, environment, studio, Vector3) {
    const insert = await createOpticalInsert(loader);
    const [glass] = insert.children;
    glass.material.envMap = environment;
    const retainingParts = new Set([116, 118, 163, 195]);
    const collarMaterial = insert.children[1].material;
    collarMaterial.color.set(0x15181c);
    collarMaterial.roughness = .48;
    for (const [object, reference] of gltf.parser.associations) {
      if (!object.isMesh) continue;
      if (reference.nodes === 137) {
        object.material = finishGlass(glass.material, 0x101819, 0x8fbeb0, studio, {
          sideLight: .23, film: [0x2bb69d, 0x647ac4, .86],
        });
      }
      if (retainingParts.has(reference.nodes)) object.material = collarMaterial;
    }

    // Display glass for apertures whose CAD assemblies use simplified solids.
    const inserts = [
      { center: lenses.tele.aperture, radius: .008, curvature: 1.10, shade: 0x111519, tint: 0xaebdca, silverCoating: .92, camera: 153 },
      { center: [.0135, -.0165, .0792], radius: .0087, curvature: .68, shade: 0x181615, tint: 0xb49b89, camera: 154 },
      { center: [.0135, -.0527, .052], radius: .0107, curvature: 1.23, shade: 0x111519, tint: 0x849db2, film: [0x318bc4, 0x9364cc, .66], camera: 155 },
      { center: [.0483, -.0494, .0625], radius: .0088, curvature: .87, shade: 0x111718, tint: 0x97aca2, camera: 179 },
    ];
    for (const { center, radius, curvature, shade, tint, film, silverCoating, camera } of inserts) {
      const optic = insert.clone();
      optic.children[0].material = finishGlass(glass.material, shade, tint, studio, { film, silverCoating });
      optic.position.set(...center).sub(rig.pivot);
      optic.scale.set(radius, radius, radius * curvature);
      rig.stages.get(camera).add(optic);
    }

    const cover = glass.clone();
    cover.name = 'CT11 35 mm curved protective glass';
    cover.position.set(...lenses.ct35.aperture).sub(rig.pivot);
    cover.quaternion.setFromUnitVectors(new Vector3(0, 0, 1), new Vector3(...lenses.ct35.rimNormal).normalize());
    cover.scale.set(.0191, .0215, .0218);
    cover.material = finishGlass(glass.material, 0xf4faff, 0xa0acb9, studio, { silverCoating: .46 });
    cover.material.envMapIntensity = .73;
    cover.material.transmission = .98;
    cover.material.ior = 1.46;
    cover.material.thickness = .0012;
    cover.material.roughness = .035;
    cover.material.clearcoat = .24;
    cover.material.clearcoatRoughness = .12;
    cover.material.depthWrite = false;
    const coverRetainer = insert.children[1].clone();
    coverRetainer.name = 'Matte black protective glass retainer';
    coverRetainer.position.copy(cover.position);
    coverRetainer.quaternion.copy(cover.quaternion);
    coverRetainer.scale.copy(cover.scale).multiplyScalar(.90);
    coverRetainer.translateZ(-.0015);
    rig.stages.get(149).add(cover, coverRetainer);
  }

  function prepareRig(gltf, assembly, scene, Group, Vector3) {
    const parts = new Map();
    for (const [object, reference] of gltf.parser.associations) {
      if (object.parent === assembly) parts.set(reference.nodes, object);
    }
    const tiltParts = [2, 149, 150, 151, 152, 153, 154, 155, 179, 197, 199, 200, 202, 203];
    if (!tiltParts.every(id => parts.has(id))) throw new Error('Missing ISR pitch assembly parts.');

    // The CAD Z axis maps to Y in the Y-up export. The front cover is centered on both joints.
    const pivot = parts.get(149).getWorldPosition(new Vector3());
    const panJoint = new Group();
    const tiltJoint = new Group();
    panJoint.position.copy(pivot);
    scene.add(panJoint);
    panJoint.attach(assembly);
    panJoint.add(tiltJoint);
    // Each stage is a group at its joint, so lens glass travels with the part that holds it.
    const stages = new Map();
    for (const { nodes, offset, start, end } of movement) {
      const stage = new Group();
      const onTilt = tiltParts.includes(nodes[0]);
      (onTilt ? tiltJoint : panJoint).add(stage);
      for (const id of nodes) {
        if (!parts.has(id)) throw new Error('Incomplete ISR explosion layout.');
        stage.attach(parts.get(id));
        stages.set(id, stage);
      }
      stage.userData.step = { delta: new Vector3(...offset).multiplyScalar(.001), start, end };
    }
    return { assembly: panJoint, panJoint, tiltJoint, pivot, stages };
  }

  function runViewer(renderer, scene, camera, rig, glow, Vector3) {
    const { assembly, panJoint, tiltJoint, pivot } = rig;
    const stages = [...new Set(rig.stages.values())];
    const corners = [];
    const cornerStages = [];
    const min = new Vector3(Infinity, Infinity, Infinity);
    const max = new Vector3(-Infinity, -Infinity, -Infinity);
    assembly.updateWorldMatrix(true, true);
    const collectCorners = (object, stage) => {
      if (!object.visible) return;
      if (object.userData.step) stage = object;
      for (const child of object.children) collectCorners(child, stage);
      if (!object.isMesh) return;
      object.geometry.computeBoundingBox();
      const bounds = object.geometry.boundingBox;
      for (const x of [bounds.min.x, bounds.max.x]) {
        for (const y of [bounds.min.y, bounds.max.y]) {
          for (const z of [bounds.min.z, bounds.max.z]) {
            const corner = new Vector3(x, y, z).applyMatrix4(object.matrixWorld);
            min.min(corner);
            max.max(corner);
            corners.push(corner);
            cornerStages.push(stage);
          }
        }
      }
    };
    collectCorners(assembly, null);
    if (!corners.length) throw new Error('ISR assembly has no visible geometry.');
    const aimRadius = Math.sqrt(corners.reduce((largest, corner) => Math.max(largest, corner.distanceToSquared(pivot)), 0));
    const center = min.clone().lerp(max, .5);
    for (const corner of corners) corner.sub(center);
    const right = new Vector3();
    const target = new Vector3();
    const offset = new Vector3();
    const forward = new Vector3(0, 0, 1);
    const rimNormal = new Vector3();
    const modeButtons = controls.querySelectorAll('[data-mode]');
    let [azimuth, elevation] = views.isometric;
    const picker = viewer.querySelector('.lens-picker');
    let aspect = 1;
    // Strips covered by the lens buttons and the status line, in pixels.
    let clearTop = 0;
    let clearBottom = 0;
    let drag = null;
    let inspectedLens = null;
    let mode = 'aim';
    let pan = 0;
    let tilt = 0;
    let panTarget = 0;
    let tiltTarget = 0;
    let aimFrame = 0;
    let lastAimTime = 0;
    let progress = 0;

    const smooth = value => value * value * (3 - 2 * value);

    function applyPose() {
      for (const stage of stages) {
        const { delta, start, end } = stage.userData.step;
        stage.position.copy(delta).multiplyScalar(smooth(Math.max(0, Math.min(1, (progress - start) / (end - start)))));
      }
    }

    function render() {
      const yaw = azimuth * radians;
      const pitch = elevation * radians;
      const horizontal = Math.cos(pitch);
      right.set(Math.cos(yaw), 0, -Math.sin(yaw));
      camera.up.set(-Math.sin(yaw) * Math.sin(pitch), horizontal, -Math.cos(yaw) * Math.sin(pitch));
      const spread = smooth(progress);
      target.copy(mode === 'aim' ? pivot : center);
      if (mode === 'aim' && spread) target.lerp(center, spread);
      if (inspectedLens) target.lerp(offset.set(...lenses[inspectedLens].aperture), .24);

      const aimTop = .96 * aimRadius * Math.max(1, 1 / aspect);
      if (mode === 'aim' && !spread) {
        camera.top = aimTop;
      } else {
        // Fit the parts where they are now, and center the view on them as they separate.
        let left = Infinity;
        let rightEdge = -Infinity;
        let bottom = Infinity;
        let top = -Infinity;
        for (const [index, corner] of corners.entries()) {
          const shift = cornerStages[index]?.position;
          const x = corner.dot(right) + (shift ? shift.dot(right) : 0);
          const y = corner.dot(camera.up) + (shift ? shift.dot(camera.up) : 0);
          left = Math.min(left, x);
          rightEdge = Math.max(rightEdge, x);
          bottom = Math.min(bottom, y);
          top = Math.max(top, y);
        }
        target.addScaledVector(right, (left + rightEdge) / 2 * spread).addScaledVector(camera.up, (bottom + top) / 2 * spread);
        offset.copy(target).sub(center);
        const shiftX = offset.dot(right);
        const shiftY = offset.dot(camera.up);
        const halfWidth = Math.max(rightEdge - shiftX, shiftX - left);
        const halfHeight = Math.max(top - shiftY, shiftY - bottom);
        camera.top = (inspectedLens ? 1.05 : 1.11) * Math.max(halfHeight, halfWidth / aspect);
        if (mode === 'aim') camera.top = Math.max(aimTop, camera.top);
      }
      camera.position.set(Math.sin(yaw) * horizontal, Math.sin(pitch), Math.cos(yaw) * horizontal).add(target);
      camera.lookAt(target);
      const unitsPerPixel = 2 * camera.top / Math.max(1, viewer.clientHeight - clearTop - clearBottom);
      camera.right = camera.top * aspect;
      camera.left = -camera.right;
      camera.bottom = -camera.top - clearBottom * unitsPerPixel;
      camera.top += clearTop * unitsPerPixel;
      camera.updateProjectionMatrix();
      renderer.render(scene, camera);

    }

    function fit() {
      const width = Math.max(1, viewer.clientWidth);
      const height = Math.max(1, viewer.clientHeight);
      // Keep the model clear of the lens buttons in every mode.
      const covered = !picker.hidden;
      clearTop = covered ? picker.offsetTop + picker.offsetHeight + 6 : 0;
      clearBottom = covered && status.offsetTop > height / 2 ? height - status.offsetTop : 0;
      aspect = width / Math.max(1, height - clearTop - clearBottom);
      renderer.setSize(width, height, false);
      render();
    }

    function report(label) {
      if (status.dataset.label === label) return;
      status.dataset.label = label;
      status.textContent = label;
    }

    function setMode(nextMode) {
      const dragId = drag?.id;
      drag = null;
      if (dragId !== undefined && viewer.hasPointerCapture(dragId)) viewer.releasePointerCapture(dragId);
      viewer.classList.remove('dragging');
      cancelAnimationFrame(aimFrame);
      aimFrame = 0;
      reticle.hidden = true;
      mode = nextMode;
      const exploding = mode === 'explode';
      tiltTarget = 0;
      if (exploding) panTarget = nearestTurn(0, pan);
      else {
        pan = panTarget = tilt = 0;
        panJoint.rotation.y = tiltJoint.rotation.x = 0;
      }
      const aiming = mode === 'aim';
      viewer.classList.toggle('aim', aiming);
      for (const button of modeButtons) button.setAttribute('aria-pressed', String(button.dataset.mode === mode));
      instructions.textContent = aiming
        ? touch ? 'Tap the model to aim the camera. Tap near an edge to reach its limits.' : 'Move your pointer or tap to aim. Use the arrow keys to move or Home to center.'
        : exploding ? touch ? 'Drag to orbit the separated parts. Select Exploded View again to reassemble.' : 'Drag or use the arrow keys to rotate the exploded assembly. Select Exploded View again to reassemble.'
        : touch ? 'Tap a lens icon to inspect it. Drag to rotate the model.' : 'Choose a lens icon to inspect it. Drag or use the arrow keys to rotate. Press Home for the isometric view.';
      if (exploding || progress) queueAim();
    }

    function modeLabel() {
      return mode === 'aim' ? aimLabel : mode === 'explode' ? 'EXPLODED VIEW' : 'MODEL ORBIT';
    }

    function chooseView(view) {
      inspectedLens = null;
      [azimuth, elevation] = views[view];
      report(modeLabel());
      render();
    }

    function drawAim(now) {
      const elapsed = Math.max(0, Math.min(now - lastAimTime, 40));
      const ease = reducedMotion.matches ? 1 : 1 - Math.exp(-elapsed / 95);
      lastAimTime = now;
      // Hold the joints at center until the parts are back together.
      if (!progress) {
        pan += (panTarget - pan) * ease;
        tilt += (tiltTarget - tilt) * ease;
        if (Math.abs(panTarget - pan) < .05) pan = panTarget;
        if (Math.abs(tiltTarget - tilt) < .05) tilt = tiltTarget;
      }
      const goal = Number(mode === 'explode');
      if (progress !== goal && (!goal || (pan === panTarget && tilt === tiltTarget))) {
        const travel = elapsed / 2300;
        progress = reducedMotion.matches ? goal : Math.max(0, Math.min(1, progress + (goal ? travel : -travel)));
        applyPose();
      }
      panJoint.rotation.y = pan * radians;
      tiltJoint.rotation.x = -tilt * radians;
      render();
      aimFrame = progress === goal && pan === panTarget && tilt === tiltTarget ? 0 : requestAnimationFrame(drawAim);
    }

    function queueAim() {
      if (aimFrame) return;
      lastAimTime = performance.now();
      aimFrame = requestAnimationFrame(drawAim);
    }

    function nearestTurn(angle, from) {
      const difference = (angle - from) % 360;
      if (difference > halfTurn) return from + difference - 360;
      if (difference < -halfTurn) return from + difference + 360;
      return from + difference;
    }

    function aimAt(event) {
      const bounds = viewer.getBoundingClientRect();
      const x = Math.max(0, Math.min(1, (event.clientX - bounds.left) / bounds.width));
      const y = Math.max(0, Math.min(1, (event.clientY - bounds.top) / bounds.height));
      // Leave an inset at each edge so the full travel remains reachable on small screens.
      const aimY = Math.max(0, Math.min(1, (event.clientY - bounds.top - clearTop) / (bounds.height - clearTop - clearBottom)));
      const travel = fraction => Math.max(-1, Math.min(1, (2 * fraction - 1) / .84));
      panTarget = nearestTurn(travel(x) * halfTurn, panTarget);
      tiltTarget = -travel(aimY) * tiltLimit;
      reticle.style.left = `${x * 100}%`;
      reticle.style.top = `${y * 100}%`;
      reticle.hidden = false;
      queueAim();
    }

    function centerAim() {
      reticle.hidden = true;
      panTarget = nearestTurn(0, pan);
      tiltTarget = 0;
      queueAim();
    }

    function rotate(dx, dy) {
      azimuth = (azimuth + dx) % 360;
      elevation = Math.max(-90, Math.min(90, elevation + dy));
      report(modeLabel());
      render();
    }

    const clearThumbnail = globalThis.mountGimbalViewThumbnails(viewer, {
      capture: () => ({ mode, azimuth, elevation, inspectedLens, panTarget, tiltTarget, status: status.textContent }),
      show(view) {
        setMode('orbit');
        chooseView(view);
      },
      restore(saved) {
        setMode(saved.mode);
        azimuth = saved.azimuth;
        elevation = saved.elevation;
        inspectedLens = saved.inspectedLens;
        panTarget = saved.panTarget;
        tiltTarget = saved.tiltTarget;
        report(saved.status);
        if (mode === 'aim') queueAim();
        render();
      },
    });
    focusLens = key => {
      clearThumbnail();
      const lens = lenses[key];
      glow.position.set(...lens.aperture).sub(pivot);
      glow.scale.setScalar(lens.radius);
      if (lens.rimNormal) glow.quaternion.setFromUnitVectors(forward, rimNormal.set(...lens.rimNormal).normalize());
      else glow.quaternion.identity();
      glow.visible = true;
      if (mode === 'aim') {
        centerAim();
        return;
      }
      if (mode === 'explode') {
        render();
        return;
      }
      inspectedLens = key;
      azimuth = key === 'ct13' ? 12 : -12;
      elevation = 7;
      report(`${lenses[key].title.toUpperCase()} · LENS INSPECTION`);
      render();
    };
    for (const button of modeButtons) button.addEventListener('click', () => {
      clearThumbnail();
      const nextMode = button.dataset.mode;
      const wasExploded = mode === 'explode';
      setMode(nextMode === 'explode' && wasExploded ? 'orbit' : nextMode);
      // Keep the visitor's angle while the parts separate and come back together.
      if (nextMode === 'explode' || (nextMode === 'orbit' && wasExploded)) {
        inspectedLens = null;
        report(modeLabel());
        render();
      } else chooseView('isometric');
    });
    viewer.addEventListener('pointerdown', event => {
      if (mode === 'aim' || !event.isPrimary || event.button !== 0 || event.target.closest('button')) return;
      drag = { id: event.pointerId, x: event.clientX, y: event.clientY };
      viewer.setPointerCapture(event.pointerId);
      viewer.classList.add('dragging');
      viewer.focus({ preventScroll: true });
    });
    viewer.addEventListener('pointermove', event => {
      if (mode === 'aim') {
        if (event.isPrimary && event.pointerType !== 'touch' && !event.target.closest('.lens-picker')) aimAt(event);
        return;
      }
      if (drag?.id !== event.pointerId) return;
      const dx = event.clientX - drag.x;
      const dy = event.clientY - drag.y;
      drag.x = event.clientX;
      drag.y = event.clientY;
      if (dx || dy) rotate(-dx * .45, dy * .45);
    });
    viewer.addEventListener('click', event => {
      if (mode === 'aim' && event.detail > 0 && !event.target.closest('.lens-picker')) aimAt(event);
    });
    viewer.addEventListener('pointerleave', event => {
      if (mode === 'aim' && event.pointerType !== 'touch') centerAim();
    });
    for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) {
      viewer.addEventListener(type, event => {
        if (drag?.id !== event.pointerId) return;
        drag = null;
        viewer.classList.remove('dragging');
      });
    }
    viewer.addEventListener('keydown', event => {
      if (event.target !== viewer) return;
      if (event.key === 'Home') {
        event.preventDefault();
        clearThumbnail();
        if (mode === 'aim') centerAim();
        else chooseView('isometric');
      } else if (Object.hasOwn(arrows, event.key)) {
        event.preventDefault();
        const [x, y] = arrows[event.key];
        if (mode === 'aim') {
          reticle.hidden = true;
          panTarget += x;
          tiltTarget = Math.max(-tiltLimit, Math.min(tiltLimit, tiltTarget + y));
          queueAim();
        } else rotate(x, y);
      }
    });

    controls.hidden = false;
    instructions.hidden = false;
    setMode('aim');
    report(aimLabel);
    fit();
    const resizes = new ResizeObserver(fit);
    resizes.observe(viewer);
    resizes.observe(picker);
  }

  async function start() {
    const {
      ACESFilmicToneMapping, DRACOLoader, GLTFLoader, Group, LoadingManager,
      OrthographicCamera, Scene, Vector3, WebGLRenderer,
    } = globalThis.KTG1Render;
    const source = globalThis.ISRModelData;
    status.textContent = 'LOADING 3D MODEL…';
    const renderer = new WebGLRenderer({ antialias: true, alpha: false });
    renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 1.6));
    renderer.transmissionResolutionScale = .75;
    renderer.setClearColor(0xf0f2f8);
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
    let gltf;
    try {
      const bytes = Uint8Array.from(atob(source.glb), character => character.charCodeAt(0));
      gltf = await loader.parseAsync(bytes.buffer, '');
    } finally {
      draco.dispose();
    }

    const assembly = gltf.scene.getObjectByName('ISR_EVT');
    if (!assembly) throw new Error('Missing ISR assembly.');
    // The two CT11 optical-path placeholders are outside the housing and omitted from the presentation.
    for (const [object, reference] of gltf.parser.associations) {
      if (reference.nodes === 157 || reference.nodes === 196) object.visible = false;
    }

    const scene = new Scene();
    const camera = new OrthographicCamera(-1, 1, 1, -1, .01, 4);
    const rig = prepareRig(gltf, assembly, scene, Group, Vector3);
    const studio = GimbalStudio.lightGimbal(renderer, scene, rig.pivot);
    applyHousingFinishes(gltf, scene.environment);
    applyInternalFinishes(gltf, rig);
    await addLensFinishes(loader, gltf, rig, scene.environment, studio, Vector3);
    GimbalStudio.setGimbalShadows(rig.assembly);
    const glow = await createLensGlow(loader);
    rig.stages.get(149).add(glow);
    runViewer(renderer, scene, camera, rig, glow, Vector3);
    viewer.classList.add('ready');
  }

  setupLensPreview();
  start().catch(error => {
    console.warn('ISR interactive preview unavailable:', error);
    controls.hidden = true;
    instructions.hidden = true;
    status.textContent = '3D PREVIEW UNAVAILABLE · STILL VIEW SHOWN';
  });
})();
