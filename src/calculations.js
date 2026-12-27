function propDiskDimensions(armMm, propInches, side = 85, front = 69.8) {
    const armInches = armMm / 25.4;
    // side and front give the arm's direction. The default is the Freestyle's squashed X: 85 mm sideways, 69.8 mm forward.
    const frontAngle = Math.atan2(side, front);
    const x = armInches * Math.sin(frontAngle);
    const z = armInches * Math.cos(frontAngle);
    const contactDiameter = 2 * Math.min(x, z);
    const clearanceMm = (contactDiameter - propInches) * 25.4;
    return { armMm, propRadius: propInches / 2, x, z, contactDiameter, clearanceMm };
}

// Motor speed and propeller set thrust and current. At full throttle the loaded speed is taken as a fixed
// share of KV x volts, so thrust grows with speed squared x diameter^4 and shaft power with speed cubed x
// diameter^5. The scale and the pitch exponents come from the three EMAX ECO II 2306 bench tests in
// BENCH_REFERENCES, which this reproduces within 4%. The blade exponents are assumptions.
const BENCH_BASE = { kv: 2400, inches: 5.5, pitch: 4, blades: 3, volts: 16.8, amps: 39.8, grams: 1620 };
// Full-throttle g/W of each aircraft's own motor and propeller in this model. The efficiency field is
// judged against it, so entering a better figure raises thrust in proportion.
const STOCK_EFFICIENCY = { race6s: 2.9, freestyle4s: 2.8, cine7s: 3.2, tiny35: 3.6 };

// Full-throttle amps and grams per motor, each per volt squared.
function propLoad({ kv, inches, pitch, blades }) {
    const { volts, amps, grams, ...base } = BENCH_BASE;
    const speed = kv / base.kv, size = inches / base.inches, count = blades / base.blades;
    const angle = pitch / inches / (base.pitch / base.inches);
    return { draw: amps / volts ** 2 * speed ** 3 * size ** 5 * angle ** 1.5 * count ** 0.7,
        lift: grams / volts ** 2 * speed ** 2 * size ** 4 * angle ** 0.75 * count ** 0.6 };
}

// Four motors drawing draw x V^2 each pull the pack down to V.
function fullThrottle({ nominalVoltage, resistance, draw, lift }) {
    const k = 8 * resistance * draw;
    const voltage = k > 0 ? (Math.sqrt(1 + 2 * k * nominalVoltage) - 1) / k : nominalVoltage;
    return { voltage, amps: draw * voltage ** 2, thrust: lift * voltage ** 2 };
}

// The load is a share of the full-throttle current. Thrust follows power to the 2/3.
function estimateLoad({ nominalVoltage, resistance, draw, lift, ratio }) {
    const full = fullThrottle({ nominalVoltage, resistance, draw, lift });
    const motorCurrent = full.amps * ratio, current = motorCurrent * 4;
    const drop = resistance * current, voltage = nominalVoltage - drop, power = voltage * motorCurrent;
    // Past half the voltage the pack is not a source this estimate can describe.
    const inRange = drop < nominalVoltage / 2;
    return { current, motorCurrent, inRange, drop, voltage, power, fullCurrent: full.amps,
        thrust: full.thrust * (power / (full.voltage * full.amps)) ** (2 / 3) };
}

// Flight time. Level flight needs power set by weight and rotor area (momentum theory), whatever
// the motor could draw at most; only hard flying is taken as a share of the full-throttle current.
// These are the estimator's assumptions, not measurements.
const FLIGHT = {
    airDensity: 1.225,   // kg/m³, sea level
    efficiency: 0.4,     // battery to air: propeller, motor and ESC together
    electronics: 8,      // W for flight controller, camera, video and receiver
    usable: 0.8,         // share of the pack used before landing
    cruise: 1.2,         // × hover power
    normal: 2.5,
    hardShare: 0.3       // average share of full-throttle current when racing or hard freestyling
};

