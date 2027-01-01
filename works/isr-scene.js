const isrLensScene = (() => {
  'use strict';

  const photo = new Image();
  const thermalPhoto = new Image();
  photo.src = 'assets/isr-kingfisher.webp';
  thermalPhoto.src = 'assets/isr-kingfisher-thermal.webp';
  const loaded = Promise.all([photo.decode(), thermalPhoto.decode()]);

  function draw(canvas, crop, thermal) {
    const ctx = canvas.getContext('2d');
    if (thermal) {
      // This pre-rendered false-color illustration uses the same framing as the wide photo example.
      ctx.drawImage(thermalPhoto, 0, 0, canvas.width, canvas.height);
      return;
    }
    const aspect = canvas.width / canvas.height;
    const width = crop * Math.min(photo.naturalWidth, photo.naturalHeight * aspect);
    const height = width / aspect;
    const left = Math.max(0, Math.min(photo.naturalWidth - width, photo.naturalWidth * .59 - width / 2));
    const top = Math.max(0, Math.min(photo.naturalHeight - height, photo.naturalHeight * .45 - height / 2));
    ctx.drawImage(photo, left, top, width, height, 0, 0, canvas.width, canvas.height);
  }

  return { loaded, draw };
})();
