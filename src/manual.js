/* Render locally so the manual can use the device's Chinese fonts while offline. */
function manualPDF(images) {
    const encode = value => new TextEncoder().encode(value);
    const parts = [];
    const offsets = [0];
    let length = 0;
    function write(value) {
        const data = typeof value === 'string' ? encode(value) : value;
        parts.push(data);
        length += data.length;
    }
    function object(id, body, stream) {
        offsets[id] = length;
        write(id + ' 0 obj\n' + body);
        if (stream) {
            write(' /Length ' + stream.length + ' >>\nstream\n');
            write(stream);
            write('\nendstream');
        }
        write('\nendobj\n');
    }
    write('%PDF-1.4\n');
    object(1, '<< /Type /Catalog /Pages 2 0 R >>');
    const pages = images.map((_, index) => (3 + index * 3) + ' 0 R');
    object(2, '<< /Type /Pages /Count ' + pages.length + ' /Kids [' + pages.join(' ') + '] >>');
    images.forEach((image, index) => {
        const id = 3 + index * 3;
        object(id, '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /XObject << /Photo ' +
            (id + 1) + ' 0 R >> >> /Contents ' + (id + 2) + ' 0 R >>');
        object(id + 1, '<< /Type /XObject /Subtype /Image /Width 1190 /Height 1684 /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode', image);
        object(id + 2, '<<', encode('q 595 0 0 842 0 0 cm /Photo Do Q'));
    });
    const xref = length;
    write('xref\n0 ' + offsets.length + '\n0000000000 65535 f \n');
    for (const offset of offsets.slice(1)) write(String(offset).padStart(10, '0') + ' 00000 n \n');
    write('trailer\n<< /Size ' + offsets.length + ' /Root 1 0 R >>\nstartxref\n' + xref + '\n%%EOF\n');
    return new Blob(parts, { type: 'application/pdf' });
}

// The fly head from thumbnails/logo.svg, drawn as shapes: a picture file would lock
// the canvas when the page is opened from disk. The eye dots are larger for print.
function drawFlyHead(ctx, x, y, height) {
    const ink = '#100e19';
    const head = 'M-46-120L0-142L46-120L70 20L136 84L104 138L48 166L-48 166L-104 138L-136 84L-70 20z';
    const mouth = 'M-30 150H30L42 188L22 208H-22L-42 188z';
    const spikes = 'M-40-112L-46-160L-16-130zM40-112L46-160L16-130zM-12-132L0-178L12-132zM-112 100L-158 122L-104 132zM112 100L158 122L104 132zM-88 134L-116 168L-62 154zM88 134L116 168L62 154z';
    const eye = 'M-30-66C-58-128-146-156-196-98C-228-52-214 30-162 72C-126 98-82 88-62 52C-44 16-20-16-30-66z';
    const shape = (d, fill, stroke, width) => {
        const path = new Path2D(d);
        if (fill) { ctx.fillStyle = fill; ctx.fill(path); }
        if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = width; ctx.stroke(path); }
    };
    const both = draw => {
        draw();
        ctx.save();
        ctx.scale(-1, 1);
        draw();
        ctx.restore();
    };
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(height / 480, height / 480);
    ctx.translate(262, 224);
    ctx.lineJoin = 'round';
    for (const [color, width] of [['#a36bff', 62], [ink, 34]]) {
        shape(head + mouth + spikes, color, color, width);
        both(() => shape(eye, color, color, width));
    }
    shape(spikes + mouth, '#746a97');
    shape('M-19 208L-15 178M0 208V174M19 208L15 178', null, ink, 7);
    shape(head, '#4a4264', ink, 12);
    both(() => {
        shape('M-128 88L-74 36L-52 78L-88 124z', '#746a97');
        shape('M-100 134L-48 162H0V146L-44 140L-84 122z', '#2f2944');
    });
    both(() => {
        ctx.save();
        ctx.clip(new Path2D(eye));
        shape(eye, '#b7e32e');
        shape('M-230 20C-170 50-90 60-20-60L-20 110H-230z', '#7fa614');
        ctx.fillStyle = '#4f6b06';
        for (let row = 0; row < 11; row++) {
            for (let dotX = -222 + row % 2 * 13; dotX < -20; dotX += 26) {
                const dotY = -150 + row * 22.5;
                ctx.beginPath();
                ctx.arc(dotX, dotY, 9.5 * (1 - 0.55 * Math.hypot(dotX + 150, dotY + 78) / 190), 0, Math.PI * 2);
                ctx.fill();
            }
        }
        shape('M-202-62C-196-92-170-108-138-106C-162-96-180-78-188-44C-198-42-204-50-202-62z', '#fff');
        ctx.restore();
        shape(eye, null, ink, 12);
        shape('M-6-22L-36-40L-104-92L-166-134L-88-148L-24-122L-6-126z', '#4a4264', ink, 11);
        shape('M-138-133L-86-140L-24-115L-24-98L-88-122z', '#746a97');
    });
    shape('M-15-136H15L20-44L0-14L-20-44z', '#a36bff', ink, 10);
    shape('M0-118V-52', null, ink, 8);
    both(() => shape('M-5-6L-26 14L-38 72Q-28 92-14 78L-4 26z', '#d9ff5c', ink, 10));
    ctx.restore();
}

