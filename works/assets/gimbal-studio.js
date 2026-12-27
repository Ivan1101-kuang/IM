(() => {
  'use strict';

  const { BoxGeometry, Color, DirectionalLight, HemisphereLight, Mesh, MeshBasicMaterial, PMREMGenerator, Scene } = globalThis.KTG1Render;
  const softboxes = [
    { name: 'Key', position: [-3.8, 4.7, 4.5], size: [3.6, 4.5], color: 0xfff2e3, radiance: 5.2, intensity: 1.85 },
    { name: 'Fill', position: [4.5, 1.7, 3.7], size: [3.2, 3.3], color: 0xe4efff, radiance: 1.75, intensity: .42 },
    { name: 'Rim', position: [2.3, 4.3, -4.4], size: [1.5, 4.1], color: 0xf5f8ff, radiance: 3.4, intensity: .58 },
  ];

  function lightGimbal(renderer, scene, focus) {
    // The panels live in the reflection environment so their shapes respond to
    // material roughness without appearing in the viewer background.
    const studio = new Scene();
    studio.background = new Color().setRGB(.14, .15, .17);
    const panelGeometry = new BoxGeometry(1, 1, 1);
    const directions = {};
    for (const { name, position, size, color, radiance, intensity } of softboxes) {
      const material = new MeshBasicMaterial({ color });
      material.color.multiplyScalar(radiance);
      const panel = new Mesh(panelGeometry, material);
      panel.position.set(...position);
      panel.lookAt(0, 0, 0);
      panel.scale.set(...size, .01);
      studio.add(panel);

      const direction = panel.position.clone().normalize();
      directions[name.toLowerCase()] = direction;
      const light = new DirectionalLight(color, intensity);
      light.name = `Studio ${name.toLowerCase()}`;
      light.position.copy(focus).addScaledVector(direction, .9);
      light.target.position.copy(focus);
      if (name === 'Key') {
        light.castShadow = true;
        const { shadow } = light;
        const mapSize = matchMedia('(pointer: coarse)').matches ? 512 : 1024;
        shadow.mapSize.set(mapSize, mapSize);
        Object.assign(shadow.camera, { left: -.28, right: .28, top: .28, bottom: -.28, near: .45, far: 1.4 });
        shadow.camera.updateProjectionMatrix();
        shadow.normalBias = .0007;
        shadow.bias = -.0002;
        shadow.radius = 2.5;
        shadow.intensity = .58;
      }
      scene.add(light, light.target);
    }

    const bounce = new Mesh(panelGeometry, new MeshBasicMaterial({ color: 0xb6bcc5 }));
    bounce.position.set(0, -4.8, 1.4);
    bounce.lookAt(0, 0, 0);
    bounce.scale.set(8, 6, .01);
    studio.add(bounce);

    const pmrem = new PMREMGenerator(renderer);
    try {
      scene.environment = pmrem.fromScene(studio, .025).texture;
      scene.environmentIntensity = .88;
    } finally {
      pmrem.dispose();
      panelGeometry.dispose();
      for (const panel of studio.children) panel.material.dispose();
    }

    scene.add(new HemisphereLight(0xf2f6ff, 0xb9b1a8, .26));
    renderer.shadowMap.enabled = true;
    return directions;
  }

  function setGimbalShadows(assembly) {
    assembly.traverseVisible(object => {
      if (!object.isMesh) return;
      const materials = Array.isArray(object.material) ? object.material : [object.material];
      // The current opacity/transmission model has no colored shadow pass.
      const opaque = materials.every(material => !material.transparent && !material.transmission && !material.isMeshBasicMaterial);
      object.castShadow = opaque;
      object.receiveShadow = opaque;
    });
  }

  globalThis.GimbalStudio = { lightGimbal, setGimbalShadows };
})();
