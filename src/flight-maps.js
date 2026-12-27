// ===== TEST FLIGHT: FIELDS AND RULES =====
// Metres. A heading of 0 is +z and 90 degrees is +x. Everything with a side here is solid.

const FlightMaps = (() => {
    const RAD = Math.PI / 180;
    const ringsOf = (list, radius, tube) => list.map(([x, y, z, heading]) => ({ x, y, z, heading: heading * RAD, radius, tube }));
    // x and z are the middle, y is the underside and height the top.
    const box = (x, z, w, d, y, height, look = 0) => ({ x, z, w, d, y, height, look });
    const block = (x, z, w, d, height) => ({ x, z, w, d, height });
    const pillar = (x, z, radius, height) => ({ x, z, radius, height });

    // The first field: ring course and free flight.
    const openGates = ringsOf([[0, 2.2, -10, 0], [5, 2.8, 8, 30], [18, 4, 21, 65], [35, 3.4, 22, 115], [43, 4.6, 6, 175], [36, 2.6, -11, 230],
        [18, 3.4, -17, 290], [2, 6, -4, 310], [-14, 4, 9, 300], [-31, 2.8, 12, 245], [-37, 4.4, -7, 170], [-22, 2.6, -24, 105]], 1.7, 0.13);
    const open = { name: 'open', wind: 1, field: 80, start: { x: 0, y: 1.6, z: -22, heading: 0 }, gates: openGates, laps: 1,
        posts: openGates.map(({ x, y, z, radius, tube }) => pillar(x, z, 0.07, y - radius - tube)),
        pillars: [[27, 7], [-20, -6], [54, 20], [-50, 14], [2, 26], [8, -34], [-34, 32]].map(([x, z]) => pillar(x, z, 1.1, 7)),
        blocks: [[30, -32, 6, 2.6], [-14, 26, 6, 2.6], [24, 38, 2.6, 6], [-52, -18, 2.6, 6], [56, -8, 2.6, 6]].map(([x, z, w, d]) => block(x, z, w, d, 2.6)), boxes: [] };

    // A wall with one hole in it. "side" walls run along z and are flown through along x.
    function holed(x, z, side, width, height, half, low, high, look, thick = 0.7) {
        const wing = width / 2 - half, far = half + wing / 2;
        const part = (off, length, from, to) => side ? box(x, z + off, thick, length, from, to, look) : box(x + off, z, length, thick, from, to, look);
        const parts = [part(-far, wing, 0, height), part(far, wing, 0, height)];
        if (low > 0) parts.push(part(0, half * 2, 0, low));
        if (high < height) parts.push(part(0, half * 2, high, height));
        return { parts, gap: { x, z, heading: side ? Math.PI / 2 : 0, half, low, high } };
    }

    // Poles to circle and holes to fly through.
    const walls = [holed(0, -3, false, 9, 3.2, 1.25, 0, 3.2, 1), holed(-22, 8, true, 8, 5, 1.35, 1.4, 3.7, 2),
        holed(22, 8, true, 8, 3.4, 2, 0, 2, 3), holed(0, 31, false, 9, 6, 1.35, 2.8, 5.2, 4)];
    const tricks = { name: 'tricks', wind: 0.5, field: 46, start: { x: 0, y: 1.6, z: -16, heading: 0 }, gates: [], laps: 0, posts: [],
        poles: [[-10, 4], [10, 4], [0, 15], [-14, 22], [14, 22]].map(([x, z]) => pillar(x, z, 0.35, 8)),
        pillars: [pillar(-28, -14, 1.1, 5), pillar(28, -14, 1.1, 5)], blocks: [], boxes: walls.flatMap(wall => wall.parts), gaps: walls.map(wall => wall.gap) };
    tricks.pillars.push(...tricks.poles);

    // The long way out: four pads, with towers and houses beside and across the way.
    const pads = [{ x: 18, z: 200, far: 200 }, { x: -24, z: 400, far: 400 }, { x: 28, z: 600, far: 600 }, { x: -10, z: 800, far: 800 }];
    const far = { name: 'far', wind: 1.3, bounds: { x: [-75, 75], z: [-45, 860] }, cruise: 32, start: { x: 0, y: 1.6, z: 0, heading: 0 }, gates: [], laps: 0, posts: [],
        pads, padRadius: 2.6, charge: 0.35, pillars: [], blocks: [], boxes: [] };
    for (let i = 0; i < 46; i++) {
        const x = (i * 47 % 121) - 60, z = 26 + i * 18, room = 9;
        if ([far.start, ...pads].some(pad => Math.hypot(pad.x - x, pad.z - z) < room)) continue;
        if (i % 3) far.pillars.push(pillar(x, z, 1.4 + i % 4 * 0.5, 7 + i * 5 % 18));
        else far.blocks.push(block(x, z, 6 + i % 5, 5 + i % 4, 3 + i % 5));
    }

    // Three rooms under one ceiling. No wind, and no GPS signal.
    const TOP = 3, shell = (x, z, w, d, from = 0, to = TOP) => box(x, z, w, d, from, to, 0);
    const indoorGates = ringsOf([[-3, 1.15, -4, 90], [0, 0.68, -4, 90], [3, 1.15, -4, 90], [6.4, 1.5, 0, 0], [3, 1.15, 4, 270], [0, 1.75, 4, 270], [-3, 1.15, 4, 270], [-6.2, 1.22, 0.2, 180]], 0.5, 0.04);
    const divider = x => [shell(x, -5.35, 0.2, 1.3), shell(x, 0, 0.2, 6.6), shell(x, 5.35, 0.2, 1.3), shell(x, -4, 0.2, 1.4, 2.2), shell(x, 4, 0.2, 1.4, 2.2)];
    const indoor = { name: 'indoor', wind: 0, ceiling: TOP, pace: 3.2, start: { x: -7.4, y: 1.1, z: -4, heading: 90 * RAD }, gates: indoorGates, laps: 2,
        posts: [{ ...pillar(6.4, 0, 0.03, 0.96) }, { ...pillar(0, 4, 0.03, 1.21) }], pillars: [], blocks: [],
        boxes: [shell(0, -6.1, 18.4, 0.2), shell(0, 6.1, 18.4, 0.2), shell(-9.1, 0, 0.2, 12), shell(9.1, 0, 0.2, 12), ...divider(-3), ...divider(3),
            // Table to fly under
            box(0, -4, 1.8, 2.4, 1.32, 1.4, 1), ...[[-0.8, -5.1], [0.8, -5.1], [-0.8, -2.9], [0.8, -2.9]].map(([x, z]) => box(x, z, 0.08, 0.08, 0, 1.32, 5)),
            // Cardboard boxes
            box(5.1, 0, 1.2, 1.1, 0, 2, 2), box(7.7, 0, 1.2, 1.1, 0, 1.3, 2), box(7.6, 0.1, 0.8, 0.8, 1.3, 1.9, 2), box(8.3, -5.3, 1.2, 1.2, 0, 1, 2), box(8.2, 5.3, 1, 1, 0, 0.8, 2),
            // Sofa
            box(0, 4, 2.2, 1, 0, 0.55, 3), box(0, 5.4, 2.2, 0.3, 0, 1, 3),
            // Bookcase with an opening
            box(-8.0, 0.2, 2, 0.4, 0, 2.3, 4), box(-4.7, 0.2, 1.4, 0.4, 0, 2.3, 4), box(-6.2, 0.2, 1.6, 0.4, 0, 0.45, 4), box(-6.2, 0.2, 1.6, 0.4, 2.05, 2.3, 4),
            box(-8.3, 5.2, 1.1, 1.1, 0, 0.7, 1)] };

    // A square floor to cover.
    const arena = { name: 'arena', wind: 0.4, bounds: { x: [-18, 18], z: [-18, 18] }, size: 36, start: { x: 0, y: 1.6, z: -15, heading: 0 }, gates: [], laps: 0, posts: [],
        pillars: [pillar(-8, 7, 1.1, 4), pillar(9, -6, 1.1, 4), pillar(8, 10, 0.8, 3)], blocks: [block(-9, -7, 4, 2.6, 1.5), block(1, 3, 2.6, 4, 1.5)], boxes: [] };

    // ----- Tricks -----
    // Counts turns from the turning of the aircraft itself, so it works in both control modes.
    const POINTS = { flip: 100, roll: 100, pole: 150, gap: 200 }, COMBO_TIME = 7, TURN = Math.PI * 2;
    function trickster(map) {
        const spin = { 0: 0, 2: 0 }, circles = map.poles.map(() => ({ angle: null, sum: 0 })), rested = map.gaps.map(() => 0);
        const card = { score: 0, combo: 0, best: 0, until: 0, last: null, count: 0 };
        const award = (kind, time) => {
            card.combo = time < card.until ? Math.min(5, card.combo + 1) : 1;
            const points = POINTS[kind] * card.combo / (kind === card.last ? 2 : 1);      // the same again is worth half
            Object.assign(card, { score: card.score + points, best: Math.max(card.best, card.combo), until: time + COMBO_TIME, last: kind, count: card.count + 1 });
            return { kind, points, combo: card.combo };
        };
        card.reset = () => { spin[0] = spin[2] = 0; card.combo = 0; card.until = 0; card.last = null; for (const circle of circles) circle.angle = null; };
        // "time" is the time in the game; "from" is the place before this step.
        card.update = (state, from, up, time, dt) => {
            const done = [], { p } = state;
            for (const axis of [0, 2]) {
                if (state.landed || Math.abs(state.rate[axis]) < 1.2 && up > 0.85) { spin[axis] = 0; continue; }
                spin[axis] += state.rate[axis] * dt;
                if (Math.abs(spin[axis]) > TURN * 0.93) { spin[axis] -= Math.sign(spin[axis]) * TURN; done.push(award(axis ? 'roll' : 'flip', time)); }
            }
            map.poles.forEach((pole, i) => {
                const dx = p[0] - pole.x, dz = p[2] - pole.z, circle = circles[i];
                if (Math.hypot(dx, dz) > 5 || p[1] > pole.height) { circle.angle = null; circle.sum = 0; return; }
                const angle = Math.atan2(dx, dz);
                if (circle.angle !== null) circle.sum += Math.atan2(Math.sin(angle - circle.angle), Math.cos(angle - circle.angle));
                circle.angle = angle;
                if (Math.abs(circle.sum) >= TURN) { circle.sum = 0; done.push(award('pole', time)); }
            });
            map.gaps.forEach((gap, i) => {
                if (time < rested[i] || !through(gap, from, p)) return;
                rested[i] = time + 2;
                done.push(award('gap', time));
            });
            return done;
        };
        return card;
    }

    // Either way through a hole counts.
    function through(gap, a, b) {
        const s = Math.sin(gap.heading), c = Math.cos(gap.heading);
        const before = (a[0] - gap.x) * s + (a[2] - gap.z) * c, after = (b[0] - gap.x) * s + (b[2] - gap.z) * c;
        if (before * after > 0 || before === after) return false;
        const t = before / (before - after), at = i => a[i] + (b[i] - a[i]) * t;
        return Math.abs((at(0) - gap.x) * c - (at(2) - gap.z) * s) < gap.half && at(1) > gap.low && at(1) < gap.high;
    }

    // ----- Paint -----
    const CELL = 0.5, REACH = 6;
    const sprayRadius = height => height > REACH || height < 0 ? 0 : 0.7 + Math.min(height, 3) * 0.35;
    function floorOf(map) {
        const n = map.size / CELL, half = map.size / 2, cells = new Uint8Array(n * n);
        const middle = i => (i + 0.5) * CELL - half;
        let free = 0, wet = 0;
        for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
            const x = middle(i), z = middle(j);
            const taken = map.pillars.some(t => Math.hypot(x - t.x, z - t.z) < t.radius) || map.blocks.some(t => Math.abs(x - t.x) < t.w / 2 && Math.abs(z - t.z) < t.d / 2);
            if (taken) cells[j * n + i] = 2; else free++;
        }
        return {
            spray([x, y, z]) {
                const radius = sprayRadius(y);
                if (!radius) return 0;
                const low = v => Math.max(0, Math.floor((v - radius + half) / CELL)), high = v => Math.min(n - 1, Math.floor((v + radius + half) / CELL));
                for (let j = low(z); j <= high(z); j++) for (let i = low(x); i <= high(x); i++) {
                    if (!cells[j * n + i] && Math.hypot(middle(i) - x, middle(j) - z) < radius) { cells[j * n + i] = 1; wet++; }
                }
                return radius;
            },
            get share() { return wet / free * 100; }
        };
    }

    return { open, tricks, far, indoor, arena, trickster, floorOf, through, sprayRadius };
})();