function manualPage(number, title, model) {
    const canvas = document.createElement('canvas');
    canvas.width = 1190;
    canvas.height = 1684;
    const ctx = canvas.getContext('2d');
    ctx.scale(2, 2);
    const ink = '#201d30';
    const muted = '#57536b';
    function text(value, x, y, size = 11, color = ink, weight = 500, width = 519) {
        ctx.font = weight + ' ' + size + 'px "Microsoft JhengHei", "PingFang TC", system-ui, sans-serif';
        ctx.fillStyle = color;
        ctx.fillText(value, x, y, width);
    }
    function block(x, y, width, height, color) {
        ctx.fillStyle = color;
        ctx.fillRect(x, y, width, height);
    }
    function caption(value, x, y) {
        ctx.textAlign = 'center';
        text(value, x, y, 10);
        ctx.textAlign = 'left';
    }
    function section(label, y) {
        block(38, y - 13, 5, 16, '#8054d5');
        text(label, 52, y, 14, ink, 800);
    }
    function rows(items, y) {
        items.forEach(([label, value], i) => {
            const top = y + i * 29;
            if (i % 2 === 0) block(38, top, 519, 29, '#f4f2f8');
            text(label, 48, top + 19, 10.5, muted, 500, 152);
            text(value, 209, top + 19, 11, ink, 650, 338);
        });
    }
    block(0, 0, 595, 842, '#fff');
    block(0, 0, 595, 96, ink);
    drawFlyHead(ctx, 37, 11, 30);
    text('ROTORCONFIG', 76, 31, 13, '#d2ff38', 900);
    text(title, 38, 71, 24, '#fff', 800, 350);
    text(model, 392, 69, 13, '#fff', 700, 165);
    block(38, 793, 519, 1, '#d7d2e2');
    text('RotorConfig   /   ' + new Date().toISOString().slice(0, 10), 38, 813, 10, muted);
    text('0' + number + '  /  02', 506, 813, 10, muted);
    return { ctx, text, block, caption, section, rows, canvas };
}

// Directions on the picture in aircraft coordinates: the nose is +z and up is +y,
// so seen from above with the nose at the top, +x is on the left.
const MANUAL_VIEWS = {
    top: { right: [-1, 0, 0], up: [0, 0, 1], toward: [0, 1, 0], light: [-0.5, 1, 0.3] },
    // Isometric, close to the cameras in the nose
    nose: { right: [Math.SQRT1_2, 0, -Math.SQRT1_2], up: [-1 / Math.sqrt(6), 2 / Math.sqrt(6), -1 / Math.sqrt(6)],
        toward: [1 / Math.sqrt(3), 1 / Math.sqrt(3), 1 / Math.sqrt(3)], light: [-0.2, 1, 0.75], focus: /^(FPV_CAM|ACTION_CAM)/ }
};

