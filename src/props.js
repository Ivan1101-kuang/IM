// ===== REAL PROPELLERS =====
// One propeller per aircraft. Hub sizes and pitch are from retailers' listings (read 2026-12-26).
// Each blade row is [distance from the axis, leading edge, trailing edge], all as shares of the
// propeller radius, measured from top-view product photos and averaged over the blades.
// Thickness and airfoil are not published, so those are estimates.
const RDQ = 'https://www.racedayquads.com/products/';
const PROP_MODELS = {
    freestyle5: { name: 'HQProp 5x4.3x3 V1S', pitch: 4.3, blades: 3, hub: [13.3, 7], url: RDQ + 'hq-v1s-5x4-3x3-5-prop-choose-your-color',
        rows: [[.15, .093, .093], [.2, .106, .106], [.25, .118, .119], [.3, .121, .121], [.4, .122, .121], [.5, .118, .116], [.6, .108, .114],
            [.65, .102, .113], [.7, .091, .113], [.75, .078, .113], [.8, .066, .113], [.85, .049, .113], [.9, .03, .114], [.95, .006, .113], [.98, -.018, .109], [1, -.05, .098]] },
    race5: { name: 'Gemfan Hurricane 51466 V2', pitch: 3.6, blades: 3, hub: [13.2, 6.8], url: RDQ + 'gemfan-hurricane-mck-51466-3-v2-tri-blade-5-1-prop-4-pack-choose-color',
        rows: [[.15, .085, .083], [.2, .087, .097], [.25, .09, .11], [.3, .095, .118], [.35, .1, .121], [.4, .105, .118], [.45, .106, .113], [.5, .104, .104],
            [.6, .099, .09], [.7, .088, .078], [.8, .069, .07], [.85, .058, .068], [.9, .042, .067], [.95, .026, .067], [.98, .006, .064], [1, -.025, .055]] },
    longrange7: { name: 'HQProp 7x4.5x2', pitch: 4.5, blades: 2, hub: [13.6, 7.3], url: RDQ + 'hq-prop-7x4-5x2-durable-bi-blade-7-prop-4-pack-grey-1',
        rows: [[.12, .072, .07], [.15, .079, .073], [.2, .089, .084], [.25, .102, .097], [.3, .109, .109], [.35, .116, .116], [.4, .115, .117], [.5, .114, .114],
            [.6, .1, .108], [.7, .084, .1], [.8, .068, .092], [.85, .057, .088], [.9, .048, .083], [.94, .04, .077], [.97, .027, .069], [1, -.02, .052]] },
    tiny35: { name: 'HQProp T3.5x2.5x3', pitch: 2.5, blades: 3, hub: [10, 4.7], url: RDQ + 'hq-prop-t3-5x2-5x3-tri-blade-3-5-prop-4-pack-1-5mm-shaft-orange',
        rows: [[.15, .096, .09], [.2, .1, .098], [.25, .106, .107], [.3, .112, .113], [.35, .115, .116], [.4, .115, .115], [.5, .109, .109], [.6, .099, .099],
            [.7, .087, .092], [.8, .072, .086], [.85, .062, .085], [.9, .054, .084], [.94, .043, .084], [.97, .03, .082], [1, -.008, .074]] }
};

// Finishes to choose from. `stock` keeps the aircraft's own colour. Clearness is a percentage.
const PROP_COLORS = {
    stock: { label: '預設' },
    black: { label: '黑色', color: '#2a2d31' },
    white: { label: '白色', color: '#f1f3f5' },
    red: { label: '紅色', color: '#d8323a' },
    orange: { label: '橘色', color: '#f0762b' },
    yellow: { label: '黃色', color: '#f2c52e' },
    green: { label: '綠色', color: '#35b56a' },
    blue: { label: '藍色', color: '#2f7de0' },
    purple: { label: '紫色', color: '#8a55d6' },
    pink: { label: '粉色', color: '#ec5fa4' }
};
const PROP_CLEAR = { stock: 45, max: 80, step: 5 };