function estimateEndurance(config) {
    const inputs = readLoadInputs(config), { nominalVoltage, resistance, batteryAh } = inputs;
    const diameter = Number(config.propDiameter === 'auto' ? config.sizeType : config.propDiameter) * 0.0254;
    const force = totalWeight(config) / 1000 * 9.81, area = Math.PI * diameter * diameter;   // four disks
    const hoverPower = Math.sqrt(force ** 3 / (2 * FLIGHT.airDensity * area)) / FLIGHT.efficiency;
    // Without thrust to lift the craft at full load there is no flight to time.
    const full = estimateLoad({ ...inputs, ratio: 1 }), peak = full.current;
    const flies = full.inRange && full.thrust * 4 > totalWeight(config);
    const timed = current => flies && current > 0 && current <= peak
        ? { current, minutes: batteryAh * FLIGHT.usable / current * 60 } : { current: null, minutes: null };
    // The pack sags under load, so solve power = (V - R·I)·I for the current.
    const drawing = power => {
        const root = nominalVoltage ** 2 - 4 * resistance * power;
        return root < 0 ? NaN : 2 * power / (nominalVoltage + Math.sqrt(root));
    };
    const cruise = timed(drawing(hoverPower * FLIGHT.cruise + FLIGHT.electronics));
    const normal = timed(drawing(hoverPower * FLIGHT.normal + FLIGHT.electronics));
    const hard = timed(Math.max(peak * FLIGHT.hardShare, normal.current ?? peak));
    return { hoverPower, cruise, normal, hard };
}
const flightMinutes = ({ minutes }) => minutes === null ? '—' : `${minutes.toFixed(1)} 分`;

// Optional propeller guards: one frame per aircraft with all four hoops joined, designed in 3D Builds.
// It is our own design, not a product. Sizes in mm, heights from the top of the arms. Each frame is
// made for one propeller, and its weight is its volume in printed PA12 nylon.
const GUARDS = {
    freestyle4s: { frame: 'freestyle5', prop: 5, inner: 66.5, outer: 68.1, low: 15, high: 22.5, volume: 66.58 },
    tiny35: { frame: 'tiny35', prop: 3.5, inner: 47.45, outer: 49.05, low: 10.5, high: 17.5, volume: 39.31 }
};
const GUARD_DENSITY = 1.01;   // g/cm3

function guardSpec(config) {
    const guard = config.propGuard === true && GUARDS[config.selectedPreset];
    if (!guard) return null;
    const diameter = Number(config.propDiameter === 'auto' ? config.sizeType : config.propDiameter);
    return { ...guard, tipGap: guard.inner - diameter * 12.7, weight: Math.round(guard.volume * GUARD_DENSITY) };
}
// Optional GPS. The 7" weight already includes one, so taking it off makes that aircraft lighter.
const GPS_WEIGHT = 10;   // g for a small module with its cable, an estimate
const GPS_STOCK = { cine7s: true };
const gpsStock = key => GPS_STOCK[key] === true;
const hasGps = config => config.gps ?? gpsStock(config.selectedPreset);
const gpsWeight = config => (hasGps(config) - gpsStock(config.selectedPreset)) * GPS_WEIGHT;

// The weight field is the aircraft as delivered, without guards.
const totalWeight = config => Number(config.droneWeight) + (guardSpec(config)?.weight ?? 0) + gpsWeight(config);

function readLoadInputs(config) {
    const cells = Number(config.batS), stock = STOCK_EFFICIENCY[config.selectedPreset];
    const { draw, lift } = propLoad({ kv: Number(config.customKV), pitch: Number(config.propPitch), blades: Number(config.bladeCount),
        inches: Number(config.propDiameter === 'auto' ? config.sizeType : config.propDiameter) });
    return { nominalVoltage: cells * 3.7, resistance: Number(config.batRi) * cells / 1000,
        draw, lift: lift * Number(config.motorEff) / stock, batteryAh: Number(config.batCapacity) / 1000 };
}

function diskIntersectsPart(center, radius, halfHeight, { min, max }) {
    if (center.y + halfHeight < min.y || center.y - halfHeight > max.y) return false;
    const dx = Math.max(min.x - center.x, 0, center.x - max.x);
    const dz = Math.max(min.z - center.z, 0, center.z - max.z);
    return dx * dx + dz * dz <= radius * radius;
}