// Orthographic projection of the assembled meshes in aircraft coordinates.
// A depth buffer keeps the nearest part visible without changing the live camera.
// Without a scale the parts in focus are fitted to the picture.
function manualView(aircraft, view, width, height, scale = 0) {
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    const pixels = ctx.createImageData(width, height);
    const depth = new Float32Array(width * height).fill(-Infinity);
    const [right, up, toward] = [view.right, view.up, view.toward].map(axis => new THREE.Vector3(...axis));
    let centerX = width / 2, centerY = height / 2;
    const meshes = [];
    aircraft.updateWorldMatrix(true, true);
    const inverse = aircraft.matrixWorld.clone().invert();
    const point = new THREE.Vector3(), normal = new THREE.Vector3();
    const stationary = new Map(propGroups.map(prop => [
        prop, new THREE.Matrix4().makeRotationY(-prop.rotation.y)
    ]));
    const light = new THREE.Vector3(...view.light).normalize();
    aircraft.traverseVisible(mesh => {
        if (!mesh.isMesh || !mesh.geometry.attributes.normal || !mesh.material.color) return;
        const geometry = mesh.geometry;
        const { position, normal: normals } = geometry.attributes;
        const transform = new THREE.Matrix4().multiplyMatrices(inverse, mesh.matrixWorld);
        const correction = stationary.get(mesh.parent);
        if (correction) {
            const hub = mesh.parent.position;
            transform.premultiply(new THREE.Matrix4().makeTranslation(-hub.x, -hub.y, -hub.z));
            transform.premultiply(correction);
            transform.premultiply(new THREE.Matrix4().makeTranslation(hub.x, hub.y, hub.z));
        }
        const normalMatrix = new THREE.Matrix3().getNormalMatrix(transform);
        const color = mesh.material.color;
        const vertices = [];
        for (let i = 0; i < position.count; i++) {
            point.fromBufferAttribute(position, i).applyMatrix4(transform);
            normal.fromBufferAttribute(normals, i).applyNormalMatrix(normalMatrix);
            const illumination = 0.45 + 0.85 * Math.max(0, normal.dot(light));
            const highlight = 0.11 * Math.pow(Math.max(0, normal.y), 8);
            const shade = channel => Math.min(255, 255 * Math.sqrt(channel * illumination + highlight + 0.006));
            vertices.push({ x: point.dot(right), y: -point.dot(up), z: point.dot(toward),
                rgb: [shade(color.r), shade(color.g), shade(color.b)] });
        }
        meshes.push({ vertices, index: geometry.index?.array, near: view.focus?.test(mesh.name || mesh.parent.name) });
    });
    if (!scale) {
        const fit = parts => {
            const low = [Infinity, Infinity], high = [-Infinity, -Infinity];
            for (const { vertices } of parts) for (const { x, y } of vertices) {
                low[0] = Math.min(low[0], x); high[0] = Math.max(high[0], x);
                low[1] = Math.min(low[1], y); high[1] = Math.max(high[1], y);
            }
            return { scale: Math.min(width / (high[0] - low[0]), height / (high[1] - low[1])), x: (low[0] + high[0]) / 2, y: (low[1] + high[1]) / 2 };
        };
        const whole = fit(meshes), near = meshes.filter(mesh => mesh.near), focus = near.length ? fit(near) : whole;
        // A small camera alone would fill the picture, so the zoom is limited.
        scale = near.length ? Math.min(focus.scale * 0.8, whole.scale * 2) : whole.scale * 0.97;
        centerX -= focus.x * scale;
        centerY -= focus.y * scale;
    }
    for (const { vertices, index } of meshes) {
        for (const vertex of vertices) { vertex.x = centerX + vertex.x * scale; vertex.y = centerY + vertex.y * scale; }
        for (let i = 0; i < (index?.length ?? vertices.length); i += 3) {
            const a = vertices[index ? index[i] : i];
            const b = vertices[index ? index[i+1] : i+1];
            const c = vertices[index ? index[i+2] : i+2];
            const ux = b.x - a.x, uy = b.y - a.y, vx = c.x - a.x, vy = c.y - a.y;
            const determinant = ux * vy - uy * vx;
            if (Math.abs(determinant) < 0.00001) continue;
            const left = Math.max(0, Math.floor(Math.min(a.x, b.x, c.x)));
            const right = Math.min(width - 1, Math.ceil(Math.max(a.x, b.x, c.x)));
            const top = Math.max(0, Math.floor(Math.min(a.y, b.y, c.y)));
            const bottom = Math.min(height - 1, Math.ceil(Math.max(a.y, b.y, c.y)));
            for (let y = top; y <= bottom; y++) {
                for (let x = left; x <= right; x++) {
                    const dx = x + 0.5 - a.x, dy = y + 0.5 - a.y;
                    const f = (dx * vy - dy * vx) / determinant;
                    const g = (dy * ux - dx * uy) / determinant;
                    const e = 1 - f - g;
                    if (e < 0 || f < 0 || g < 0) continue;
                    const offset = y * width + x;
                    const z = e * a.z + f * b.z + g * c.z;
                    if (z <= depth[offset]) continue;
                    depth[offset] = z;
                    for (let channel = 0; channel < 3; channel++) {
                        pixels.data[offset * 4 + channel] = e * a.rgb[channel] + f * b.rgb[channel] + g * c.rgb[channel];
                    }
                    pixels.data[offset * 4 + 3] = 255;
                }
            }
        }
    }
    ctx.putImageData(pixels, 0, 0);
    return canvas;
}

