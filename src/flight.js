// ===== TEST FLIGHT =====
// A game, not a simulator: thrust, sag, weight and endurance come from the page's own estimates,
// while drag, wind and handling are tuned to be flyable. SI units; +z is the nose, +y is up and,
// seen from behind, +x is the left side.

const FlightSim = (() => {
    const G = 9.81, STEP = 1 / 120, RAD = Math.PI / 180;
    const clamp = (v, low, high) => Math.min(high, Math.max(low, v));

    // Quaternions as [x, y, z, w]
    const multiply = (a, b) => [
        a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1],
        a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0],
        a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3],
        a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]];
    const about = (axis, angle) => { const q = [0, 0, 0, Math.cos(angle / 2)]; q[axis] = Math.sin(angle / 2); return q; };
    const upOf = ([x, y, z, w]) => [2 * (x * y - w * z), 1 - 2 * (x * x + z * z), 2 * (y * z + w * x)];
    const noseOf = ([x, y, z, w]) => [2 * (x * z + w * y), 2 * (y * z - w * x), 1 - 2 * (x * x + y * y)];
    const headingOf = q => { const [x, , z] = noseOf(q); return Math.atan2(x, z); };

    // What the build means in the air.
    function craftOf(config) {
        const load = readLoadInputs(config), size = Number(config.sizeType);
        const inches = Number(config.propDiameter === 'auto' ? size : config.propDiameter);
        const mass = totalWeight(config) / 1000, guarded = Boolean(guardSpec(config));
        const kit = kitOf(PRESETS[config.selectedPreset].model);
        const arm = kit.adjustable ? Number(config.armLength) : Math.hypot(kit.motorX, kit.motorZ);
        const full = estimateLoad({ ...load, ratio: 1 });
        const ratio = full.thrust * 4 / 1000 / mass;
        const topRpm = Number(config.batS) * 4.2 * Number(config.customKV);
        return { ...load, mass, guarded, ratio, gps: hasGps(config), cells: Number(config.batS),
            hover: estimateEndurance(config).hoverPower, peak: 4 * fullThrottle({ ...load, nominalVoltage: Number(config.batS) * 4.2 }).amps,
            pitchSpeed: topRpm / 60 * Number(config.propPitch) * 0.0254 * 0.75,   // blades unload near this airspeed
            drag: 0.014 * (size / 5) ** 2 * (guarded ? 1.7 : 1),
            radius: arm / 1000 + inches * 0.0127,
            // Strong, small aircraft answer the sticks sooner.
            lag: clamp(0.45 / ratio * Math.sqrt(size / 5), 0.04, 0.25),
            // In beginner mode a stronger aircraft may lean further and climb faster.
            lean: clamp(17 + ratio * 2.66, 20, 40) * RAD, climb: clamp(2 + ratio * 0.63, 2.5, 7),
            toughness: guarded ? 1.7 : 1 };
    }

    const { open } = FlightMaps, { gates: GATES, start: START, pillars: PILLARS, blocks: BLOCKS, posts: POSTS, field: FIELD } = open;

    const hoverThrottle = craft => 1 / craft.ratio;

    function spawn(craft, at = START, used = 0, map = open) {
        return { map, flip: null, p: [at.x, at.y, at.z], v: [0, 0, 0], q: about(1, at.heading), rate: [0, 0, 0], time: 0, used,
            throttle: hoverThrottle(craft), hold: { x: at.x, y: at.y, z: at.z }, home: { x: map.start.x, z: map.start.z }, wasFlown: false,
            landed: false, crashed: null, returning: false, voltage: craft.nominalVoltage, lowest: 1, current: 0, topSpeed: 0, bumps: 0 };
    }

    const charge = (state, craft) => Math.max(0, 1 - state.used / craft.batteryAh);
    const wind = time => [1.1 + 0.7 * Math.sin(time * 0.31), 0, 0.8 * Math.sin(time * 0.23 + 1)];

    // Lean needed for a horizontal acceleration, in the frame of the heading.
    function leanFor(ax, az, heading, limit) {
        const size = Math.hypot(ax, az), most = Math.tan(limit) * G, k = size > most ? most / size : 1;
        const s = Math.sin(heading), c = Math.cos(heading);
        const forward = (ax * s + az * c) * k, right = (-ax * c + az * s) * k;
        return [Math.atan(forward / G), Math.atan(right / G)];
    }

    // input: pitch, roll, yaw and lift from -1 to 1, forward, right, right and up being positive.
    // In manual mode lift is ignored and input.throttle from 0 to 1 is used.
    function step(state, input, craft, { manual = false, windy = true } = {}) {
        if (state.crashed) return state;
        const dt = STEP, { p, v, map } = state;
        state.time += dt;
        const left = charge(state, craft);
        const open = craft.cells * (3.45 + 0.7 * left);
        const full = estimateLoad({ nominalVoltage: open, resistance: craft.resistance, draw: craft.draw, lift: craft.lift, ratio: 1 });
        const up = upOf(state.q), air = windy ? wind(state.time).map(part => part * map.wind) : [0, 0, 0];
        const flow = v.map((speed, i) => speed - air[i]);
        const along = flow[0] * up[0] + flow[1] * up[1] + flow[2] * up[2];
        const most = full.thrust * 4 / 1000 * G * clamp(left / 0.05, 0, 1) * clamp(1.15 - Math.max(0, along) / craft.pitchSpeed, 0, 1);
        const weight = craft.mass * G, heading = headingOf(state.q);
        const idle = Math.abs(input.pitch) + Math.abs(input.roll) < 0.04;

        let want, thrust;
        if (state.returning && (!idle || Math.abs(input.lift) > 0.3)) state.returning = false;   // the pilot takes over
        if (manual && !state.returning) {
            const top = 9.5;
            want = [input.pitch * Math.abs(input.pitch) ** 0.4 * top, -input.yaw * 4.5, input.roll * Math.abs(input.roll) ** 0.4 * top];
            state.throttle = clamp(input.throttle, 0, 1);
            thrust = most * state.throttle;
        } else {
            const limit = craft.lean;
            let lean, lift = input.lift * (input.lift > 0 ? craft.climb : 3.2), turn = -input.yaw * 2.2;
            const hold = state.hold;
            if (state.returning) {
                const dx = state.home.x - p[0], dz = state.home.z - p[2], far = Math.hypot(dx, dz);
                const high = map.cruise ?? 9;
                const pace = Math.min(map.cruise ? 12 : 8, far * 0.7), climb = far > 3 && p[1] < high - (map.cruise ? 2 : 0);
                const vx = far && !climb ? dx / far * pace : 0, vz = far && !climb ? dz / far * pace : 0;
                lean = leanFor((vx - v[0]) * 1.4, (vz - v[2]) * 1.4, heading, limit);
                lift = climb ? 4 : far > 1.2 ? clamp((high - p[1]) * 1.2, -2, 4) : -Math.max(0.5, Math.min(map.cruise ? 5 : 2.5, p[1] * 0.6));
            } else if (map.pace) {
                // Indoors the stick sets a walking speed, and letting go brakes.
                const pace = map.pace * clamp(0.75 + craft.ratio * 0.05, 0.8, 1.2), s = Math.sin(heading), c = Math.cos(heading);
                lean = leanFor(((input.pitch * s - input.roll * c) * pace - v[0]) * 2.6, ((input.pitch * c + input.roll * s) * pace - v[2]) * 2.6, heading, limit * 0.75);
                lift *= 0.4;
            } else if (idle && craft.gps) {
                // Brake first, then hold the spot where it stopped.
                if (Math.hypot(v[0], v[2]) > 0.8) { hold.x = p[0] + v[0] * 0.3; hold.z = p[2] + v[2] * 0.3; }
                lean = leanFor((hold.x - p[0]) * 1.6 - v[0] * 2.4, (hold.z - p[2]) * 1.6 - v[2] * 2.4, heading, limit);
            } else {
                lean = [input.pitch * limit, input.roll * limit];
                hold.x = p[0]; hold.z = p[2];
            }
            const target = multiply(multiply(about(1, heading), about(0, lean[0])), about(2, lean[1]));
            const [x, y, z, w] = state.q, error = multiply([-x, -y, -z, w], target), sign = error[3] < 0 ? -1 : 1;
            want = [error[0], error[1], error[2]].map(part => clamp(2 * part * sign * Math.min(12, 0.55 / craft.lag), -7, 7));
            want[1] = turn;
            // The barometer keeps the height when the stick is centred.
            if (Math.abs(lift) > 0.05) hold.y = p[1] + v[1] * 0.15;
            const climbing = Math.abs(lift) > 0.05 ? lift : clamp((hold.y - p[1]) * 2.5, -2, 2);
            const accel = clamp((climbing - v[1]) * 5, -7, 18);
            thrust = state.landed && lift <= 0.05 ? 0 : clamp(craft.mass * (G + accel) / Math.max(0.5, up[1]), 0.03 * weight, most);
            thrust = Math.min(thrust, most);
            if (state.flip) thrust = flipping(state, craft, want, up, most, dt);
            state.throttle = most > 0 ? thrust / most : 0;
        }

        // Rotation
        const answer = 1 - Math.exp(-dt / craft.lag);
        for (let i = 0; i < 3; i++) state.rate[i] += (want[i] - state.rate[i]) * answer;
        if (state.landed) state.rate = [0, state.rate[1] * (thrust > weight ? 1 : 0), 0];
        const spin = Math.hypot(...state.rate) * dt;
        if (spin > 1e-9) {
            const s = Math.sin(spin / 2) / (spin / dt);
            const q = multiply(state.q, [state.rate[0] * s, state.rate[1] * s, state.rate[2] * s, Math.cos(spin / 2)]);
            const size = Math.hypot(...q);
            state.q = q.map(part => part / size);
        }

        // Movement
        const speed = Math.hypot(...flow), brake = (0.25 * Math.sqrt(craft.mass) * (craft.guarded ? 1.25 : 1) + 0.6125 * craft.drag * speed);
        const now = upOf(state.q);
        for (let i = 0; i < 3; i++) v[i] += (now[i] * thrust - (state.landed ? 0 : flow[i] * brake)) / craft.mass * dt;
        v[1] -= G * dt;
        if (map.field) {
            const edge = Math.hypot(p[0], p[2]);
            if (edge > map.field) for (const i of [0, 2]) v[i] -= p[i] / edge * (edge - map.field) * 6 * dt + v[i] * 1.5 * dt;
        } else if (map.bounds) for (const [i, [low, high]] of [[0, map.bounds.x], [2, map.bounds.z]]) {
            const over = p[i] - clamp(p[i], low, high);
            if (over) v[i] -= (over * 6 + v[i] * 1.5) * dt;
        }
        if (p[1] > 45) v[1] -= (p[1] - 45) * 3 * dt;
        const from = p[1];
        for (let i = 0; i < 3; i++) p[i] += v[i] * dt;

        // Battery: power grows with thrust to the 1.5, as in the endurance estimate.
        const power = Math.min(craft.hover * (thrust / weight) ** 1.5, craft.peak * full.voltage) + FLIGHT.electronics;
        state.current = Math.min(power / Math.max(open - craft.resistance * power / open, 1), craft.peak * 1.02);
        state.voltage = open - craft.resistance * state.current;
        state.lowest = Math.min(state.lowest, state.voltage / open);
        state.used += state.current * dt / 3600;
        state.topSpeed = Math.max(state.topSpeed, Math.hypot(...v));

        touchGround(state, craft, now, from);
        hitThings(state, craft);
        if (state.returning && state.landed) state.returning = false;
        return state;
    }

    // Beginner mode flips on request: a short jump, then one full turn. axis 0 is forward or back, 2 is sideways.
    function flip(state, axis, sign) {
        if (state.flip || state.crashed || state.returning) return false;
        state.flip = { axis, sign, time: 0, turned: 0 };
        return true;
    }
    function flipping(state, craft, want, up, most, dt) {
        const turn = state.flip, weight = craft.mass * G;
        turn.time += dt;
        if (turn.time < 0.24) return Math.min(most, weight * 2.4);
        turn.turned += Math.max(0, state.rate[turn.axis] * turn.sign) * dt;
        const over = turn.turned + Math.abs(state.rate[turn.axis]) * craft.lag >= Math.PI * 2;
        if (over || turn.time > 3) { state.flip = null; state.hold = { x: state.p[0], y: state.p[1], z: state.p[2] }; }
        want[0] = want[1] = want[2] = 0;
        if (!over) want[turn.axis] = turn.sign * 10;
        return Math.min(most, weight * (up[1] > 0.5 ? 0.9 : 0.05));
    }

    // Height of whatever is under the middle of the aircraft: the ground, or the top of a pillar or block it is above.
    function surfaceUnder([x, , z], height, map = open) {
        const under = [...map.pillars.filter(pillar => Math.hypot(x - pillar.x, z - pillar.z) <= pillar.radius),
            ...[...map.blocks, ...map.boxes].filter(block => Math.abs(x - block.x) <= block.w / 2 && Math.abs(z - block.z) <= block.d / 2)];
        return Math.max(0, ...under.map(thing => thing.height).filter(top => height >= top));
    }

    // "from" is the height before this step, so that a fast fall cannot pass through a top.
    function touchGround(state, craft, up, from) {
        const { p, v } = state, floor = surfaceUnder(p, Math.max(from, p[1]), state.map) + 0.05;
        if (p[1] > floor) { if (p[1] > floor + 0.02) state.landed = false; return; }
        const drop = -v[1];
        p[1] = floor;
        if (drop > 4 * craft.toughness || up[1] < 0.5) { state.crashed = 'ground'; return; }
        v[1] = drop > 1.5 ? drop * 0.25 : 0;
        v[0] *= 0.94; v[2] *= 0.94;
        if (drop < 0.8 && up[1] > 0.9) {
            state.landed = true;
            state.q = about(1, headingOf(state.q));
            state.hold = { x: p[0], y: floor, z: p[2] };
        }
    }

    // Push out along the normal; a hard enough knock ends the flight.
    function bump(state, craft, normal, depth, what) {
        const { p, v } = state, into = -(v[0] * normal[0] + v[1] * normal[1] + v[2] * normal[2]);
        for (let i = 0; i < 3; i++) p[i] += normal[i] * depth;
        if (into <= 0) return;
        if (into > 5.5 * craft.toughness) { state.crashed = what; return; }
        if (into > 0.5) state.bumps++;
        for (let i = 0; i < 3; i++) v[i] += normal[i] * into * 1.4;
        state.hold = { x: p[0], y: p[1], z: p[2] };
    }

    function hitThings(state, craft) {
        if (state.crashed) return;
        const reach = craft.radius * 0.75, [x, y, z] = state.p, { map } = state;
        for (const gate of map.gates) {
            const dx = x - gate.x, dy = y - gate.y, dz = z - gate.z;
            if (dx * dx + dy * dy + dz * dz > 9) continue;
            const s = Math.sin(gate.heading), c = Math.cos(gate.heading);
            const through = dx * s + dz * c, side = dx * c - dz * s, out = Math.hypot(side, dy) || 1e-6;
            const off = out - gate.radius - gate.tube, distance = Math.hypot(off, through) || 1e-6;
            const depth = gate.tube + reach - distance;
            if (depth > 0) bump(state, craft, [(side / out * off * c + through * s) / distance, dy / out * off / distance,
                (-side / out * off * s + through * c) / distance], depth, 'gate');
        }
        for (const pillar of [...map.pillars, ...map.posts]) {
            const dx = state.p[0] - pillar.x, dz = state.p[2] - pillar.z, far = Math.hypot(dx, dz) || 1e-6;
            if (state.p[1] < pillar.height && far < pillar.radius + reach) bump(state, craft, [dx / far, 0, dz / far], pillar.radius + reach - far, pillar.radius < 0.1 ? 'gate' : 'pillar');
        }
        for (const block of map.blocks) {
            const dx = state.p[0] - block.x, dz = state.p[2] - block.z;
            const gaps = [block.w / 2 + reach - Math.abs(dx), block.d / 2 + reach - Math.abs(dz)];
            if (state.p[1] >= block.height || Math.min(...gaps) <= 0) continue;
            if (gaps[0] < gaps[1]) bump(state, craft, [Math.sign(dx) || 1, 0, 0], gaps[0], 'block');
            else bump(state, craft, [0, 0, Math.sign(dz) || 1], gaps[1], 'block');
        }
        // Walls and furniture can also be met from below. The aircraft is wide and flat.
        const thin = 0.045;
        for (const box of map.boxes) {
            const dx = state.p[0] - box.x, dz = state.p[2] - box.z;
            const gaps = [box.w / 2 + reach - Math.abs(dx), box.d / 2 + reach - Math.abs(dz), box.height + thin - state.p[1], state.p[1] - box.y + thin];
            const least = Math.min(...gaps);
            if (least <= 0) continue;
            const normal = [[Math.sign(dx) || 1, 0, 0], [0, 0, Math.sign(dz) || 1], [0, 1, 0], [0, -1, 0]][gaps.indexOf(least)];
            bump(state, craft, normal, least, 'block');
        }
        if (map.ceiling && state.p[1] > map.ceiling - thin) bump(state, craft, [0, -1, 0], state.p[1] - map.ceiling + thin, 'block');
    }

    // How much of the line from a to b is free of walls, from 0 to 1. Keeps the camera in the room.
    function clearance(map, a, b) {
        for (let i = 1; i <= 20; i++) {
            const [x, y, z] = a.map((v, k) => v + (b[k] - v) * i / 20), near = 0.07;
            if (map.ceiling && y > map.ceiling - near || map.boxes.some(box => Math.abs(x - box.x) < box.w / 2 + near && Math.abs(z - box.z) < box.d / 2 + near
                && y > box.y - near && y < box.height + near)) return (i - 1) / 20;
        }
        return 1;
    }

    // True when the straight line from a to b goes through the ring the right way.
    function passes(gate, a, b) {
        const s = Math.sin(gate.heading), c = Math.cos(gate.heading);
        const before = (a[0] - gate.x) * s + (a[2] - gate.z) * c, after = (b[0] - gate.x) * s + (b[2] - gate.z) * c;
        if (before >= 0 || after < 0) return false;
        const t = before / (before - after), at = i => a[i] + (b[i] - a[i]) * t;
        return Math.hypot(at(0) - gate.x, at(1) - gate.y, at(2) - gate.z) < gate.radius;
    }

    // Points about 1.5 m apart on a smooth curve into ring n, leaving and arriving along the headings.
    function route(n, map = open) {
        const { gates } = map, from = n ? gates[(n - 1) % gates.length] : map.start, to = gates[n % gates.length], pull = Math.hypot(to.x - from.x, to.y - from.y, to.z - from.z);
        const at = t => {
            const a = 2 * t ** 3 - 3 * t ** 2 + 1, b = t ** 3 - 2 * t ** 2 + t, c = 3 * t ** 2 - 2 * t ** 3, d = t ** 3 - t ** 2;
            return [a * from.x + c * to.x + (b * Math.sin(from.heading) + d * Math.sin(to.heading)) * pull,
                a * from.y + c * to.y, a * from.z + c * to.z + (b * Math.cos(from.heading) + d * Math.cos(to.heading)) * pull];
        };
        const fine = Array.from({ length: 201 }, (_, i) => at(i / 200)), points = [];
        let gone = 0, last = fine[0];
        for (const point of fine.slice(1)) {
            gone += Math.hypot(...point.map((v, i) => v - last[i]));
            if (gone >= (map.pace ? 0.6 : 1.5)) { points.push({ p: point, along: point.map((v, i) => v - last[i]) }); gone = 0; }
            last = point;
        }
        return points;
    }

    // One suggestion after a flight, from what happened to this build.
    // A battery held at 100% says nothing about its size.
    function advice({ crashes, state, craft, manual, config, noGps, endless }) {
        const left = endless ? NaN : charge(state, craft);
        if (craft.ratio < 4) return '推重比偏低，爬升和煞車會比較慢。試著減輕重量或換更有力的馬達。';
        if (state.lowest < 0.88) return `最重的時候電壓掉了 ${Math.round((1 - state.lowest) * 100)}%。換低內阻電池，全油門會更有力。`;
        if (left < 0.25) return '電池快用完了。試試容量大一點的電池，但重量也會增加。';
        if (crashes >= 2 && manual) return '手動模式比較難，可以先用新手模式熟悉路線。';
        if (crashes >= 2 && !craft.guarded && Object.hasOwn(GUARDS, config.selectedPreset)) return '撞了幾次，可以裝上防撞框再試，比較耐撞。';
        if (crashes >= 1 && !craft.gps && !noGps) return '裝上 GPS 後，放開搖桿就會停住，過彎比較好控制。';
        if (left > 0.75 && craft.batteryAh > 1 && craft.ratio < 5) return `電池還剩 ${Math.round(left * 100)}%。換小一點的電池會更輕、更靈活。`;
        return manual ? '飛得很穩。換一台機型比比看手感。' : '飛得很穩。試試手動模式，或換一台機型比較。';
    }

    return { STEP, GATES, START, PILLARS, BLOCKS, POSTS, FIELD, surfaceUnder, craftOf, spawn, step, flip, passes, route, clearance, charge, advice, headingOf, noseOf, upOf, hoverThrottle };
})();