// Cross-section from leading (+0.5) to trailing (-0.5) edge, with its height as a share of the thickness.
const BLADE_SECTION = [[.5, .12], [.47, .5], [.36, .86], [.18, 1], [-.04, .93], [-.26, .66], [-.44, .27], [-.5, .1], [-.44, 0], [-.2, .06], [.1, .07], [.36, 0], [.47, .02]];

// The one-piece guard frame, with its origin at the middle of the aircraft on top of the arms.
// `shift` is how far the motors have moved out since it was drawn: the hoops move with them, and
// only the joints between the hoops stretch.
function createGuardGeometry(frame, spec, motor, shift) {
    const bytes = text => Uint8Array.from(atob(text), letter => letter.charCodeAt(0)).buffer;
    const packed = new Int16Array(bytes(frame.positions)), positions = new Float32Array(packed.length);
    const moved = (value, axis) => {
        const inside = motor[axis] - spec.outer;
        return value + shift[axis] * Math.max(-1, Math.min(1, value / inside));
    };
    for (let i = 0; i < packed.length; i += 3) {
        positions[i] = moved(packed[i] / 100, 0) / 25.4;
        positions[i + 1] = packed[i + 1] / 2540;
        positions[i + 2] = moved(packed[i + 2] / 100, 1) / 25.4;
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geometry.setAttribute('normal', new THREE.BufferAttribute(new Int8Array(bytes(frame.normals)), 3, true));
    geometry.setIndex(new THREE.BufferAttribute(new Uint16Array(bytes(frame.indices)), 1));
    return geometry;
}

// Lengths are in scene inches, y up. `fit` says how far the blades may reach down over the bell and
// `hub` is the hub's [radius, bottom, top]. Vertex alpha makes thin plastic lighter than thick.
function createRealBlade(model, radius, pitch, direction, hub, fit, clear = PROP_CLEAR.stock) {
    const shape = new THREE.CubicInterpolant(model.rows.map(row => row[0]), model.rows.flatMap(row => row.slice(1)), 2);
    const first = model.rows[0][0], start = hub[0] * 0.94 / radius, stations = 44, around = BLADE_SECTION.length;
    const positions = [], colors = [], indices = [];
    for (let i = 0; i <= stations; i++) {
        const t = i / stations, f = 1 - (1 - start) * Math.pow(1 - t, 1.5), r = f * radius;
        const [lead, trail] = Array.from(shape.evaluate(THREE.MathUtils.clamp(f, first, 1)), v => v * radius);
        const thickness = radius * (0.038 - 0.026 * Math.pow(f, 0.7));
        const own = Math.tan(Math.min(0.58, Math.atan(pitch / (2 * Math.PI * r))));
        // Above the bell the blade is flattened and lifted just enough to clear it and stay within the hub.
        const beyond = THREE.MathUtils.smoothstep(r, fit.radius * 1.02, fit.radius * 2.2);
        const flat = Math.min(own, Math.max(0, fit.drop + hub[2] - thickness) / (lead + trail));
        const slope = THREE.MathUtils.lerp(flat, own, beyond);
        const lift = Math.max(0, trail * flat - fit.drop) * (1 - beyond);
        for (const [along, up] of BLADE_SECTION) {
            // Offsets follow the arc, so the root wraps the hub and the tip keeps the true radius.
            const offset = (lead - trail) / 2 + along * (lead + trail), turn = -direction * offset / r;
            positions.push(r * Math.cos(turn), offset * slope + up * thickness + lift, r * Math.sin(turn));
            colors.push(1, 1, 1, clear ? THREE.MathUtils.clamp(1 - clear / 100 + 0.2 * up + 0.5 * Math.pow(1 - f, 2), 0, 0.96) : 1);
        }
    }
    const face = (a, b, c) => direction > 0 ? indices.push(a, c, b) : indices.push(a, b, c);
    for (let i = 0; i < stations; i++) {
        for (let j = 0; j < around; j++) {
            const a = i * around + j, b = i * around + (j + 1) % around;
            face(a, b, a + around);
            face(b, b + around, a + around);
        }
    }
    for (let j = 1; j < around - 1; j++) {
        face(stations * around, stations * around + j, stations * around + j + 1);
        face(0, j + 1, j);
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 4));
    geometry.setIndex(indices);
    geometry.computeVertexNormals();
    return geometry;
}