function manualTopView(aircraft, frame) {
    const width = 860, height = 690, centerX = width / 2, centerY = height / 2;
    const span = Math.max(...frame.corners.flat().map(Math.abs)) + Math.max(frame.propRadius, (guardSpec(getConfig())?.outer ?? 0) / 25.4);
    const scale = height * 0.46 / span;
    const canvas = manualView(aircraft, MANUAL_VIEWS.top, width, height, scale);
    const ctx = canvas.getContext('2d');
    const color = frame.clearanceMm <= 0 ? '#bc2144' : '#6743b8';
    ctx.strokeStyle = color;
    ctx.lineWidth = 2;
    ctx.setLineDash([7, 6]);
    for (const [x, z] of frame.corners) {
        ctx.beginPath();
        ctx.arc(centerX - x * scale, centerY - z * scale, frame.propRadius * scale, 0, Math.PI * 2);
        ctx.stroke();
    }
    ctx.setLineDash([]);
    const [[ax, az], [bx, bz]] = frame.gap;
    ctx.beginPath();
    ctx.moveTo(centerX - ax * scale, centerY - az * scale);
    ctx.lineTo(centerX - bx * scale, centerY - bz * scale);
    ctx.lineWidth = 5;
    ctx.stroke();
    ctx.font = 'bold 32px Arial, sans-serif';
    ctx.textAlign = 'center';
    const x = centerX - (ax + bx) * scale / 2;
    const y = centerY - (az + bz) * scale / 2;
    const gap = signedGap(frame.clearanceMm) + ' mm';
    ctx.lineWidth = 9;
    ctx.strokeStyle = '#fff';
    ctx.strokeText(gap, x, y - 14);
    ctx.fillStyle = color;
    ctx.fillText(gap, x, y - 14);
    return canvas;
}