const TestFlight = (() => {
    const TIMES_KEY = 'fpv_dron_flight', { STEP } = FlightSim;
    const NAMES = { freestyle4s: '5" Freestyle', race6s: '5" Race', cine7s: '7" Long Range', tiny35: '3.5" Tiny' };
    const ZERO = { pitch: 0, roll: 0, yaw: 0, lift: 0 };
    // low: less time is better. limit: seconds on the clock. noGps: the game does without position hold.
    const GAME = {
        race: { map: 'open', course: true, low: true, record: true },
        trick: { map: 'tricks', limit: 90, noGps: true, record: true },
        far: { map: 'far', record: true },
        indoor: { map: 'indoor', course: true, low: true, noGps: true, record: true },
        paint: { map: 'arena', limit: 60, record: true },
        free: { map: 'open' }
    };
    const GAMES = Object.keys(GAME), GAME_NAMES = { race: '穿圈計時賽', trick: '花式挑戰', far: '遠航送達', indoor: '室內穿梭', paint: '墨水塗地', free: '自由試飛' };
    const worlds = {};
    let rules = GAME.race, map = FlightMaps.open, tricks = null, floor = null, reached = 0, touches = 0, total = 0;
    let world = null, course = [], craft, state, config, game = 'race', manual = false, guide = true, times = {};
    let endless = false, helped = false;     // battery held at 100%: now, and at any time in this flight
    let phase = 'closed';        // closed, menu, countdown, flying, crashed, paused, done
    let resume = 'flying', request = 0, last = 0, behind = 0, clock = 0, wait = 0, nextGate = 0, crashes = 0, hudAt = 0, warned = false;
    let borrowed = null, firstPerson = false, viewHeading = 0, message = null;
    const keys = new Set(), sticks = { left: null, right: null }, smooth = { ...ZERO }, eye = {};

    const show = (id, on) => { $(id).hidden = !on; };
    const setText = (id, text) => { if ($(id).textContent !== text) $(id).textContent = text; };
    const seconds = ms => (ms / 1000).toFixed(2);
    const scoreText = value => game === 'trick' ? String(value) : game === 'paint' ? value.toFixed(1) + '%'
        : game === 'far' ? `${Math.floor(value)} m · ${Math.round(value % 1 * 100)}%` : seconds(value) + ' s';
    // Records of the first game keep their old names.
    const recordKey = (key = config.selectedPreset, gps = craft.gps, hand = manual) => `${game === 'race' ? '' : game + ':'}${key}/${gps ? 'gps' : 'none'}/${hand ? 'manual' : 'assist'}`;

    function loadChoices() {
        try {
            const saved = JSON.parse(localStorage.getItem(TIMES_KEY)) ?? {};
            for (const [key, value] of Object.entries(saved.times ?? {})) if (Number.isFinite(value) && value > 0) times[key] = value;
            game = GAMES.includes(saved.game) ? saved.game : 'race';
            manual = saved.manual === true;
            guide = saved.guide !== false;
            endless = saved.endless === true;
        } catch { /* Storage may be unavailable or damaged. */ }
    }
    function saveChoices() {
        try { localStorage.setItem(TIMES_KEY, JSON.stringify({ times, game, manual, guide, endless })); } catch { /* This visit only. */ }
    }

    // ----- Menu -----
    function problem() {
        const now = currentValidConfig();
        if (!now) return '請先修正配置裡的輸入錯誤。';
        if (!renderer || contextLost || !droneGroup || modelLoaded !== 'procedural' || modelLoadPending || !rotorMounts.length) return '3D 模型還沒準備好，請稍後再試。';
        const layout = currentLayout(now.sizeType);
        if (layout.clearanceMm <= 0) return '螺旋槳會互相打到，請先調整機臂或槳徑。';
        if (FlightSim.craftOf(now).ratio < 1.3) return '推力不足以起飛，請減輕重量或調整動力。';
        return '';
    }

    function open() {
        if (phase !== 'closed') return;
        if (CS.phase !== 'nominal') exitCrashSequence();
        loadChoices();
        $('flight').showModal();
        menu();
    }

    function menu() {
        giveBack();
        phase = 'menu';
        pausePage(true);
        config = currentValidConfig();
        const trouble = problem();
        if (config) craft = FlightSim.craftOf(config);
        $('flightTitle').textContent = '試飛';
        $('flightCraft').textContent = config ? `${totalWeight(config)} g，推重比 ${craft.ratio.toFixed(1)}` : '';
        $('craftName').textContent = NAMES[selectedPreset] ?? '';
        $('flightGps').checked = gps;
        $('flightGps').disabled = !config;
        $('game-' + game).checked = true;
        $('mode-' + (manual ? 'manual' : 'assist')).checked = true;
        $('flightModeInfo').textContent = manual ? '機身不會自動回平，高度要自己控制油門。GPS 不會幫忙停住。' : '會自動保持平穩和高度，適合第一次飛。';
        $('flightGuide').checked = guide;
        $('flightProblem').dataset.text = $('flightProblem').textContent = trouble;
        show('flightProblem', trouble);
        $('flightStart').disabled = Boolean(trouble);
        describeGame();
        for (const id of ['flightHud', 'flightPause', 'flightResult']) show(id, false);
        show('flightMenu', true); show('flightPanel', true);
        $('flight').dataset.state = 'menu';
        showCard(false);
        // Keep the pictures in view when the panel is taller than the screen.
        (trouble ? $('flightClose') : $('flightStart')).focus({ preventScroll: true });
        if (trouble) waitForModel();
    }

    // The page behind the menu is out of sight, so its own 3D view rests.
    function pausePage(rest) {
        flightRunning = rest;
        if (rest) clearInspection(); else onResize();
        updateRenderingState();
        if (rest && !turning) turning = requestAnimationFrame(turnCraft);
    }

    // The aircraft as it is set up now, turning in the menu. The page's renderer draws it in a corner
    // of its own hidden canvas and the picture is copied from there, so no second one is needed.
    let turning = 0, turned = 0.65, turnedAt = 0, table = null;
    function turnCraft(now) {
        turning = 0;
        if (phase !== 'menu') return;
        turning = requestAnimationFrame(turnCraft);
        const canvas = $('craftModel'), { clientWidth: w, clientHeight: h } = canvas, source = renderer?.domElement;
        const ready = config && source && !contextLost && droneGroup?.parent && !modelLoadPending && modelLoaded === 'procedural' && rotorMounts.length && w && h;
        canvas.classList.toggle('waiting', !ready);
        if (!ready) return;
        if (!reducedMotion.matches) turned += Math.min(0.05, Math.max(0, (now - turnedAt) / 1000)) * 0.6;
        turnedAt = now;

        if (!table) {
            table = { scene: new THREE.Scene(), camera: new THREE.PerspectiveCamera(26, 1, 0.1, 400) };
            const sun = new THREE.DirectionalLight(0xfff2e0, 1.5);
            sun.position.set(4, 9, 6);
            table.scene.add(new THREE.HemisphereLight(0xffffff, 0x6a6090, 1.1), sun);
        }
        const { scene: stage, camera: view } = table, group = droneGroup, home = group.parent;
        stage.environment = scene.environment;
        // Far enough for the whole aircraft, whichever way it points.
        const layout = currentLayout(config.sizeType), tilt = 0.42;
        const reach = Math.max(...layout.corners.map(([x, z]) => Math.hypot(x, z))) + Math.max(layout.propRadius, (guardSpec(config)?.outer ?? 0) / 25.4);
        const half = Math.max(reach * h / w, reach * Math.sin(tilt) + 2 * Math.cos(tilt)) * 1.04;
        const away = half / Math.tan(view.fov * Math.PI / 360), middle = 1.7;
        group.updateWorldMatrix(true, false);
        view.aspect = w / h;
        view.updateProjectionMatrix();
        view.up.set(0, 1, 0).transformDirection(group.matrixWorld);
        view.position.copy(group.localToWorld(new THREE.Vector3(Math.sin(turned) * Math.cos(tilt) * away, middle + Math.sin(tilt) * away, Math.cos(turned) * Math.cos(tilt) * away)));
        view.lookAt(group.localToWorld(new THREE.Vector3(0, middle, 0)));

        const sharp = Math.min(window.devicePixelRatio || 1, 2, source.width / w, source.height / h);
        const width = Math.floor(w * sharp), height = Math.floor(h * sharp), ratio = renderer.getPixelRatio();
        if (canvas.width !== width || canvas.height !== height) { canvas.width = width; canvas.height = height; }
        const kept = { view: renderer.getViewport(new THREE.Vector4()), cut: renderer.getScissor(new THREE.Vector4()), test: renderer.getScissorTest(),
            exposure: renderer.toneMappingExposure, clear: renderer.autoClear, overlay: rotorOverlay?.visible };
        if (rotorOverlay) rotorOverlay.visible = false;
        renderer.setViewport(0, 0, width / ratio, height / ratio);
        renderer.setScissor(0, 0, width / ratio, height / ratio);
        renderer.setScissorTest(true);
        renderer.toneMappingExposure = 1.15;
        renderer.autoClear = true;
        stage.add(group);
        renderer.render(stage, view);
        home.add(group);
        const g = canvas.getContext('2d');
        g.clearRect(0, 0, width, height);
        g.drawImage(source, 0, source.height - height, width, height, 0, 0, width, height);
        renderer.setViewport(kept.view);
        renderer.setScissor(kept.cut);
        renderer.setScissorTest(kept.test);
        renderer.toneMappingExposure = kept.exposure;
        renderer.autoClear = kept.clear;
        if (rotorOverlay) rotorOverlay.visible = kept.overlay;
        if (performanceReadings.modelStart !== null) noteModelFrame(performance.now(), renderer.info.memory);
    }

    // The page keeps the changes made to each aircraft, so switching here brings them back too.
    function stepCraft(step) {
        const keys = Object.keys(NAMES), top = $('flightPanel').scrollTop;
        selectAircraft(keys[(keys.indexOf(selectedPreset) + step + keys.length) % keys.length]);
        menu();
        if (modelLoadPending) show('flightProblem', false);      // only worth a message when it takes long
        $('flightPanel').scrollTop = top;
        $(step > 0 ? 'craftNext' : 'craftPrev').focus({ preventScroll: true });
    }

    // The aircraft may still be loading when the menu opens.
    function waitForModel() {
        setTimeout(() => {
            if (phase !== 'menu') return;
            const trouble = problem();
            if ($('flightProblem').dataset.text !== trouble || $('flightProblem').hidden !== !trouble) {
                $('flightProblem').dataset.text = $('flightProblem').textContent = trouble;
                show('flightProblem', trouble);
                $('flightStart').disabled = Boolean(trouble);
            }
            if (trouble) waitForModel();
        }, 400);
    }

    // The parts of the menu that depend on the chosen game.
    function describeGame() {
        rules = GAME[game];
        show('flightGuideRow', rules.course);
        $('flightGpsInfo').textContent = game === 'indoor' ? '室內收不到 GPS 訊號，裝了也不會定位。' : game === 'trick' ? '花式挑戰會關閉 GPS 定位，動作才不會被拉停。'
            : gps ? '放開搖桿會停在原地，可以自動返航。' : '放開搖桿仍會滑行，也會被風吹偏。';
        show('flightTimesBox', rules.record);
        if (rules.record) renderTimes();
    }

    function renderTimes() {
        const hand = manual, columns = rules.noGps ? [false] : [true, false];
        $('flightTimesNote').textContent = `${GAME_NAMES[game]}，${hand ? '手動模式' : '新手模式'}`;
        show('flightTimesGps', !rules.noGps);
        $('flightTimesPlain').textContent = rules.noGps ? '成績' : '沒有 GPS';
        $('flightTimesRows').replaceChildren(...Object.keys(NAMES).map(key => {
            const row = document.createElement('tr'), name = document.createElement('th');
            name.scope = 'row';
            name.textContent = NAMES[key];
            row.append(name, ...columns.map(gps => {
                const cell = document.createElement('td'), best = times[recordKey(key, gps, hand)];
                cell.textContent = best ? scoreText(best) : '—';
                return cell;
            }));
            return row;
        }));
    }

    // Bring the chosen picture to the middle of its row.
    let swiped = false, settling = 0;
    function showCard(smooth) {
        swiped = false;
        const card = $('game-' + game).parentElement, row = card.parentElement;
        row.scrollTo({ left: card.offsetLeft - row.offsetLeft - (row.clientWidth - card.offsetWidth) / 2,
            behavior: smooth && !matchMedia('(prefers-reduced-motion: reduce)').matches ? 'smooth' : 'auto' });
    }
    function chooseGame(name) { game = name; describeGame(); saveChoices(); showCard(true); }
    // Swiping to another picture chooses it, so the game in view is the one that starts.
    function bindCards() {
        const row = $('fieldCards');
        for (const type of ['touchstart', 'wheel']) row.addEventListener(type, () => { swiped = true; }, { passive: true });
        row.addEventListener('scroll', () => {
            clearTimeout(settling);
            if (swiped) settling = setTimeout(() => {
                if (!swiped || phase !== 'menu') return;
                const middle = row.getBoundingClientRect().left + row.clientWidth / 2;
                const away = name => { const box = $('game-' + name).parentElement.getBoundingClientRect(); return Math.abs(box.left + box.width / 2 - middle); };
                const name = GAMES.reduce((a, b) => away(b) < away(a) ? b : a);
                if (name === game) return;
                $('game-' + name).checked = true;
                game = name; describeGame(); saveChoices();
            }, 140);
        }, { passive: true });
        window.addEventListener('resize', () => { if (phase === 'menu') showCard(false); });

        // A mouse drags the pictures. Touch screens already scroll them.
        let drag = null, snapping = 0;
        row.addEventListener('dragstart', event => event.preventDefault());
        row.addEventListener('pointerdown', event => {
            if (event.pointerType === 'mouse' && event.button === 0) drag = { id: event.pointerId, x: event.clientX, left: row.scrollLeft, moved: false };
        });
        row.addEventListener('pointermove', event => {
            if (!drag || event.pointerId !== drag.id) return;
            const gone = event.clientX - drag.x;
            if (!drag.moved) {
                if (Math.abs(gone) < 6) return;
                drag.moved = true;
                swiped = false;
                clearTimeout(snapping);
                row.setPointerCapture(drag.id);      // also keeps the release from clicking a picture
                row.classList.add('dragging');
            }
            row.scrollLeft = drag.left - gone;
        });
        const drop = event => {
            if (!drag || event.pointerId !== drag.id) return;
            const { moved, x } = drag, gone = event.clientX - x, width = $('game-race').parentElement.offsetWidth;
            drag = null;
            if (!moved) return;
            // A short pull is enough for the next picture, a long one can pass several.
            const steps = event.type === 'pointercancel' || Math.abs(gone) < 40 ? 0 : Math.sign(-gone) * Math.max(1, Math.round(Math.abs(gone) / width));
            const name = GAMES[Math.max(0, Math.min(GAMES.length - 1, GAMES.indexOf(game) + steps))];
            $('game-' + name).checked = true;
            chooseGame(name);
            snapping = setTimeout(() => row.classList.remove('dragging'), 600);
        };
        row.addEventListener('pointerup', drop);
        row.addEventListener('pointercancel', drop);
    }
    function chooseGuide(on) { guide = on; saveChoices(); }
    function chooseMode(name) { manual = name === 'manual'; saveChoices(); menu(); $('mode-' + name).focus(); }
    function chooseGpsHere(on) { chooseGps(on); menu(); $('flightGps').focus(); }

    // ----- The page's renderer and aircraft are borrowed for the flight -----
    function borrow() {
        if (borrowed) return;
        borrowed = { position: droneGroup.position.clone(), rotation: droneGroup.rotation.clone(), group: droneGroup,
            ratio: renderer.getPixelRatio(), shadows: renderer.shadowMap.enabled, overlay: rotorOverlay?.visible, exposure: renderer.toneMappingExposure };
        flightRunning = true;
        updateRenderingState();
        clearInspection();
        controls.enabled = false;
        world = worlds[map.name] ??= buildWorld(map);
        world.scene.environment = scene.environment;
        const body = droneGroup;
        body.position.set(0, -0.045 / 0.0254, 0);
        body.rotation.set(0, 0, 0);
        if (rotorOverlay) rotorOverlay.visible = false;
        world.scale.add(body);
        renderer.setPixelRatio(Math.min(borrowed.ratio, 1.5));
        renderer.toneMappingExposure = 1.15;
        $('flightView').append(renderer.domElement);
        resize();
        window.addEventListener('resize', resize);
    }

    function giveBack() {
        cancelAnimationFrame(request);
        request = 0;
        releaseInputs();
        if (!borrowed) return;
        const { group, position, rotation, ratio, shadows, overlay, exposure } = borrowed;
        borrowed = null;
        window.removeEventListener('resize', resize);
        scene.add(group);
        group.position.copy(position);
        group.rotation.copy(rotation);
        if (rotorOverlay && overlay !== undefined) rotorOverlay.visible = overlay;
        renderer.setPixelRatio(ratio);
        renderer.shadowMap.enabled = shadows;
        renderer.toneMappingExposure = exposure;
        $('viewer').insertBefore(renderer.domElement, $('viewer').firstChild);
        controls.enabled = true;
        flightRunning = false;
        onResize();
        updateRenderingState();
    }

    function resize() {
        const { clientWidth: w, clientHeight: h } = $('flightView');
        if (!w || !h || !world) return;
        world.camera.aspect = w / h;
        // Narrow phone screens keep enough width to see the next ring.
        world.camera.fov = Math.min(88, Math.max(62, 2 * Math.atan(Math.tan(28 * Math.PI / 180) / (w / h)) * 180 / Math.PI));
        world.camera.updateProjectionMatrix();
        renderer.setSize(w, h);
    }

    // ----- World: plain shapes in the colours of the page -----
    function paint(width, height, draw) {
        const canvas = document.createElement('canvas');
        canvas.width = width; canvas.height = height;
        draw(canvas.getContext('2d'));
        const texture = new THREE.CanvasTexture(canvas);
        texture.encoding = THREE.sRGBEncoding;
        return texture;
    }

    // haze: the sky at the horizon as it ends up on screen, since fog is added after the colours are converted.
    const SKIES = {
        open: { stops: ['#2c2352', '#5a4391', '#8f74c2', '#a58bd0'], haze: '#bda6d5', near: 45, far: 190 },
        tricks: { stops: ['#4a2468', '#a8437a', '#f07f62', '#ffb98a'], haze: '#eaccad', near: 50, far: 200 },
        far: { stops: ['#2a4a9e', '#5088d8', '#8fc0ec', '#bfe0f2'], haze: '#d1dde2', near: 120, far: 640 },
        indoor: { stops: ['#e9e2f5', '#e9e2f5', '#e9e2f5', '#e9e2f5'], haze: '#e0dee3', near: 40, far: 90 },
        arena: { stops: ['#152a4a', '#1f5a78', '#3f9aa0', '#7cc9b8'], haze: '#a7d4ca', near: 40, far: 170 }
    };
    function buildWorld(map) {
        const space = new THREE.Scene(), look = SKIES[map.name], inside = Boolean(map.ceiling);
        space.fog = new THREE.Fog(new THREE.Color(look.haze), look.near, look.far);
        const sky = paint(4, 256, g => {
            const fade = g.createLinearGradient(0, 0, 0, 256);
            for (const [at, color] of [0, 0.3, 0.44, 0.495, 1].map((at, i) => [at, look.stops[Math.min(i, 3)]])) fade.addColorStop(at, color);
            g.fillStyle = fade; g.fillRect(0, 0, 4, 256);
        });
        // Follows the camera and is drawn first, so far things are never behind it.
        const dome = new THREE.Mesh(new THREE.SphereGeometry(400, 24, 24), new THREE.MeshBasicMaterial({ map: sky, side: THREE.BackSide, fog: false, depthWrite: false }));
        dome.renderOrder = -1;
        space.add(dome);
        space.add(new THREE.HemisphereLight(0xe9e2ff, 0x4a4560, 0.85));
        const sun = new THREE.DirectionalLight(0xfff3dc, 1.5);
        sun.castShadow = true;
        sun.shadow.mapSize.set(1024, 1024);
        Object.assign(sun.shadow.camera, { left: -4, right: 4, top: 4, bottom: -4, near: 1, far: 40 });
        sun.shadow.radius = 3; sun.shadow.normalBias = 0.01;
        space.add(sun, sun.target);

        const ground = paint(512, 512, g => {
            if (inside) {       // floorboards
                for (let i = 0; i < 8; i++) {
                    g.fillStyle = ['#8a6f92', '#806688', '#93789a', '#7a6183'][i % 4]; g.fillRect(0, i * 64, 512, 62);
                    g.fillStyle = '#5f4b68'; g.fillRect(0, i * 64 + 62, 512, 2); g.fillRect((i * 197) % 512, i * 64, 3, 62);
                }
                return;
            }
            g.fillStyle = '#3b3650'; g.fillRect(0, 0, 512, 512);
            g.fillStyle = '#423c5a'; g.fillRect(0, 0, 256, 256); g.fillRect(256, 256, 256, 256);
            g.strokeStyle = '#6a6188'; g.lineWidth = 4; g.strokeRect(0, 0, 512, 512);
            g.strokeStyle = '#544c70'; g.lineWidth = 2;
            g.beginPath(); g.moveTo(256, 0); g.lineTo(256, 512); g.moveTo(0, 256); g.lineTo(512, 256); g.stroke();
        });
        ground.wrapS = ground.wrapT = THREE.RepeatWrapping;
        const wide = map.name === 'far' ? 2000 : inside ? 24 : 400;
        ground.repeat.set(wide / 4, wide / 4);
        ground.anisotropy = renderer.capabilities.getMaxAnisotropy();
        const flat = (geometry, material, x, z, y = 0) => {
            const mesh = new THREE.Mesh(geometry, material);
            mesh.rotation.x = -Math.PI / 2;
            mesh.position.set(x, y, z);
            mesh.receiveShadow = true;
            space.add(mesh);
            return mesh;
        };
        flat(new THREE.PlaneGeometry(wide, wide), new THREE.MeshLambertMaterial({ map: ground }), 0, map.name === 'far' ? 400 : 0);
        const paintOf = hex => new THREE.MeshLambertMaterial({ color: new THREE.Color(hex).convertSRGBToLinear() });
        const colors = ['#8259d2', '#c8e63a', '#ff9159', '#64baff', '#ff78bc'].map(paintOf);
        // Splashes of paint on the ground, always in the same places.
        for (let i = 0; i < (inside || map.name === 'arena' ? 0 : map.name === 'far' ? 90 : 34); i++) {
            const turn = i * 2.4, far = 8 + i * 2, along = map.name === 'far';
            const x = along ? (i * 37 % 90) - 45 : Math.cos(turn) * far, z = along ? i * 10 - 20 : Math.sin(turn) * far, size = 0.8 + (i * 7 % 5) * 0.55;
            flat(new THREE.CircleGeometry(size, 28), colors[i % 2], x, z, 0.012 + i * 0.0005);
            flat(new THREE.CircleGeometry(size * 0.3, 18), colors[i % 2], x + size * 1.25, z + size * 0.5, 0.012);
        }
        flat(new THREE.RingGeometry(1.1, 1.3, 40), colors[1], map.start.x, map.start.z, 0.05).visible = !inside;
        if (map.field) flat(new THREE.RingGeometry(map.field, map.field + 0.5, 96), colors[2], 0, 0, 0.05);

        const dark = paintOf('#2a2540');
        map.pillars.forEach(({ x, z, radius, height }, i) => {
            const pillar = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, height, 28), colors[i % 5]);
            pillar.position.set(x, height / 2, z);
            pillar.receiveShadow = true;
            space.add(pillar);
            if (radius >= 0.8) flat(new THREE.RingGeometry(0.62, 0.74, 32), dark, x, z, height + 0.01);      // flat top, marked as a place to land
        });
        map.blocks.forEach(({ x, z, w, d, height }, i) => {
            const block = new THREE.Mesh(new THREE.BoxGeometry(w, height, d), colors[(i + 2) % 5]);
            block.position.set(x, height / 2, z);
            const band = new THREE.Mesh(new THREE.BoxGeometry(w + 0.04, 0.35, d + 0.04), dark);
            band.position.set(x, height / 2, z);
            block.receiveShadow = true;
            space.add(block, band);
            flat(new THREE.RingGeometry(0.72, 0.86, 32), dark, x, z, height + 0.01);
        });

        // Walls and furniture
        const shades = inside ? ['#cfc4e6', '#c98f5e', '#d9a66b', '#6f8fe0', '#9a6b4c', '#5d4a3c'].map(paintOf) : colors;
        for (const { x, z, w, d, y, height, look } of map.boxes) {
            const box = new THREE.Mesh(new THREE.BoxGeometry(w, height - y, d), shades[look % shades.length]);
            box.position.set(x, (y + height) / 2, z);     // no shadow map: its small area would show on the walls
            space.add(box);
        }
        if (inside) {
            const roof = new THREE.Mesh(new THREE.PlaneGeometry(19, 13), paintOf('#efeaf8'));
            roof.rotation.x = Math.PI / 2;
            roof.position.y = map.ceiling;
            space.add(roof);
            for (const x of [-6, 0, 6]) {
                const lamp = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.5, 0.05, 28), new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false }));
                lamp.position.set(x, map.ceiling - 0.03, 0);
                space.add(lamp);
            }
        }
        // Bright frames around the holes and bands on the poles that score.
        const glow = new THREE.MeshBasicMaterial({ color: new THREE.Color('#d2ff38').convertSRGBToLinear(), toneMapped: false });
        for (const { x, z, heading, half, low, high } of map.gaps ?? []) {
            const frame = new THREE.Group(), bar = (w, h, px, py) => { const part = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.82), glow); part.position.set(px, py, 0); frame.add(part); };
            bar(0.09, high - low, -half + 0.045, (low + high) / 2); bar(0.09, high - low, half - 0.045, (low + high) / 2);
            if (low) bar(half * 2, 0.09, 0, low + 0.045);
            if (high < 3.2 || low) bar(half * 2, 0.09, 0, high - 0.045);
            frame.position.set(x, 0, z);
            frame.rotation.y = heading;
            space.add(frame);
        }
        for (const { x, z, radius, height } of map.poles ?? []) for (const y of [1.6, 3.2, 4.8, 6.4]) {
            const band = new THREE.Mesh(new THREE.CylinderGeometry(radius + 0.03, radius + 0.03, 0.22, 24), glow);
            band.position.set(x, Math.min(y, height), z);
            space.add(band);
        }
        // Landing pads with a beam that shows from far away. The first is the start.
        const beams = (map.pads ? [map.start, ...map.pads] : []).map(({ x, z }) => {
            flat(new THREE.CircleGeometry(map.padRadius, 40), dark, x, z, 0.06);
            flat(new THREE.RingGeometry(map.padRadius - 0.3, map.padRadius, 40), glow, x, z, 0.07);
            flat(new THREE.RingGeometry(0.7, 0.9, 32), glow, x, z, 0.07);
            const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 0.9, 90, 20, 1, true), new THREE.MeshBasicMaterial({ color: new THREE.Color('#d2ff38').convertSRGBToLinear(),
                transparent: true, opacity: 0.35, side: THREE.DoubleSide, depthWrite: false, fog: false, toneMapped: false }));
            beam.position.set(x, 45, z);
            space.add(beam);
            return beam;
        });
        // The floor that takes paint
        let canvas = null;
        if (map.name === 'arena') {
            const half = map.size / 2;
            canvas = document.createElement('canvas');
            canvas.width = canvas.height = 1024;
            const texture = new THREE.CanvasTexture(canvas);
            texture.encoding = THREE.sRGBEncoding;
            texture.anisotropy = 4;
            flat(new THREE.PlaneGeometry(map.size, map.size), new THREE.MeshLambertMaterial({ map: texture }), 0, 0, 0.02);
            for (const [x, z, w, d] of [[0, -half, map.size, 0.3], [0, half, map.size, 0.3], [-half, 0, 0.3, map.size], [half, 0, 0.3, map.size]]) flat(new THREE.PlaneGeometry(w, d), colors[2], x, z, 0.04);
            canvas = { g: canvas.getContext('2d'), texture, scale: 1024 / map.size, half, last: null };
        }

        const course = new THREE.Group(), looks = Object.fromEntries(Object.entries({ next: '#d2ff38', later: '#a58ad8', done: '#5d5776' })
            .map(([name, hex]) => [name, new THREE.MeshBasicMaterial({ color: new THREE.Color(hex).convertSRGBToLinear(), toneMapped: false })]));
        const rings = map.gates.map(gate => {
            const ring = new THREE.Mesh(new THREE.TorusGeometry(gate.radius + gate.tube, gate.tube, 14, 56), looks.later);
            ring.position.set(gate.x, gate.y, gate.z);
            ring.rotation.y = gate.heading;
            course.add(ring);
            return ring;
        });
        for (const { x, z, radius, height } of map.posts) {
            const post = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, height, 10), dark);
            post.position.set(x, height / 2, z);
            course.add(post);
        }
        space.add(course);

        // Arrows along the way: bright to the next ring, faint for the turn after it.
        const arrow = new THREE.Shape([[0, 0.34], [0.36, -0.1], [0.36, -0.3], [0, 0.08], [-0.36, -0.3], [-0.36, -0.1]].map(([x, y]) => new THREE.Vector2(x, y)));
        const flatArrow = new THREE.ShapeGeometry(arrow);
        flatArrow.rotateX(Math.PI / 2 - 0.6);      // leaning back, to face a camera behind it
        const trails = [['#d2ff38', 0.95], ['#cdb8f5', 0.4]].map(([hex, opacity]) => {
            const trail = new THREE.InstancedMesh(flatArrow, new THREE.MeshBasicMaterial({ color: new THREE.Color(hex).convertSRGBToLinear(),
                toneMapped: false, transparent: true, opacity, side: THREE.DoubleSide, depthWrite: false }), 60);
            trail.frustumCulled = false;
            course.add(trail);
            return trail;
        });
        const size = inside ? 0.3 : 0.75;
        const routes = Array.from({ length: map.gates.length * map.laps }, (_, n) => FlightSim.route(n, map).map(({ p, along }) => {
            const flat = Math.hypot(along[0], along[2]);
            const turn = new THREE.Quaternion().setFromEuler(new THREE.Euler(-Math.atan2(along[1], flat), Math.atan2(along[0], along[2]), 0, 'YXZ'));
            // A little below the flying line, so the arrows do not cover the aircraft or the ring.
            return { p, matrix: new THREE.Matrix4().compose(new THREE.Vector3(p[0], p[1] - size * 0.8, p[2]), turn, new THREE.Vector3(size, size, size)) };
        }));

        const body = new THREE.Group(), scale = new THREE.Group();
        scale.scale.setScalar(0.0254);     // the model is in inches
        body.add(scale);
        space.add(body);
        const spot = flat(new THREE.CircleGeometry(1, 28), new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.4, depthWrite: false }), 0, 0, 0.06);
        spot.receiveShadow = false;
        return { scene: space, dome, beams, canvas, camera: new THREE.PerspectiveCamera(62, 1, 0.03, 900), sun, body, scale, rings, looks, course, trails, routes, spot };
    }

    // ----- Flight -----
    function start() {
        const trouble = problem();
        if (trouble) { menu(); return; }
        config = currentValidConfig();
        craft = FlightSim.craftOf(config);
        rules = GAME[game]; map = FlightMaps[rules.map];
        if (rules.noGps) craft.gps = false;
        saveChoices();
        borrow();
        course = map.gates; total = rules.course ? course.length * map.laps : 0;
        nextGate = 0; crashes = 0; clock = 0; warned = false; reached = 0; touches = 0;
        tricks = game === 'trick' ? FlightMaps.trickster(map) : null;
        floor = game === 'paint' ? FlightMaps.floorOf(map) : null;
        if (floor) cleanFloor();
        helped = endless;
        paintEndless();
        place(map.start, endless ? 0 : craft.batteryAh * (1 - (map.charge ?? 1)));
        world.course.visible = Boolean(rules.course);
        paintGates();
        show('flightPanel', false); show('flightHud', true);
        $('flight').dataset.state = 'flying';
        const free = game === 'free';
        show('fhRace', !free); show('fhArrow', false);
        setText('fhTimeLabel', rules.limit ? '剩餘時間' : '時間');
        setText('fhCountLabel', { trick: '得分', far: '下一站', paint: '面積' }[game] ?? '圈圈');
        show('fhTouches', game === 'indoor');
        show('fhGps', craft.gps); show('fhReturn', craft.gps && (free || game === 'far'));
        show('fhFinish', free); show('fhFlip', !manual && (free || game === 'trick'));
        $('fhMode').textContent = manual ? '手動' : '新手';
        showTouch(matchMedia('(pointer: coarse)').matches);
        phase = free ? 'flying' : 'countdown';
        wait = 3;
        say(free ? '自由試飛' : '3', free ? 2 : 0);
        $('flightHud').focus();
        run();
    }

    function place(at, used) {
        state = FlightSim.spawn(craft, at, used, map);
        Object.assign(smooth, ZERO);
        // The left touch stick has no spring in manual mode, so it waits at hover.
        smooth.throttle = state.throttle;
        viewHeading = at.heading;
        eye.y = undefined;
        if (sticks.left) sticks.left.y = manual ? 1 - 2 * state.throttle : 0;
        drawStick('left');
    }

    function run() {
        last = performance.now(); behind = 0;
        cancelAnimationFrame(request);
        request = requestAnimationFrame(tick);
    }

    function say(text, length = 1.4) {
        setText('fhMessage', text);
        message = length ? length : null;
    }

    function readInput(dt) {
        const held = (plus, minus) => Number(plus.some(key => keys.has(key))) - Number(minus.some(key => keys.has(key)));
        const goal = { pitch: held(['ArrowUp'], ['ArrowDown']), roll: held(['ArrowRight'], ['ArrowLeft']),
            yaw: held(['KeyD'], ['KeyA']), lift: held(['KeyW'], ['KeyS']) };
        const ease = Math.min(1, dt * 9);
        for (const name of Object.keys(goal)) smooth[name] += (goal[name] - smooth[name]) * ease;
        for (const name of Object.keys(goal)) if (!goal[name] && Math.abs(smooth[name]) < 0.02) smooth[name] = 0;
        if (goal.lift) smooth.throttle = Math.min(1, Math.max(0, smooth.throttle + goal.lift * dt * 0.55));
        const input = { ...smooth }, { left, right } = sticks;
        if (left) {
            if (left.held) input.yaw = left.x;
            if (manual) { if (left.held) smooth.throttle = input.throttle = (1 - left.y) / 2; }
            else if (left.held) input.lift = -left.y;
        }
        if (right?.held) { input.roll = right.x; input.pitch = -right.y; }
        return input;
    }

    function tick(now) {
        request = requestAnimationFrame(tick);
        const dt = Math.min(0.1, Math.max(0, (now - last) / 1000));
        last = now;
        advance(dt);
        draw(dt);
    }

    function advance(dt) {
        if (message !== null && (message -= dt) <= 0) { message = null; setText('fhMessage', ''); }
        if (phase === 'countdown') {
            wait -= dt;
            if (wait > 0) say(String(Math.ceil(wait)), 0);
            else { phase = 'flying'; say({ trick: '翻滾、繞桿、穿縫，連續動作加分', far: '飛到光柱下方降落' }[game] ?? '出發', rules.course || floor ? 0.8 : 2.5); }
        } else if (phase === 'crashed') {
            wait -= dt;
            if (game !== 'free') clock += dt * 1000;
            if (timeUp()) return;
            if (wait <= 0) respawn();
        } else if (phase === 'flying') {
            const input = readInput(dt);
            behind += dt;
            while (behind >= STEP && phase === 'flying') {
                behind -= STEP;
                const from = [...state.p], bumps = state.bumps;
                FlightSim.step(state, input, craft, { manual });
                if (endless) state.used = 0;
                if (game !== 'free') clock += STEP * 1000;
                if (game === 'indoor' && state.bumps > bumps) { touches++; clock += 1000; say('碰撞，加 1 秒', 0.9); }
                if (rules.course) checkGate(from);
                else if (tricks) checkTricks(from);
                else if (game === 'far') checkPads();
                if (phase === 'flying' && state.crashed) crash();
                if (timeUp()) return;
            }
            if (floor) paintFloor();
            if (phase === 'flying') watchBattery();
        }
    }

    function checkGate(from) {
        if (!FlightSim.passes(course[nextGate % course.length], from, state.p)) return;
        nextGate++;
        paintGates();
        if (nextGate === total) finish(true);
        else say(map.laps > 1 && nextGate % course.length === 0 ? '最後一圈' : `${nextGate} / ${total}`, 0.7);
    }

    function timeUp() {
        if (!rules.limit || clock < rules.limit * 1000) return false;
        finish(true);
        return true;
    }

    const TRICK_TEXT = { flip: '前後翻滾', roll: '側向翻滾', pole: '繞桿', gap: '穿縫' };
    function checkTricks(from) {
        for (const { kind, points, combo } of tricks.update(state, from, FlightSim.upOf(state.q)[1], clock / 1000, STEP)) {
            say(`${TRICK_TEXT[kind]} +${points}${combo > 1 ? ` ×${combo}` : ''}`, 1.3);
        }
    }

    function flipNow() {
        if (phase !== 'flying' || manual || !['free', 'trick'].includes(game)) return;
        const { pitch, roll } = readInput(0), side = Math.abs(roll) > Math.abs(pitch);
        FlightSim.flip(state, side ? 2 : 0, (side ? roll : pitch) < 0 ? -1 : 1);
        $('flightHud').focus();
    }

    // Landing on a pad delivers; landing at the start afterwards ends the trip.
    const nearPad = pad => Math.hypot(pad.x - state.p[0], pad.z - state.p[2]) < map.padRadius;
    function checkPads() {
        if (!state.landed) return;
        const pad = map.pads.findIndex(nearPad);
        if (pad >= reached) {
            reached = pad + 1;
            setText('fhCountLabel', '回起點');
            say(reached < map.pads.length ? '送達！回起點，或再飛遠一站' : '送達最遠的一站！回起點降落', 3.5);
        } else if (reached && nearPad(map.start)) finish(true);
    }

    function cleanFloor() {
        const { g, texture } = world.canvas;
        g.fillStyle = '#cbc3e2'; g.fillRect(0, 0, 1024, 1024);
        g.strokeStyle = '#b3a9d0'; g.lineWidth = 2;
        for (let i = 0; i <= 18; i++) { const at = i * 1024 / 18; g.beginPath(); g.moveTo(at, 0); g.lineTo(at, 1024); g.moveTo(0, at); g.lineTo(1024, at); g.stroke(); }
        world.canvas.last = null;
        texture.needsUpdate = true;
    }
    function paintFloor() {
        const radius = floor.spray(state.p), { g, texture, scale, half } = world.canvas, [x, , z] = state.p, last = world.canvas.last;
        if (!radius && message === null) say('太高了，漆噴不到地面', 1);
        if (!radius || Math.abs(x) > half + 2 || Math.abs(z) > half + 2) { world.canvas.last = null; return; }
        const at = [(x + half) * scale, (z + half) * scale], size = radius * scale;
        if (last && Math.hypot(at[0] - last[0], at[1] - last[1]) < 5) return;
        g.fillStyle = g.strokeStyle = '#6420c8';
        g.lineCap = 'round'; g.lineWidth = size * 2;
        g.beginPath(); g.moveTo(...(last ?? at)); g.lineTo(...at); g.stroke();
        g.beginPath(); g.arc(...at, size, 0, Math.PI * 2); g.fill();
        // Uneven edge: a few drops beside the track.
        for (let i = 0; i < 3; i++) {
            const turn = Math.random() * Math.PI * 2, far = size * (0.92 + Math.random() * 0.3);
            g.beginPath(); g.arc(at[0] + Math.cos(turn) * far, at[1] + Math.sin(turn) * far, 2 + Math.random() * 7, 0, Math.PI * 2); g.fill();
        }
        world.canvas.last = at;
        texture.needsUpdate = true;
    }

    function paintGates() {
        const lap = Math.floor(nextGate / (course.length || 1)) * course.length;
        world.rings.forEach((ring, i) => { ring.material = world.looks[lap + i < nextGate ? (lap + course.length < total ? 'later' : 'done') : lap + i === nextGate ? 'next' : 'later']; });
    }

    const CRASH_TEXT = { ground: '撞到地面', gate: '撞到圈圈', pillar: '撞到柱子', block: '撞到障礙物' };
    function crash() {
        crashes++;
        tricks?.reset();
        if (game === 'indoor') clock += 3000;
        phase = 'crashed';
        wait = 1.3;
        say(CRASH_TEXT[state.crashed] + (game === 'indoor' ? '，加 3 秒' : ''), 1.3);
    }

    function respawn() {
        if (FlightSim.charge(state, craft) < 0.06) { finish(false); return; }
        const gate = rules.course ? course[(nextGate - 1) % course.length] : reached ? { ...map.pads[reached - 1], y: 1.6, heading: Math.PI } : null, kept = { topSpeed: state.topSpeed, lowest: state.lowest };
        place(gate ?? map.start, state.used);
        Object.assign(state, kept);
        phase = 'flying';
    }

    // Holds the battery at 100%. Such a flight is not compared with the others, so it sets no record.
    function toggleEndless() {
        if (!['flying', 'countdown', 'crashed'].includes(phase)) return;
        endless = !endless;
        if (endless) {
            helped = true;
            state.used = 0;
            if (warned) { warned = false; state.returning = false; }
        }
        paintEndless();
        saveChoices();
        say(!endless ? '電量恢復正常消耗' : rules.record ? '電量固定 100%，這次不列入紀錄' : '電量固定 100%', 2);
        $('flightHud').focus();
    }
    function paintEndless() { $('fhEndless').setAttribute('aria-pressed', String(endless)); }

    function watchBattery() {
        const left = FlightSim.charge(state, craft);
        if (left < (map.charge ? 0.1 : 0.2) && !warned) {
            warned = true;
            if (craft.gps && game === 'free' && !state.landed) { state.returning = true; say('電量低，自動返航', 3); }
            else say('電量低，請降落', 3);
        }
        if (left <= 0.03 && state.landed || left <= 0) finish(false);
    }

    function returnHome() {
        if (phase !== 'flying' || !craft.gps || !['free', 'far'].includes(game)) return;
        if (state.landed) return;
        state.returning = !state.returning;
        say(state.returning ? '自動返航中，動搖桿就能接手' : '已取消返航', 2.5);
    }

    function finish(done) {
        phase = 'done';
        releaseInputs();
        const left = Math.round(FlightSim.charge(state, craft) * 100), key = recordKey(), before = times[key];
        const value = { race: Math.round(clock), indoor: Math.round(clock), trick: tricks?.score, paint: floor && Math.round(floor.share * 10) / 10,
            far: reached && map.pads[reached - 1].far + Math.min(left, 99) / 100 }[game];
        // Timed games count even when the battery ends first; courses and trips have to be finished.
        const counts = rules.record && !helped && value > 0 && (done || Boolean(rules.limit));
        const best = counts && (!before || (rules.low ? value < before : value > before));
        if (best) { times[key] = value; saveChoices(); }
        $('flightTitle').textContent = !rules.record ? '試飛結束' : !done ? '電池用完了' : rules.limit ? '時間到' : game === 'far' ? '送達並返航' : '完成賽道';
        $('frTime').textContent = !rules.record ? '' : counts ? scoreText(value) : rules.course ? `${nextGate} / ${total}` : game === 'far' ? '沒有返航' : scoreText(value || 0);
        show('frTime', rules.record);
        $('frBest').textContent = best ? !before ? '第一筆紀錄' : rules.low ? `新紀錄，快了 ${seconds(before - value)} s` : '新紀錄' : helped && rules.record ? '電量固定 100%，不列入紀錄' : times[key] && rules.record ? `最佳 ${scoreText(times[key])}` : '';
        show('frBest', $('frBest').textContent);
        $('frClass').textContent = [rules.record && GAME_NAMES[game], NAMES[config.selectedPreset], !rules.noGps && (craft.gps ? '有 GPS' : '沒有 GPS'), manual ? '手動模式' : '新手模式'].filter(Boolean).join('，');
        $('frCrashes').textContent = String(crashes + touches);
        $('frSpeed').textContent = Math.round(state.topSpeed * 3.6) + ' km/h';
        $('frBattery').textContent = left + '%';
        $('frAdvice').textContent = game === 'far' && !done ? '這次電量不夠回來。試試近一點的站，或換容量大一點的電池。'
            : FlightSim.advice({ crashes, state, craft, manual, config, noGps: rules.noGps, endless: helped });
        panel('flightResult', 'flightAgain');
    }

    function panel(name, focus) {
        for (const id of ['flightMenu', 'flightPause', 'flightResult']) show(id, id === name);
        show('flightPanel', true); show('flightHud', false);
        $('flight').dataset.state = 'panel';
        $(focus).focus();
    }

    function pause() {
        if (!['flying', 'countdown', 'crashed'].includes(phase)) return;
        resume = phase; phase = 'paused';
        cancelAnimationFrame(request);
        request = 0;
        releaseInputs();
        $('flightTitle').textContent = '暫停';
        panel('flightPause', 'flightResume');
    }
    function unpause() {
        if (phase !== 'paused') return;
        phase = resume;
        show('flightPanel', false); show('flightHud', true);
        $('flight').dataset.state = 'flying';
        $('flightHud').focus();
        run();
    }

    function close() { if ($('flight').open) $('flight').close(); closed(); }
    function closed() { if (phase === 'closed') return; phase = 'closed'; giveBack(); pausePage(false); }

    // ----- Drawing -----
    function draw(dt) {
        const { body, camera: view, sun, spot } = world, [x, y, z] = state.p;
        body.position.set(x, y, z);
        body.quaternion.set(...state.q);
        propAngle += phase === 'crashed' ? 0 : 0.25 + 0.5 * Math.min(1, state.throttle * 2);
        rotatePropellers();
        sun.position.set(x + 6, y + 14, z - 5);
        sun.target.position.set(x, y, z);
        const top = FlightSim.surfaceUnder(state.p, y, map), above = y - top, shade = craft.radius * (1 + above * 0.03);
        spot.position.set(x, top + (top ? 0.02 : 0.06), z);
        spot.scale.setScalar(shade);
        spot.material.opacity = 0.45 / (1 + above * 0.12);

        // Turn the view with the nose, but not when it points straight up or down in a flip.
        const nose = FlightSim.noseOf(state.q);
        if (!state.flip && FlightSim.upOf(state.q)[1] > (manual ? -1 : 0.3) && Math.hypot(nose[0], nose[2]) > 0.35 && (!manual || body.position.y > -1)) {
            const turn = Math.atan2(nose[0], nose[2]) - viewHeading, short = Math.atan2(Math.sin(turn), Math.cos(turn));
            if (!manual || Math.abs(short) < 2.2) viewHeading += short * Math.min(1, dt * 7);
        }
        if (firstPerson) {
            const up = new THREE.Vector3(0, 1, 0).applyQuaternion(body.quaternion);
            const ahead = new THREE.Vector3(0, Math.sin(manual ? 0.45 : 0.12), 1).normalize().applyQuaternion(body.quaternion);
            view.position.set(x, y, z).addScaledVector(up, craft.radius * 0.12).addScaledVector(new THREE.Vector3(...nose), craft.radius * 0.62);
            view.up.copy(up);
            view.lookAt(view.position.clone().add(ahead));
        } else {
            const back = 0.22 + craft.radius * 2.7, high = 0.1 + craft.radius * 0.9;
            eye.y = eye.y === undefined ? y : eye.y + (y - eye.y) * Math.min(1, dt * 9);
            view.up.set(0, 1, 0);
            const wish = [x - Math.sin(viewHeading) * back, Math.max(0.18, eye.y + high), z - Math.cos(viewHeading) * back];
            const free = map.boxes.length ? Math.max(0.3, FlightSim.clearance(map, state.p, wish)) : 1;
            eye.free = Math.min(free, (eye.free ?? 1) + dt * 2);      // in at once, out again slowly
            view.position.set(...wish.map((v, i) => state.p[i] + (v - state.p[i]) * eye.free));
            view.lookAt(x + Math.sin(viewHeading) * 1.2, y + high * 0.45, z + Math.cos(viewHeading) * 1.2);
        }
        world.dome.position.copy(view.position);
        world.beams.forEach((beam, i) => { beam.visible = i ? i > reached : reached > 0; });
        renderer.render(world.scene, view);
        hudAt -= dt;
        if (hudAt <= 0) { hudAt = 0.08; drawHud(); }
        drawArrow();
    }

    function drawTrails() {
        const { trails, routes } = world;
        const away = ({ p }) => Math.hypot(p[0] - state.p[0], p[1] - state.p[1], p[2] - state.p[2]);
        const fill = (trail, route) => {
            const points = route.filter(point => away(point) > (map.pace ? 0.8 : 2.4));      // closer ones would cover the aircraft
            trail.count = guide ? Math.min(points.length, 60) : 0;
            for (let i = 0; i < trail.count; i++) trail.setMatrixAt(i, points[i].matrix);
            trail.instanceMatrix.needsUpdate = true;
        };
        const now = routes[nextGate] ?? [], far = now.map(away);
        const nearest = far.indexOf(Math.min(...far));
        // Arrows already passed go away. Off the route, or past a missed ring, the way in stays.
        const lost = far[nearest] > (map.pace ? 2 : 5) || nearest >= now.length - 1;
        fill(trails[0], lost ? now : now.slice(nearest + 1));
        fill(trails[1], routes[nextGate + 1] ?? []);
    }

    function drawHud() {
        if (rules.course) drawTrails();
        const left = FlightSim.charge(state, craft), goal = target();
        setText('fhTime', (rules.limit ? Math.max(0, rules.limit - clock / 1000) : clock / 1000).toFixed(1));
        setText('fhGate', tricks ? String(tricks.score) : floor ? floor.share.toFixed(1) + '%'
            : game === 'far' ? Math.round(Math.hypot(goal.x - state.p[0], goal.z - state.p[2])) + ' m' : `${Math.min(nextGate + 1, total)} / ${total}`);
        setText('fhBumps', String(touches + crashes));
        setText('fhBattery', Math.ceil(left * 100) + '%');
        setText('fhVolts', state.voltage.toFixed(1) + ' V');
        $('fhBatteryBar').style.transform = `scaleX(${left.toFixed(3)})`;
        $('fhPower').classList.toggle('low', left < (map.charge ? 0.1 : 0.2));
        if (!craft.gps) return;
        const dx = state.home.x - state.p[0], dz = state.home.z - state.p[2];
        setText('fhSpeed', String(Math.round(Math.hypot(...state.v) * 3.6)));
        setText('fhAlt', state.p[1].toFixed(1));
        setText('fhHome', String(Math.round(Math.hypot(dx, dz))));
        $('fhCompass').style.transform = `rotate(${(viewHeading - Math.atan2(dx, dz)).toFixed(2)}rad)`;
    }

    // The next ring, or the pad to fly to: the nearest one still ahead, then home.
    function target() {
        if (rules.course) return nextGate < total ? course[nextGate % course.length] : null;
        return game === 'far' ? { y: 2, ...(reached ? map.start : map.pads[0]) } : null;
    }
    // Points at the target when it is out of view.
    function drawArrow() {
        const arrow = $('fhArrow'), gate = target();
        if (!gate) { arrow.hidden = true; return; }
        const spot = new THREE.Vector3(gate.x, gate.y, gate.z).applyMatrix4(world.camera.matrixWorldInverse);
        const ahead = spot.z < 0, seen = spot.clone().applyMatrix4(world.camera.projectionMatrix);
        const inside = ahead && Math.abs(seen.x) < 0.85 && Math.abs(seen.y) < 0.8;
        arrow.hidden = inside;
        if (inside) return;
        const angle = Math.atan2(spot.x, spot.y);
        arrow.style.transform = `translate(-50%, -50%) rotate(${angle.toFixed(3)}rad) translateY(-7.5rem)`;
    }

    // ----- Input -----
    const FLIGHT_KEYS = ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'KeyW', 'KeyA', 'KeyS', 'KeyD'];
    function keyDown(event) {
        if (!['flying', 'countdown', 'crashed'].includes(phase) || event.ctrlKey || event.metaKey || event.altKey) return;
        if (FLIGHT_KEYS.includes(event.code)) { keys.add(event.code); event.preventDefault(); return; }
        if (event.repeat) return;
        if (event.code === 'KeyV') changeView();
        else if (event.code === 'KeyR') start();
        else if (event.code === 'KeyH') returnHome();
        else if (event.code === 'KeyF') flipNow();
        else if (event.code === 'KeyB') toggleEndless();
        else if (event.code === 'KeyP') pause();
    }
    function keyUp(event) { keys.delete(event.code); }
    function changeView() { firstPerson = !firstPerson; $('flightHud').focus(); }

    function releaseInputs() {
        keys.clear();
        for (const side of ['left', 'right']) if (sticks[side]) letGo(side);
    }
    function letGo(side) {
        const stick = sticks[side];
        stick.held = false; stick.pointer = null; stick.x = 0;
        if (!(side === 'left' && manual)) stick.y = 0;
        drawStick(side);
    }
    function drawStick(side) {
        const stick = sticks[side];
        if (stick) stick.knob.style.transform = `translate(${(stick.x * 38).toFixed(1)}px, ${(stick.y * 38).toFixed(1)}px)`;
    }
    function showTouch(on) { $('flight').toggleAttribute('data-touch', on); }

    function bindStick(side, pad) {
        const stick = sticks[side] = { x: 0, y: 0, held: false, pointer: null, knob: pad.querySelector('i') };
        const move = event => {
            const box = pad.getBoundingClientRect(), half = box.width / 2;
            let x = (event.clientX - box.left - half) / (half * 0.72), y = (event.clientY - box.top - box.height / 2) / (half * 0.72);
            const far = Math.hypot(x, y);
            if (far > 1) { x /= far; y /= far; }
            const calm = value => Math.abs(value) < 0.08 ? 0 : value;
            stick.x = calm(x);
            stick.y = side === 'left' && manual ? y : calm(y);
            drawStick(side);
        };
        pad.addEventListener('pointerdown', event => {
            if (stick.pointer !== null) return;
            stick.pointer = event.pointerId; stick.held = true;
            pad.setPointerCapture(event.pointerId);
            move(event);
            event.preventDefault();
        });
        pad.addEventListener('pointermove', event => { if (event.pointerId === stick.pointer) move(event); });
        for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) pad.addEventListener(type, event => { if (event.pointerId === stick.pointer) letGo(side); });
    }

    function setup() {
        const box = $('flight');
        box.addEventListener('keydown', keyDown);
        box.addEventListener('keyup', keyUp);
        box.addEventListener('cancel', event => {
            event.preventDefault();
            if (phase === 'menu') close();
            else if (phase === 'paused') unpause();
            else if (phase === 'done') menu();
            else pause();
        });
        // The event arrives a little later, when the next flight may already be open.
        box.addEventListener('close', () => { if (!box.open) closed(); });
        // In the menu, a click beside the panel goes back to the build. Both the press and
        // the release must be outside, so dragging out of the panel does not leave.
        let outside = false;
        const beside = event => phase === 'menu' && !$('flightPanel').contains(event.target);
        box.addEventListener('pointerdown', event => { outside = beside(event); });
        box.addEventListener('click', event => { if (outside && beside(event)) close(); outside = false; });
        box.addEventListener('pointerdown', event => { if (event.pointerType === 'touch' && borrowed) showTouch(true); });
        window.addEventListener('blur', () => keys.clear());
        document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });
        bindCards();
        bindStick('left', $('stickLeft'));
        bindStick('right', $('stickRight'));
    }
    document.addEventListener('DOMContentLoaded', setup);

    return { open, close, start, menu, pause, unpause, returnHome, flipNow, toggleEndless, changeView, chooseGame, stepCraft, chooseGuide, chooseMode, chooseGps: chooseGpsHere,
        finish: () => finish(false), contextLost: () => { if (borrowed) { pause(); menu(); } },
        get debug() { return { phase, state, craft, clock, nextGate, crashes, keys, world, map, tricks, floor, reached, touches, advance, draw }; } };
})();
