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
    text('ROTORCONFIG', 38, 31, 13, '#d2ff38', 900);
    text(title, 38, 71, 24, '#fff', 800, 350);
    text(model, 392, 69, 13, '#fff', 700, 165);
    block(38, 793, 519, 1, '#d7d2e2');
    text('RotorConfig   /   ' + new Date().toISOString().slice(0, 10), 38, 813, 10, muted);
    text('0' + number + '  /  02', 506, 813, 10, muted);
    return { ctx, text, block, section, rows, canvas };
}

// Orthographic projection of the assembled meshes in aircraft coordinates.
// A depth buffer keeps the topmost part visible without changing the live camera.
function manualTopView(aircraft, frame) {
    const canvas = document.createElement('canvas');
    const width = canvas.width = 860;
    const height = canvas.height = 690;
    const ctx = canvas.getContext('2d');
    const pixels = ctx.createImageData(width, height);
    const depth = new Float32Array(width * height).fill(-Infinity);
    const span = Math.max(...frame.corners.flat().map(Math.abs)) + Math.max(frame.propRadius, (guardSpec(getConfig())?.outer ?? 0) / 25.4);
    const scale = height * 0.46 / span;
    const centerX = width / 2, centerY = height / 2;
    aircraft.updateWorldMatrix(true, true);
    const inverse = aircraft.matrixWorld.clone().invert();
    const point = new THREE.Vector3(), normal = new THREE.Vector3();
    const stationary = new Map(propGroups.map(prop => [
        prop, new THREE.Matrix4().makeRotationY(-prop.rotation.y)
    ]));
    const light = new THREE.Vector3(-0.5, 1, 0.3).normalize();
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
            vertices.push({ x: centerX + point.x * scale, y: centerY - point.z * scale, z: point.y,
                rgb: [shade(color.r), shade(color.g), shade(color.b)] });
        }
        const index = geometry.index?.array;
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
    });
    ctx.putImageData(pixels, 0, 0);
    const color = frame.clearanceMm <= 0 ? '#bc2144' : '#6743b8';
    ctx.strokeStyle = color;
    ctx.lineWidth = 2;
    ctx.setLineDash([7, 6]);
    for (const [x, z] of frame.corners) {
        ctx.beginPath();
        ctx.arc(centerX + x * scale, centerY - z * scale, frame.propRadius * scale, 0, Math.PI * 2);
        ctx.stroke();
    }
    ctx.setLineDash([]);
    const [[ax, az], [bx, bz]] = frame.gap;
    ctx.beginPath();
    ctx.moveTo(centerX + ax * scale, centerY - az * scale);
    ctx.lineTo(centerX + bx * scale, centerY - bz * scale);
    ctx.lineWidth = 5;
    ctx.stroke();
    ctx.font = 'bold 32px Arial, sans-serif';
    ctx.textAlign = 'center';
    const x = centerX + (ax + bx) * scale / 2;
    const y = centerY - (az + bz) * scale / 2;
    const gap = signedGap(frame.clearanceMm) + ' mm';
    ctx.lineWidth = 9;
    ctx.strokeStyle = '#fff';
    ctx.strokeText(gap, x, y - 14);
    ctx.fillStyle = color;
    ctx.fillText(gap, x, y - 14);
    return canvas;
}

function buildManualPages(config, checks, photo, englishMode) {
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
    if (photo) {
        page.block(38, 115, 222, 128, '#39334c');
        page.ctx.drawImage(photo, 38, 115, 222, 128);
        page.text(label('機型特寫', 'Preset detail'), 38, 258, 10);
    } else {
        page.block(38, 115, 222, 128, '#39334c');
        page.text(model, 54, 161, 18, '#fff', 800, 190);
        page.text(config.batS + 'S  /  ' + config.customKV + ' KV', 54, 192, 13, '#d2ff38');
        page.text(diameter + '"  /  ' + config.bladeCount + label(' 葉', ' blades'), 54, 216, 12, '#fff');
    }
    const plan = manualTopView(droneGroup, frame);
    page.ctx.drawImage(plan, 320, 105, 186, 149);
    page.text(label('整機俯視圖', 'Aircraft top view'), 367, 262, 10);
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
    page.text(label('圖示依預設機型製作，實際零件與安裝方式請參考原廠文件。', 'The detail image shows the preset. Follow the component manufacturers’ installation instructions.'), 38, 752, 10);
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
    results.text(label('續航假設保留 20% 電量。推力依輸入效率換算，實際結果受零件與飛行條件影響。', 'Flight time assumes a 20% reserve. Thrust uses the entered efficiency. Actual results vary.'), 38, 751, 10);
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
        const photo = document.querySelector('[data-preset-card="' + config.selectedPreset + '"] img');
        const pages = image => buildManualPages(config, manualChecks, image, document.documentElement.lang === 'en');
        let images;
        try {
            images = pages(photo?.naturalWidth ? photo : null).map(manualImage);
        } catch (error) {
            // A local file:// thumbnail can prevent canvas export in some browsers.
            if (error.name !== 'SecurityError') throw error;
            images = pages(null).map(manualImage);
        }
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