function buildManualPages(config, checks, englishMode) {
    const label = (zh, en) => englishMode ? en : zh;
    const key = config.selectedPreset;
    const kit = kitOf(PRESETS[key].model);
    const model = kit.label.replace(' 吋', '"');
    const diameter = Number(config.propDiameter === 'auto' ? config.sizeType : config.propDiameter);
    const frame = kitLayout(kit, Number(config.armLength), diameter);
    const motor = matchedMotor(config.customKV, config.motorAmps);
    const performance = calculatePerformance(config);
    const flight = estimateEndurance(config);
    const page = manualPage(1, label('整機配置說明書', 'Aircraft build manual'), model);
    // Lighter behind the aircraft, so that its black parts stand out on the dark card.
    const glow = page.ctx.createRadialGradient(183, 182, 20, 183, 182, 165);
    glow.addColorStop(0, '#a79fc6');
    glow.addColorStop(0.5, '#7b719e');
    glow.addColorStop(1, '#39334c');
    page.block(38, 112, 290, 138, glow);
    page.ctx.drawImage(manualView(droneGroup, MANUAL_VIEWS.nose, 1160, 552), 38, 112, 290, 138);
    page.caption(label('機頭特寫（等角）', 'Nose close-up, isometric'), 183, 265);
    page.ctx.drawImage(manualTopView(droneGroup, frame), 350, 106, 186, 149);
    page.caption(label('整機俯視圖', 'Aircraft top view'), 443, 265);
    page.section(label('機架與零件', 'Frame and components'), 293);
    page.rows([
        [label('機架', 'Frame'), label(frame.armText, translate(frame.armText)) + '   /   ' + label('對角', 'Wheelbase') + ' ' + frame.wheelbaseMm + ' mm'],
        [label('螺旋槳 × 4', 'Propellers × 4'), diameter + '" × ' + config.propPitch + '"  /  ' + config.bladeCount + label(' 葉', ' blades')],
        [label('槳尖間距', 'Tip clearance'), signedGap(frame.clearanceMm) + ' mm  ·  ' + (frame.clearanceMm <= 0 ? label('干涉或接觸', 'Overlap or contact') : label('有間距', 'Clear'))],
        [label('馬達 × 4', 'Motors × 4'), (motor?.name || label('自訂馬達', 'Custom motor')) + '  /  ' + config.customKV + ' KV'],
        [label('單顆電流上限', 'Motor current limit'), config.motorAmps + ' A'],
        [label('電調額定電流', 'ESC rating'), config.escAmps + ' A'],
        [label('飛控電壓上限', 'FC limit'), config.fcMaxS + 'S'],
        [label('電池', 'Battery'), config.batS + 'S  /  ' + config.batCapacity + ' mAh  /  ' + config.batC + 'C'],
        [label('單芯內阻', 'Cell resistance'), config.batRi + ' mΩ'],
        [label('全機重量', 'Total weight'), totalWeight(config) + ' g' + (guardSpec(config) ? label('（含防撞框 ', ' (guards ') + guardSpec(config).weight + label(' g）', ' g)') : '')],
        [label('推力效率', 'Thrust efficiency'), config.motorEff + ' g/W']
    ], 308);
    page.section(label('組裝前核對', 'Before assembly'), 660);
    page.text(label('核對馬達孔距、螺絲長度、槳軸和電池接頭，確認零件符合實際機架。', 'Check motor mounts, screw length, prop shafts and battery connectors against the actual frame.'), 38, 687);
    page.text(label('斷電後確認槳葉方向與間距。接線及馬達測試前先拆下螺旋槳。', 'Check prop direction and clearance with power off. Remove propellers before wiring or testing motors.'), 38, 709);
    page.text(label('圖示依目前的配置繪製，實際零件與安裝方式請參考原廠文件。', 'The pictures show the current build. Follow the installation instructions of each manufacturer.'), 38, 752, 10);
    const results = manualPage(2, label('性能估算與檢查', 'Performance and checks'), model);
    const { load, sagPct, twRatio, totThr, actualV, rpm } = performance;
    const value = (number, unit) => load.inRange ? number.toFixed(2) + ' ' + unit : '—';
    results.section(label('工況估算', 'Estimated operating point') + '   /   ' + config.loadPercent + '%', 128);
    results.rows([
        [label('全機電流', 'Total current'), load.current.toFixed(1) + ' A'],
        [label('工況電壓', 'Load voltage'), value(actualV, 'V')],
        [label('電壓壓降', 'Voltage sag'), sagPct.toFixed(1) + '%'],
        [label('總推力', 'Total thrust'), value(totThr / 1000, 'kg')],
        [label('推重比', 'Thrust / weight'), value(twRatio, ':1')],
        [label('理論空載轉速', 'No-load speed'), Math.round(rpm) + ' RPM'],
        [label('續航 · 巡航 / 一般 / 激烈', 'Cruise / normal / hard'), [flight.cruise, flight.normal, flight.hard].map(item => label(flightMinutes(item), translate(flightMinutes(item)))).join('   /   ')]
    ], 143);
    results.section(label('配置檢查', 'Build checks'), 381);
    checks.forEach(({ t, v, lv, m }, i) => {
        const y = 407 + i * 35;
        const state = { danger: label('未通過', 'Fail'), warn: label('提醒', 'Warn'), ok: label('通過', 'Pass') }[lv];
        results.text(state, 38, y, 10, { danger: '#af243a', warn: '#865000', ok: '#167153' }[lv], 750, 48);
        results.text(label(t, translate(t)), 94, y, 11, '#201d30', 700, 235);
        results.text(label(v, translate(v)), 349, y, 11, '#201d30', 700, 208);
        results.text(label(m, translate(m)), 94, y + 15, 9.5, '#57536b', 500, 463);
    });
    results.text(label('槳尖間距依機架尺寸計算。機身干涉僅檢查已載入模型的可辨識零件外框。', 'Tip clearance uses frame dimensions. Body checks cover identified bounds on the loaded model only.'), 38, 731, 10);
    results.text(label('續航假設保留 20% 電量。推力依馬達轉速、槳和輸入效率推算，實際結果受零件與飛行條件影響。', 'Flight time assumes a 20% reserve. Thrust uses motor speed, propeller and the entered efficiency. Actual results vary.'), 38, 751, 10);
    results.text(label('此文件為配置估算，未經實體試裝或試飛驗證。', 'Estimates only. Physical fit and flight performance have not been verified.'), 38, 771, 10);
    return [page.canvas, results.canvas];
}