// These thresholds are rules of the estimator, not manufacturer limits. Motor speed is judged by how
// fast the blade tips would move at no load, so a small propeller may turn faster than a large one.
const TIP_SPEED = { warn: 320, danger: 380 };   // m/s
const CHECK_RULES = {
    motor: { danger: 25, warn: 8, level: ({ tipSpeed }) => tipSpeed > TIP_SPEED.danger ? 'danger' : tipSpeed > TIP_SPEED.warn ? 'warn' : 'ok' },
    prop: { danger: 20, warn: 6, level: ({ motorLoad }) => motorLoad > 1.2 ? 'danger' : motorLoad > 1 ? 'warn' : 'ok' },
    esc: { danger: 20, warn: 7, level: ({ escA, peakA, reqEsc }) => escA < peakA ? 'danger' : escA < reqEsc ? 'warn' : 'ok' },
    fc: { danger: 15, warn: 0, level: ({ batS, fcMaxS }) => batS > fcMaxS ? 'danger' : 'ok' },
    bat: { danger: 15, warn: 0, level: ({ maxDis, reqDis }) => maxDis < reqDis ? 'danger' : 'ok' },
    tw: { danger: 5, warn: 3, level: ({ twRatio }) => twRatio < 2 ? 'danger' : twRatio < 4 ? 'warn' : 'ok' },
    sag: { danger: 12, warn: 5, level: ({ sagPct }) => sagPct > 20 ? 'danger' : sagPct > 12 ? 'warn' : 'ok' }
};

function evaluateRules(input) {
    const levels = {};
    let score = 100;
    for (const [id, rule] of Object.entries(CHECK_RULES)) {
        const level = rule.level(input);
        levels[id] = level;
        score -= rule[level] ?? 0;
    }
    return { levels, score: Math.max(0, score) };
}

function calculatePerformance(config) {
    const { batS, customKV: kv, motorAmps: mAmps, escAmps: escA, batCapacity: cap,
        batC: cRate, fcMaxS } =
        Object.fromEntries(Object.entries(config).map(([key, value]) => [key, Number(value)]));
    const weight = totalWeight(config);
    const maxV   = batS * 4.2;
    const nomV   = batS * 3.7;
    const rpm    = maxV * kv;
    const tipCircle = Math.PI * Number(config.propDiameter === 'auto' ? config.sizeType : config.propDiameter) * 0.0254;
    const tipSpeed = rpm / 60 * tipCircle, tipKv = Math.floor(TIP_SPEED.danger * 60 / tipCircle / maxV / 50) * 50;
    const batAh  = cap / 1000;
    const maxDis = batAh * cRate;
    const loadInput = readLoadInputs(config);
    // A full pack turns the motors fastest. The ESC and battery must carry the motor's published peak,
    // or this build's own full-throttle current when that is higher.
    const charged = { ...loadInput, nominalVoltage: maxV }, chargedA = fullThrottle(charged).amps;
    const motorLoad = chargedA / mAmps, peakA = Math.round(Math.max(mAmps, chargedA) * 10) / 10;
    const totA   = Math.round(peakA * 40) / 10;
    const reqDis = totA * 1.2;
    const reqEsc = peakA * 1.2;

    const loadPercent = Number(config.loadPercent);
    const load = estimateLoad({ ...loadInput, ratio: loadPercent / 100 });
    const { drop: vsag, voltage: actualV, power: pwr, thrust: thr1 } = load;
    const sagPct  = (vsag / nomV) * 100;
    const totThr  = thr1 * 4;
    const twRatio = totThr / weight;
    // Highest KV that stays within the motor's current and the tip-speed limit, and lowest that lifts four times the weight.
    const heldV = Math.max(maxV - loadInput.resistance * mAmps * 4, maxV / 2);
    const loadKv = kv * (mAmps / heldV ** 2 / loadInput.draw) ** (1 / 3), quietKv = TIP_SPEED.warn * 60 / tipCircle / maxV;
    const kvMax = Math.max(100, Math.floor(Math.min(loadKv, quietKv) / 50) * 50);
    let kvMin = 100;
    while (kvMin < kvMax && fullThrottle({ ...loadInput, draw: loadInput.draw * (kvMin / kv) ** 3, lift: loadInput.lift * (kvMin / kv) ** 2 }).thrust * 4 < weight * 4) kvMin += 50;

    const { levels, score } = evaluateRules({ tipSpeed, motorLoad, escA, peakA, reqEsc, batS, fcMaxS, maxDis, reqDis, twRatio, sagPct });
    return { maxV, nomV, rpm, tipSpeed, tipKv, batAh, maxDis, totA, peakA, chargedA, reqDis, reqEsc, loadInput, loadPercent,
        load, vsag, actualV, pwr, thr1, sagPct, totThr, twRatio, kvMax, kvMin, levels, score };
}