function manualImage(canvas) {
    const jpeg = canvas.toDataURL('image/jpeg', 0.96);
    if (!jpeg.startsWith('data:image/jpeg;base64,')) throw new Error('JPEG encoding unavailable');
    return Uint8Array.from(atob(jpeg.split(',')[1]), char => char.charCodeAt(0));
}

function downloadManual() {
    const status = $('libraryStatus');
    const button = $('downloadManual');
    const link = $('manualLink');
    if (link.hasAttribute('href')) URL.revokeObjectURL(link.href);
    link.removeAttribute('href');
    link.hidden = true;
    button.disabled = true;
    status.textContent = '正在製作說明書…';
    try {
        const config = currentValidConfig();
        if (!config) { status.textContent = '請先修正標示欄位。'; return; }
        updateSimulation();
        if (!droneGroup || rotorMounts.length !== 4 || propGroups.length !== 4) {
            status.textContent = '請等機體模型載入完成後再下載。';
            return;
        }
        const images = buildManualPages(config, manualChecks, document.documentElement.lang === 'en').map(manualImage);
        link.href = URL.createObjectURL(manualPDF(images));
        link.download = 'RotorConfig-' + config.selectedPreset + '.pdf';
        link.hidden = false;
        status.textContent = '已準備下載說明書。';
        link.click();
    } catch (error) {
        console.error(error);
        status.textContent = '無法建立說明書。';
    } finally {
        button.disabled = false;
    }
}
