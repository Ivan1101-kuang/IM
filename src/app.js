// ===== PRESETS =====
// Each preset starts with a real motor from src/motors.js, named by its kv and mA pair:
// T-Motor F60 Pro V, T-Motor F40 Pro IV, T-Motor F90 and T-Motor F2004, in this order.
// Internal resistance is that of a fresh, warm pack of the same capacity. Efficiency is at full throttle
// and matches STOCK_EFFICIENCY in src/calculations.js. Both are estimates.
const PRESETS = {
    race6s:      { model:'procedural:race5', diameter:'5', blades:3, use:'競速', size:'5',   batS:'6', prop:'3.6', kv:1750, mA:40.5, esc:60, cap:1800, c:120, ri:2,  eff:2.9, w:600,  fc:'6' },
    freestyle4s: { model:'procedural:freestyle5', diameter:'5', blades:3, use:'全能', size:'5',   batS:'4', prop:'4.3', kv:2400, mA:42.9, esc:55, cap:1700, c:130, ri:2,  eff:2.8, w:680,  fc:'4' },
    cine7s:      { model:'procedural:longrange7', diameter:'7', blades:2, use:'巡航', size:'7',   batS:'6', prop:'4.5', kv:1300, mA:45.1, esc:55, cap:3000, c:80,  ri:2,  eff:3.2, w:1100, fc:'6' },
    tiny35:      { model:'procedural:tiny35', diameter:'3.5', blades:3, use:'室內', size:'3.5', batS:'4', prop:'2.5', kv:3000, mA:30.1, esc:40, cap:850, c:180, ri:4, eff:3.6, w:280,  fc:'4' },
};

// Presets before the propeller model (basis 2): resistance and efficiency from two earlier versions,
// and the Tiny's first motor. Saved builds that never changed them get the new figures; edits stay.
const CONFIG_BASIS = 2;
const OLD_FIGURES = { race6s: [[4, 4.5], [2, 2]], freestyle4s: [[4, 4], [2, 2.4]], cine7s: [[4, 5], [2, 2.6]], tiny35: [[6, 3.5], [4, 2.5]] };
const OLD_TINY = { customKV: 2400, motorAmps: 25, escAmps: 30, batC: 150 };
function upgradeFigures(config, key) {
    if (config.basis === CONFIG_BASIS) return config;
    const next = { ...config }, now = presetFields(PRESETS[key]), is = (id, value) => Number(config[id]) === value;
    if (OLD_FIGURES[key].some(([ri, eff]) => is('batRi', ri) && is('motorEff', eff))) Object.assign(next, { batRi: now.batRi, motorEff: now.motorEff });
    if (key === 'tiny35' && Object.entries(OLD_TINY).every(([id, value]) => is(id, value))) {
        for (const id of Object.keys(OLD_TINY)) next[id] = now[id];
    }
    return next;
}

const $ = id => document.getElementById(id);
const setEl = (id, v) => { $(id).value = v; };
const resetArmLength = size => {
    const length = Math.round(Number(size) * 22);
    setEl('armLength', length);
    setEl('armValue', length);
};

let selectedPreset = null;

function renderPresetSpecs() {
    for (const [key, { batS, kv }] of Object.entries(PRESETS)) {
        document.querySelector(`[data-preset-card="${key}"] .pc-spec`).textContent = `${batS}S · ${kv} KV`;
    }
}

function presetFields(p) {
    return {
        sizeType: p.size, batS: p.batS, armLength: Math.round(Number(p.size) * 22),
        propDiameter: p.diameter, propPitch: p.prop, fcMaxS: p.fc, customKV: p.kv,
        motorAmps: p.mA, escAmps: p.esc, batCapacity: p.cap, batC: p.c,
        batRi: p.ri, motorEff: p.eff, droneWeight: p.w, loadPercent: '100'
    };
}

// Each aircraft keeps its own last valid settings, so switching never resets one.
let tunes = {};

function isCustom(config) {
    const preset = PRESETS[config.selectedPreset];
    return !preset || (config.benchId ?? null) !== null || config.bladeCount !== preset.blades
        || (config.propColor ?? 'stock') !== 'stock' || (config.propClear ?? PROP_CLEAR.stock) !== PROP_CLEAR.stock
        || hasGps(config) !== gpsStock(config.selectedPreset)
        || config.propGuard === true || (config.guardColor ?? 'black') !== 'black'
        || Object.entries(presetFields(preset)).some(([id, value]) => config[id] === '' || Number(config[id]) !== Number(value));
}

function updatePresetStatus() {
    const custom = isCustom(getConfig());
    $('presetStatus').textContent = custom ? '已自訂' : PRESETS[selectedPreset]?.use || '';
    // A disabled icon lets the click through to its card, so it is never a dead spot.
    document.querySelectorAll('[data-preset-reset]').forEach(button => {
        const key = button.dataset.presetReset;
        button.disabled = key === selectedPreset ? !custom : !(tunes[key] && isCustom(tunes[key]));
    });
}

function selectAircraft(key) {
    if (key === selectedPreset || !PRESETS[key]) return;
    const current = selectedPreset && currentValidConfig();
    if (current) tunes[selectedPreset] = current;   // a slider may still be waiting for its frame
    if (tunes[key]) applyConfig(tunes[key]);
    else applyConfig({ ...presetFields(PRESETS[key]), selectedPreset: key, bladeCount: PRESETS[key].blades });
}

function resetPreset(button) {
    const key = button.dataset.presetReset;
    selectAircraft(key);   // show it first, so that undo brings back its own settings
    applyPreset(key);
    document.querySelector(`[data-preset-card="${key}"]`).focus();   // the icon has just been disabled
}

function markPreset(key) {
    document.querySelectorAll('[data-preset-card]').forEach(card => {
        const active = card.dataset.presetCard === key;
        card.setAttribute('aria-checked', String(active));
        card.tabIndex = active ? 0 : -1;
    });
}

function handlePresetKey(event) {
    const card = event.target.closest('[data-preset-card]');
    const direction = { ArrowLeft: -1, ArrowUp: -2, ArrowRight: 1, ArrowDown: 2 }[event.key];
    if (!card || !direction) return;
    const cards = Array.from(document.querySelectorAll('[data-preset-card]'));
    const next = cards[(cards.indexOf(card) + direction + cards.length) % cards.length];
    event.preventDefault();
    selectAircraft(next.dataset.presetCard);
    next.focus();
}

function showMobilePanel(panel) {
    const main = document.querySelector('main');
    main.dataset.mobilePanel = panel;
    document.querySelectorAll('[data-panel]').forEach(button =>
        button.setAttribute('aria-pressed', String(button.dataset.panel === panel)));
    if (matchMedia('(max-width: 767px)').matches) {
        window.scrollTo(0, 0);
        requestAnimationFrame(onResize);
    } else if (panel === 'viewer') $('viewer').scrollIntoView?.({ block: 'nearest' });
}

// Opens the settings group that holds a field, then moves to it.
let sagBefore = null;
let currentSag = null;
function revealField(id) {
    if (id === 'batRi') {
        sagBefore = currentSag;
        updateSagChange();
    }
    const field = $(id);
    for (let group = field.closest('details'); group; group = group.parentElement.closest('details')) group.open = true;
    showMobilePanel('config');
    field.focus({ preventScroll: true });
    field.scrollIntoView({ block: 'center' });
}

function openLibrary() { $('buildLibrary').showModal(); }

function applyClearanceExample(overlap) {
    const preset = PRESETS.freestyle4s;
    applyConfig({ ...presetFields(preset), armLength: overlap ? 80 : 110,
        bladeCount: preset.blades, selectedPreset: 'freestyle4s' }, { recordUndo: true });
    $('buildLibrary').close?.();
    showMobilePanel('viewer');
    setViewerMode('top');
}

function applyPreset(key) {
    const p = PRESETS[key]; if (!p) return;
    applyConfig({ ...presetFields(p), selectedPreset: key, bladeCount: p.blades }, { recordUndo: true });
}

let pendingSimulation = 0;
function scheduleSimulation() {
    if (pendingSimulation) return;
    pendingSimulation = requestAnimationFrame(() => {
        pendingSimulation = 0;
        updateSimulation();
        repaintAllSliders();
    });
}

function syncVal(id, v) { setEl(id, v); scheduleSimulation(); }

function editArmLength(input) {
    const error = fieldError(input);
    showFieldError(input, error);
    if (!error) setEl('armLength', input.value);
    scheduleSimulation();
}

let bladeCount = 2;
function markBlades() {
    for (const id of ['bladeValue', 'quickBladeValue']) $(id).textContent = `${bladeCount} 葉`;
    [2,3,4].forEach(i => {
        const b = $('blade'+i);
        b.setAttribute('aria-pressed', i === bladeCount);
    });
}
let propColor = 'stock', propClear = PROP_CLEAR.stock;
const validPropClear = value => typeof value === 'number' && value >= 0 && value <= PROP_CLEAR.max && value % PROP_CLEAR.step === 0;
const stockPropColor = () => '#' + (kitOf(PRESETS[selectedPreset]?.model ?? '')?.propColor ?? 0x69737e).toString(16).padStart(6, '0');
function markPropFinish() {
    $('propColor-' + propColor).checked = true;
    $('propColorName').textContent = PROP_COLORS[propColor].label;
    $('stockSwatch').style.setProperty('--swatch', stockPropColor());
    $('propClear').value = propClear;
    $('propClearValue').textContent = `${propClear}%`;
    $('propGuard').checked = propGuard;
    $('guardColor-' + guardColor).checked = true;
    $('guardColorName').textContent = guardColor === 'kit' ? '機身配色' : PROP_COLORS[guardColor].label;
    $('guardKitSwatch').style.setProperty('--swatch', guardPaint('kit'));
}
let propGuard = false, guardColor = 'black', gps = false;
// Guards are black unless a colour is chosen. `kit` is the accent colour of the aircraft itself.
const knownGuardColor = name => name === 'kit' || (typeof name === 'string' && name !== 'stock' && Object.hasOwn(PROP_COLORS, name));
const guardPaint = name => name === 'kit' ? kitOf(PRESETS[selectedPreset]?.model ?? '')?.labelColor ?? '#d8652b' : PROP_COLORS[name].color;
function chooseGuardColor(name) { rememberCurrentConfig(); guardColor = name; markPropFinish(); updateSimulation(); }
function chooseGps(on) { rememberCurrentConfig(); gps = on; updateSimulation(); }
function choosePropGuard(on) { rememberCurrentConfig(); propGuard = on; updateSimulation(); }
function choosePropColor(name) { rememberCurrentConfig(); propColor = name; markPropFinish(); updateSimulation(); }
function choosePropClear(value) { propClear = Number(value); markPropFinish(); scheduleSimulation(); }
function selectBlade(n) { bladeCount = n; markBlades(); updateSimulation(); }

// ===== LOCAL STORAGE AUTO-SAVE/LOAD =====
const LS_KEY = 'fpv_dron_config';
const LIBRARY_KEY = 'fpv_dron_build_library';
const CONFIG_VERSION = 1;
const SAVE_FIELDS = ['sizeType','batS','armLength','propDiameter','propPitch','customKV','motorAmps','escAmps','batCapacity','batC','batRi','motorEff','droneWeight','fcMaxS','loadPercent'];
const PAIRED = { customKV:'kvSlider', motorAmps:'motorAmpsSlider', escAmps:'escSlider', batCapacity:'capSlider', batC:'cSlider', batRi:'riSlider', motorEff:'effSlider', droneWeight:'weightSlider' };

let saveTimer;
let lastSave;
let queuedSave;
let undoBuildSnapshot = null;
let undoReplaced = null;   // the settings another aircraft had before a saved build replaced them
let savedBuilds = [];

function getConfig() {
    return { version: CONFIG_VERSION, basis: CONFIG_BASIS, selectedPreset, bladeCount, propColor, propClear, propGuard, guardColor, gps, benchId: selectedBench,
        ...Object.fromEntries(SAVE_FIELDS.map(id => [id, $(id).value])) };
}

function normalizeConfig(data, strict = false) {
    if (!data || typeof data !== 'object' || Array.isArray(data)
        || (data.version !== undefined && data.version !== CONFIG_VERSION)
        || (strict && data.version !== CONFIG_VERSION)) return null;
    const knownPreset = typeof data.selectedPreset === 'string' && Object.hasOwn(PRESETS, data.selectedPreset);
    const size = Number(data.sizeType);
    const inferred = size === 3.5 ? 'tiny35' : size === 7 ? 'cine7s'
        : Number(data.batS) === 6 ? 'race6s' : 'freestyle4s';
    const key = knownPreset ? data.selectedPreset : inferred;
    const preset = PRESETS[key];
    if (!preset || (strict && (!knownPreset || ![2, 3, 4].includes(data.bladeCount)))) return null;
    data = upgradeFigures(data, key);
    const fields = presetFields(preset);
    for (const id of SAVE_FIELDS) {
        const value = data[id];
        const probe = $(id).cloneNode(true);
        const scalar = typeof value === 'number' || (typeof value === 'string' && value.trim() !== '');
        if (scalar) probe.value = String(value);
        const valid = scalar && probe.value !== '' && (probe.type === 'select-one'
            ? probe.value === String(value) : Number(probe.value) === Number(value) && probe.validity.valid);
        if (!valid && strict) return null;
        if (valid) fields[id] = probe.value;
    }
    if (!strict && String(fields.armLength) !== String(data.armLength)) {
        fields.armLength = Math.round(Number(fields.sizeType) * 22);
    }
    const benchId = data.benchId ?? null;
    if (strict && benchId !== null && (typeof benchId !== 'string' || !Object.hasOwn(BENCH_REFERENCES, benchId))) return null;
    // Files saved before finishes existed have neither field.
    const color = data.propColor ?? 'stock', clear = data.propClear ?? PROP_CLEAR.stock;
    const knownColor = typeof color === 'string' && Object.hasOwn(PROP_COLORS, color);
    if (strict && (!knownColor || !validPropClear(clear) || typeof (data.propGuard ?? false) !== 'boolean' || typeof (data.gps ?? false) !== 'boolean'
        || !knownGuardColor(data.guardColor ?? 'black'))) return null;
    return { version: CONFIG_VERSION, basis: CONFIG_BASIS, selectedPreset: key,
        propColor: knownColor ? color : 'stock', propClear: validPropClear(clear) ? clear : PROP_CLEAR.stock,
        gps: typeof data.gps === 'boolean' ? data.gps : gpsStock(key),
        propGuard: data.propGuard === true && Object.hasOwn(GUARDS, key),
        guardColor: knownGuardColor(data.guardColor) && Object.hasOwn(GUARDS, key) ? data.guardColor : 'black',
        benchId: Object.hasOwn(BENCH_REFERENCES, benchId) ? String(benchId) : null,
        bladeCount: [2, 3, 4].includes(Number(data.bladeCount)) ? Number(data.bladeCount) : preset.blades,
        ...Object.fromEntries(SAVE_FIELDS.map(id => [id, String(fields[id])])) };
}

function rememberCurrentConfig(next) {
    if (!selectedPreset) return;
    const previous = currentValidConfig();
    if (!previous) return;
    if (next && JSON.stringify(previous) === JSON.stringify(normalizeConfig({ ...next, version: CONFIG_VERSION, basis: CONFIG_BASIS }, true))) return;
    undoBuildSnapshot = previous;
    const target = next?.selectedPreset;
    undoReplaced = target && target !== selectedPreset ? { key: target, config: tunes[target] } : null;
    $('quickUndo').disabled = $('undoBuild').disabled = false;
}

function applyConfig(config, { recordUndo = false, refresh = true } = {}) {
    clearanceBefore = null;
    sagBefore = null;
    if (recordUndo) rememberCurrentConfig(config);
    for (const id of SAVE_FIELDS) {
        setEl(id, config[id]);
        if (PAIRED[id]) setEl(PAIRED[id], config[id]);
    }
    setEl('armValue', config.armLength);
    showFieldError($('armValue'), '');
    bladeCount = config.bladeCount;
    markBlades();
    selectedPreset = config.selectedPreset;
    selectedBench = config.benchId ?? null;
    if (selectedBench) setEl('benchChoice', selectedBench);
    markPreset(selectedPreset);
    const path = PRESETS[selectedPreset].model;
    if (scene) switchModel(path);
    else {
        currentModelPath = path;
        modelLoaded = path.startsWith('procedural:') ? 'procedural' : null;
    }
    propColor = config.propColor ?? 'stock';
    propClear = config.propClear ?? PROP_CLEAR.stock;
    gps = hasGps(config);
    propGuard = config.propGuard === true && Object.hasOwn(GUARDS, selectedPreset);
    guardColor = Object.hasOwn(GUARDS, selectedPreset) ? config.guardColor ?? 'black' : 'black';
    markPropFinish();
    if (refresh) {
        updateSimulation();
        repaintAllSliders();
        if ($('compareOverlay').checked) updateCompareOverlay();
    }
}

function undoConfig() {
    if (!undoBuildSnapshot) return;
    const previous = undoBuildSnapshot;
    undoBuildSnapshot = null;
    if (undoReplaced) tunes[undoReplaced.key] = undoReplaced.config;
    undoReplaced = null;
    $('quickUndo').disabled = $('undoBuild').disabled = true;
    applyConfig(previous);
    $('libraryStatus').textContent = '已復原上次套用前的配置。';
}
function commitConfig() {
    if (!queuedSave || queuedSave === lastSave) return;
    try {
        localStorage.setItem(LS_KEY, queuedSave);
        lastSave = queuedSave;
        $('saveStatus').textContent = '已儲存';
    } catch (e) {
        $('saveStatus').textContent = '儲存失敗';
    }
}
window.addEventListener('pagehide', commitConfig);

function saveConfig(config) {
    tunes[config.selectedPreset] = config;
    const snapshot = JSON.stringify({ ...config, tunes });
    if (snapshot === queuedSave) {
        if (snapshot === lastSave) $('saveStatus').textContent = '已儲存';
        return;
    }
    queuedSave = snapshot;
    clearTimeout(saveTimer);
    if (snapshot === lastSave) {
        $('saveStatus').textContent = '已儲存';
        return;
    }
    $('saveStatus').textContent = '儲存中';
    saveTimer = setTimeout(commitConfig, 300);
}

function loadConfig() {
    try {
        const raw = localStorage.getItem(LS_KEY);
        if (!raw) return false;
        const saved = JSON.parse(raw), config = normalizeConfig(saved);
        if (!config) return false;
        lastSave = raw;
        for (const key of Object.keys(PRESETS)) {
            const tune = normalizeConfig(saved.tunes?.[key], true);
            if (tune?.selectedPreset === key) tunes[key] = tune;
        }
        applyConfig(config, { refresh: false });
        return true;
    } catch (e) { return false; }
}

function refreshBuildList(selected = '') {
    const list = $('savedBuild');
    list.replaceChildren(new Option('選擇配置', ''));
    savedBuilds.forEach(build => list.add(new Option(build.name, build.name)));
    list.value = selected;
    renderBuildComparison();
    updateCompareOverlay();
}

function loadBuildLibrary() {
    try {
        const library = JSON.parse(localStorage.getItem(LIBRARY_KEY));
        if (library?.version === CONFIG_VERSION && Array.isArray(library.builds)) {
            savedBuilds = library.builds.flatMap(entry => {
                const config = normalizeConfig(entry?.config, true);
                const name = typeof entry?.name === 'string' ? entry.name.trim() : '';
                return config && name && name.length <= 60 ? [{ name, config }] : [];
            });
        }
    } catch (error) {
        $('libraryStatus').textContent = '無法讀取本機配置清單。';
    }
    refreshBuildList();
}

function saveNamedBuild() {
    const name = $('buildName').value.trim();
    const status = $('libraryStatus');
    const config = currentValidConfig();
    if (!name) { status.textContent = '請先輸入新配置名稱。'; return; }
    if (!config) { status.textContent = '請先修正標示欄位。'; return; }
    if (savedBuilds.some(build => build.name === name)) {
        status.textContent = '這個名稱已存在，請換一個名稱。'; return;
    }
    const next = [...savedBuilds, { name, config }];
    try { localStorage.setItem(LIBRARY_KEY, JSON.stringify({ version: CONFIG_VERSION, builds: next })); }
    catch (error) { status.textContent = '無法寫入本機配置清單。'; return; }
    savedBuilds = next;
    $('buildName').value = '';
    refreshBuildList(name);
    status.textContent = `已儲存「${name}」。`;
}

function loadNamedBuild() {
    const build = savedBuilds.find(entry => entry.name === $('savedBuild').value);
    if (!build) return;
    applyConfig(build.config, { recordUndo: true });
    $('buildName').value = `${build.name.slice(0, 56)} 副本`;
    $('libraryStatus').textContent = `已載入「${build.name}」，目前可以另存為副本。`;
}

function currentValidConfig() {
    if (currentKit()?.adjustable && fieldError($('armValue'))) return null;
    return normalizeConfig(getConfig(), true);
}

function comparisonValues(config) {
    const diameter = Number(config.propDiameter === 'auto' ? config.sizeType : config.propDiameter);
    const load = estimateLoad({ ...readLoadInputs(config), ratio: Number(config.loadPercent) / 100 });
    const flight = estimateEndurance(config);
    const kit = kitOf(PRESETS[config.selectedPreset].model);
    const geometry = kit && kitLayout(kit, Number(config.armLength), diameter);
    return [
        `${diameter} 吋 × ${config.propPitch} 螺距 × ${config.bladeCount} 葉${config.propGuard ? '，防撞框' : ''}${hasGps(config) ? '，GPS' : ''}`,
        geometry ? `${geometry.armMm} mm${kit.adjustable ? '' : '（固定）'}` : '固定模型',
        geometry ? `${geometry.clearanceMm.toFixed(1)} mm${geometry.clearanceMm <= 0 ? '（干涉）' : ''}` : '未校準',
        `${config.loadPercent}% · ${load.current.toFixed(1)} A`,
        load.inRange ? `${(load.power * 4).toFixed(0)} W` : '超出估算範圍',
        load.inRange ? `${(load.thrust * 4 / totalWeight(config)).toFixed(2)}:1` : '超出估算範圍',
        flightMinutes(flight.cruise),
        flightMinutes(flight.normal)
    ];
}

function renderBuildComparison() {
    const changes = $('lastChange');
    changes.hidden = true;
    if (undoBuildSnapshot) {
        const current = currentValidConfig();
        if (current) {
            const before = comparisonValues(undoBuildSnapshot);
            const after = comparisonValues(current);
            const labels = ['槳', '機臂', '槳尖間距', '工況電流', '總功率', '推重比', '巡航續航', '一般飛行續航'];
            const differences = labels.flatMap((label, i) =>
                before[i] === after[i] ? [] : [`${label} ${before[i]} → ${after[i]}`]);
            changes.textContent = differences.length ? '上次套用前後 · ' + differences.join('／') : '目前與上次套用前的比較數值相同。';
            changes.hidden = false;
        }
    }
    const build = savedBuilds.find(entry => entry.name === $('savedBuild').value);
    $('loadBuild').disabled = !build;
    const current = build ? currentValidConfig() : null;
    $('compareOverlay').disabled = !current || current.selectedPreset !== build.config.selectedPreset;
    $('buildComparison').hidden = !current;
    if (!current) return;
    const savedValues = comparisonValues(build.config);
    const currentValues = comparisonValues(current);
    $('comparisonName').textContent = build.name;
    const tbody = $('comparisonRows');
    tbody.replaceChildren();
    ['螺旋槳', '機臂長度', '槳尖間距', '工況總電流', '估算總功率', '估算推重比', '平穩巡航續航', '一般飛行續航'].forEach((label, index) => {
        const row = tbody.insertRow();
        const heading = document.createElement('th');
        heading.scope = 'row'; heading.textContent = label;
        row.append(heading);
        row.insertCell().textContent = savedValues[index];
        const currentCell = row.insertCell();
        currentCell.textContent = currentValues[index];
        currentCell.classList.toggle('changed', savedValues[index] !== currentValues[index]);
    });
}

function downloadBuildFile(blob, filename) {
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 30000);
}

function exportBuild() {
    const config = currentValidConfig();
    const status = $('libraryStatus');
    if (!config) { status.textContent = '請先修正標示欄位。'; return; }
    const payload = JSON.stringify({ format: 'RotorConfig', config }, null, 2);
    downloadBuildFile(new Blob([payload], { type: 'application/json' }), 'rotorconfig-config.json');
    status.textContent = '已準備匯出目前配置。';
}

function parseBuildFile(text) {
    const payload = JSON.parse(text);
    return ['RotorConfig', 'FPV Checker'].includes(payload?.format) ? normalizeConfig(payload.config, true) : null;
}

let importRequest = 0;
async function importBuildFile(input) {
    const file = input.files[0];
    input.value = '';
    if (!file) return;
    const request = ++importRequest;
    const status = $('libraryStatus');
    try {
        if (file.size > 65536) throw new Error('oversized configuration');
        const config = parseBuildFile(await file.text());
        if (request !== importRequest) return;
        if (!config) throw new Error('invalid configuration');
        applyConfig(config, { recordUndo: true });
        status.textContent = '已匯入並套用配置。可另存為新配置。';
    } catch (error) {
        if (request === importRequest) status.textContent = '無法匯入此檔案。請使用 RotorConfig 匯出的 JSON，並確認欄位與版本有效。';
    }
}

// ===== MOTOR LIBRARY =====
const currentMotor = () => matchedMotor($('customKV').value, $('motorAmps').value);
const motorTitle = m => `${m.name}，${m.kv}KV`;
const motorCells = m => m.minS === m.maxS ? `${m.maxS}S` : `${m.minS}–${m.maxS}S`;

// Why a motor does not suit the frame or battery now selected; empty when it does.
function motorMismatch(m, cells) {
    const frame = kitOf(PRESETS[selectedPreset]?.model || '')?.mount, notes = [];
    if (frame && frame !== m.mount) notes.push(`孔距 ${m.mount} mm，機架是 ${frame} mm，鎖不上`);
    if (cells < m.minS || cells > m.maxS) notes.push(`原廠標示 ${motorCells(m)}，目前用 ${cells}S`);
    return notes.join('；');
}

function renderMotorList() {
    const cells = Number($('batS').value), active = currentMotor();
    const frame = kitOf(PRESETS[selectedPreset]?.model || '')?.mount;
    // Groups that suit the current frame, then the current battery, come first.
    const misfit = m => (frame && frame !== m.mount ? 2 : 0) + (cells < m.minS || cells > m.maxS ? 1 : 0);
    const rank = cat => Math.min(...MOTOR_DB.filter(m => m.cat === cat).map(misfit));
    let html = '', lastCat = '';
    [...MOTOR_DB].sort((a, b) => rank(a.cat) - rank(b.cat)).forEach(m => {
        const i = MOTOR_DB.indexOf(m);
        if (m.cat !== lastCat) { html += `<div class="motor-cat">${m.cat}</div>`; lastCat = m.cat; }
        const issue = motorMismatch(m, cells);
        html += `<div role="listitem"><button type="button" class="motor-row"${m === active ? ' aria-current="true"' : ''} onclick="applyMotor(${i})"><span>${m.name}`
            + `<span class="ms">${m.kv}KV · 峰值 ${m.mA}A · ${motorCells(m)}</span>${issue ? `<span class="ms issue">${issue}</span>` : ''}</span>`
            + `<span class="apply">${m === active ? '使用中' : '套用'}</span></button></div>`;
    });
    $('motorList').innerHTML = html;
}
function renderMotorChoice() {
    const m = currentMotor();
    $('motorLibBtn').textContent = m ? motorTitle(m) : '從真實馬達挑選';
    $('motorInfo').textContent = m ? `定子 ${m.stator.join(' × ')} mm，外徑 ${m.size[0]} mm，全高 ${m.size[1]} mm${m.weight ? `，${m.weight}` : ''}。`
        : '目前是通用外觀。選一顆真實馬達，3D 會換成它的尺寸和造型。';
    $('motorSource').hidden = !m;
    if (m) $('motorSource').href = m.url;
    const issue = m ? motorMismatch(m, Number($('batS').value)) : '';
    $('motorIssue').hidden = !issue;
    $('motorIssue').textContent = issue && `${issue}。`;
}
function showMotorDB(force) {
    const open = typeof force === 'boolean' ? force : !$('motorList').classList.contains('open');
    if (open) renderMotorList();
    $('motorList').classList.toggle('open', open);
    $('motorLibBtn').setAttribute('aria-expanded', open);
}
function hideMotorDB() { showMotorDB(false); }
document.addEventListener('keydown', e => { if (e.key === 'Escape') hideMotorDB(); });

function applyMotor(i) {
    const m = MOTOR_DB[i];
    rememberCurrentConfig();
    selectedBench = null;
    setEl('customKV', m.kv);  setEl('kvSlider', m.kv);
    setEl('motorAmps', m.mA); setEl('motorAmpsSlider', m.mA);
    hideMotorDB();
    $('motorLibBtn').focus();
    updateSimulation();
    repaintAllSliders();
}

const BENCH_REFERENCES = {
    2400: { size: 5.5, pitch: 4, cells: 4, kv: 2400, peak: 44, voltage: 16.8, current: 39.8, thrust: 1620, prop: 'HQ 5.5×4' },
    1700: { size: 5.5, pitch: 4, cells: 6, kv: 1700, peak: 36, voltage: 25.2, current: 31.8, thrust: 1850, prop: 'HQ 5.5×4' },
    1900: { size: 5, pitch: 5, cells: 6, kv: 1900, peak: 46, voltage: 25.2, current: 45.8, thrust: 1990, prop: 'DALPROP Cyclone 5050' }
};
let selectedBench = null;

function matchedBench(config) {
    const sample = typeof config.benchId === 'string' && Object.hasOwn(BENCH_REFERENCES, config.benchId)
        ? BENCH_REFERENCES[config.benchId] : null;
    const diameter = Number(config.propDiameter === 'auto' ? config.sizeType : config.propDiameter);
    return sample && sample.kv === Number(config.customKV) && sample.cells === Number(config.batS)
        && sample.size === diameter && sample.pitch === Number(config.propPitch)
        && Number(config.bladeCount) === 3 && Number(config.motorAmps) === sample.peak ? sample : null;
}

function applyBenchReference() {
    const benchId = $('benchChoice').value;
    const sample = BENCH_REFERENCES[benchId];
    if (!sample) return;
    const config = currentValidConfig() || { ...presetFields(PRESETS.freestyle4s), selectedPreset: 'freestyle4s' };
    applyConfig({ ...config, benchId, batS: String(sample.cells), customKV: sample.kv, motorAmps: sample.peak,
        propDiameter: String(sample.size), propPitch: sample.pitch.toFixed(1), bladeCount: 3 }, { recordUndo: true });
}

// ===== THREE.JS SCENE (monochrome, cobalt rim) =====
let has3D = false;
const THREE_ASSETS = 'vendor/three-r146/';
const dependencyLoads = new Map();
const QUALITY = {
    low: { pixelRatio: 1, shadowSize: 0, blurSamples: 0 },
    standard: { pixelRatio: 1.5, shadowSize: 1024, blurSamples: 8 },
    high: { pixelRatio: 2, shadowSize: 2048, blurSamples: 25 }
};
let viewerStartup = null;
let qualityRevision = 0;
let keyLight;
let viewerVisible = true;
let contextLost = false;
let flightRunning = false;   // the test flight has borrowed the renderer and the aircraft
let renderRequest = 0;
let frameWindow = 0;
let frameCount = 0;
const performanceReadings = { analysis: null, firstModel: null, modelStart: null, model: null, fps: null };
const modelHistory = [];
let dragSample = null;
let dragFps = null;

function beginDragSample(target) {
    if (renderer && canRender(document.hidden, viewerVisible, contextLost)) {
        dragSample = { start: performance.now(), frames: 0, field: target.id };
    }
}

function finishDragSample() {
    if (!dragSample) return;
    const duration = performance.now() - dragSample.start;
    if (duration >= 150 && dragSample.frames > 0) dragFps = dragSample.frames * 1000 / duration;
    const deferred = dragSample.field === 'motorAmpsSlider' || dragSample.field === 'capSlider';
    dragSample = null;
    if (deferred) scheduleSimulation();
    showPerformanceReadings();
}

function noteModelFrame(now, memory) {
    const data = performanceReadings;
    data.firstModel ??= now;
    data.model = now - data.modelStart;
    data.modelStart = null;
    modelHistory.push({ asset: loadedModelAsset, duration: data.model,
        geometries: memory.geometries, textures: memory.textures });
    if (modelHistory.length > 5) modelHistory.shift();
}

function loadThreeScript(path) {
    if (dependencyLoads.has(path)) return dependencyLoads.get(path);
    const task = new Promise((resolve, reject) => {
        const script = document.createElement('script');
        script.src = THREE_ASSETS + path;
        const timeout = setTimeout(() => finish(new Error(`Timed out loading ${path}`)), 12000);
        function finish(error) {
            clearTimeout(timeout);
            script.onload = script.onerror = null;
            script.remove();
            if (error) reject(error);
            else resolve();
        }
        script.onload = () => finish();
        script.onerror = () => finish(new Error(`Could not load ${path}`));
        document.head.append(script);
    });
    dependencyLoads.set(path, task);
    task.catch(() => { if (dependencyLoads.get(path) === task) dependencyLoads.delete(path); });
    return task;
}

function startViewer() {
    if (renderer || viewerStartup) return viewerStartup;
    const state = $('viewerState');
    state.classList.remove('hidden');
    state.innerHTML = '<div><b>正在準備 3D</b>可先調整配置與查看分析。</div>';
    viewerStartup = (async () => {
        await loadThreeScript('build/three.min.js');
        await loadThreeScript('examples/js/controls/OrbitControls.js');
        has3D = typeof THREE !== 'undefined' && typeof THREE.OrbitControls === 'function';
        if (!has3D) throw new Error('Three.js or OrbitControls unavailable');
        init3D();
    })().catch(error => {
        console.error('3D initialization failed:', error);
        renderer?.domElement.remove();
        renderer?.dispose();
        renderer = scene = null;
        has3D = false;
        $('viewerQuality').disabled = true;
        state.innerHTML = '<div><b>3D 無法啟動</b>配置分析仍可使用。<br><button type="button" onclick="startViewer()">重試 3D</button></div>';
    }).finally(() => { viewerStartup = null; });
    return viewerStartup;
}
let scene, camera, renderer, controls, droneGroup, composer;
let motorMeshes = [], fcMesh, batMesh, propGroups = [];
let rotorMounts = [], propGeometryKey = null, rotorOverlay = null;
let bodyParts = [], selectedPart = null, partOutline = null;
let buildBatteryGroup = null, batteryGroup = null, batteryGeometryKey = null;
let moveProceduralArms = null;
let metalTexture = null;
let viewerMode = 'showcase';
let viewHintTimer;
let particles = [], frame = 0;
let altScoreGlobal = 0, currentDroneY = 0, propAngle = 0, rpmGlobal = 0;
let builtConfig = { size: null, bladeCount: null, propDiameter: null };

const COL = { motor: 0xa6adb7, fc: 0x5b7fff, bat: 0x88909c, prop: 0xcfd4dc, bad: 0xe5484d };

// ===== DRONE MODEL =====
let modelLoaded = null;      // cached THREE.Scene root from GLB
let currentModelPath = 'procedural:freestyle5';
const modelCache = new Map();
const MODEL_CACHE_LIMIT = 3;
let requestedModelAsset = null;
let loadedModelAsset = null;
let modelLoadPending = false;
const isLocalPage = location.protocol === 'file:';
let modelRequest = 0;

// Component buckets: filled during buildDrone() from node names
let motorNodes = [], fcNodes = [], batNodes = [], propNodes = [];

// Prefer explicit glTF extras.dronRole. Older CAD exports retain their original names.
const COMPONENT_NAMES = {
    motor: /(?:^|[ _])MOTOR(?:[-_ ]|$)/i,
    prop: /FANL?|PROP|BLADE/i,
    spinner: /SPINNER/i,
    fc: /(?:^|[ _])FC(?:[-_ ]|$)|FLIGHT/i,
    esc: /(?:^|[ _])ESC(?:[-_ ]|$)/i,
    bat: /BETTARY|BATTERY|STRAPS/i,
    camera: /CAMERA|FPV_CAM/i,
    frame: /ARMFRAME|(?:^|[ _])(?:BASE|FRAME|BODY|ARM)(?:[-_ ]|$)/i
};

function componentRole(node) {
    const explicit = node.userData?.dronRole;
    if (Object.hasOwn(COMPONENT_NAMES, explicit)) return explicit;
    return Object.keys(COMPONENT_NAMES).find(key => COMPONENT_NAMES[key].test(node.name || ''));
}

function modelAssetPath(path, quality) {
    return path.startsWith('procedural:') ? path : `${quality === 'high' ? 'models-full' : 'models-preview'}/${path}`;
}

function localModelPackage(asset) {
    return `models-local/${asset.replace(/^models-full\//, '')}.js`;
}

function loadLocalModelBytes(path) {
    // Classic scripts can load sibling assets when file:// blocks fetch or XHR.
    return new Promise((resolve, reject) => {
        const script = document.createElement('script');
        script.src = localModelPackage(path);
        script.onload = () => {
            const packedModel = script.packedModel;
            delete script.packedModel;
            script.remove();
            if (typeof packedModel === 'string') resolve(packedModel);
            else reject(new Error(`Invalid local model package: ${path}`));
        };
        script.onerror = () => {
            script.remove();
            reject(new Error(`Missing local model package: ${path}`));
        };
        document.head.append(script);
    }).then(packedModel => {
        const compressed = Uint8Array.fromBase64
            ? Uint8Array.fromBase64(packedModel)
            : Uint8Array.from(atob(packedModel), byte => byte.charCodeAt(0));
        const bytes = new Blob([compressed]).stream().pipeThrough(new DecompressionStream('gzip'));
        return new Response(bytes).arrayBuffer();
    });
}

function loadModel(path) {
    if (modelCache.has(path)) {
        const cached = modelCache.get(path);
        modelCache.delete(path);
        modelCache.set(path, cached);
        return cached;
    }
    const pending = Promise.all(['examples/js/loaders/GLTFLoader.js', 'examples/js/loaders/DRACOLoader.js', 'draco-source.js']
        .map(loadThreeScript)).then(() => new Promise((resolve, reject) => {
        const decoderURL = URL.createObjectURL(new Blob([window.DRON_DRACO_DECODER], { type: 'text/javascript' }));
        const manager = new THREE.LoadingManager();
        manager.setURLModifier(url => url === 'draco_decoder.js' ? decoderURL : url);
        const draco = new THREE.DRACOLoader(manager).setDecoderConfig({ type: 'js' });
        const loader = new THREE.GLTFLoader().setDRACOLoader(draco);
        const cleanup = () => { draco.dispose(); URL.revokeObjectURL(decoderURL); };
        const onLoad = gltf => { cleanup(); resolve(gltf.scene); };
        const onError = error => { cleanup(); reject(error); };
        if (isLocalPage) {
            loadLocalModelBytes(path)
                .then(bytes => loader.parse(bytes, '', onLoad, onError))
                .catch(onError);
        } else {
            loader.load(path, onLoad, undefined, onError);
        }
    }));
    modelCache.set(path, pending);
    pending.catch(() => {
        if (modelCache.get(path) === pending) modelCache.delete(path);
    });
    return pending;
}

function trimModelCache() {
    for (const [asset, pending] of modelCache) {
        if (modelCache.size <= MODEL_CACHE_LIMIT) break;
        if (asset === loadedModelAsset || asset === requestedModelAsset || (kitParts && asset === kitAsset(currentModelPath))) continue;
        modelCache.delete(asset);
        pending.then(root => {
            if (root === modelLoaded || [...modelCache.values()].includes(pending)) return;
            const textures = new Set();
            root.traverse(node => {
                if (!node.isMesh) return;
                const materials = Array.isArray(node.material) ? node.material : [node.material];
                materials.forEach(material => Object.values(material).forEach(value => {
                    if (value?.isTexture) textures.add(value);
                }));
            });
            disposeGroup(root);
            textures.forEach(texture => { texture.dispose(); texture.image?.close?.(); });
        }).catch(() => {});
    }
}

function switchModel(path) {
    const asset = modelAssetPath(path, $('viewerQuality').value);
    if (asset === requestedModelAsset && (modelLoadPending || (modelLoaded && droneGroup))) return;
    const request = ++modelRequest;
    requestedModelAsset = asset;
    loadedModelAsset = null;
    modelLoadPending = false;
    performanceReadings.modelStart = performance.now();
    currentModelPath = path;
    modelLoaded = null;
    builtConfig = { size: null, bladeCount: null, propDiameter: null };
    if (droneGroup) { disposeGroup(droneGroup); scene.remove(droneGroup); droneGroup = null; }
    rotorMounts = []; propGroups = []; rotorOverlay = null;
    clearInspection();
    updateViewerTools();
    const vs = $('viewerState');
    // Self-built quads keep their geometry checks available while their parts load.
    const kit = kitOf(path);
    const label = kit ? kit.label : path;
    kitParts = null;
    if (kit) modelLoaded = 'procedural';
    modelLoadPending = true;
    vs.classList.remove('hidden');
    vs.innerHTML = '<div><b>正在載入模型</b>' + label + '</div>';
    const fallback = asset.startsWith('models-preview/') ? modelAssetPath(path, 'high') : null;
    let source = asset;
    loadModel(kit ? kitAsset(path) : asset).catch(error => {
        if (!fallback || request !== modelRequest) throw error;
        source = fallback;
        return loadModel(fallback);
    }).then(root => {
        if (request !== modelRequest) return;
        modelLoadPending = false;
        loadedModelAsset = source;
        if (kit) kitParts = root;
        else modelLoaded = root;
        updateSimulation();
        vs.classList.add('hidden');
        trimModelCache();
    }).catch(err => {
        if (request !== modelRequest) return;
        modelLoadPending = false;
        console.error('GLB load failed:', err);
        if (!kit) modelLoaded = null;
        vs.innerHTML = '<div><b>模型無法載入</b>' + label + ' · 配置分析仍可使用。<br><button type="button" onclick="retryModel()">重試模型</button></div>';
    });
}

function retryModel() { if (scene) switchModel(currentModelPath); }

// Legacy stub (unused by GLB path but may still be referenced somewhere)
// Twisted propeller blade. Span runs along +X, chord along Z, lift along Y —
// so the blade lies IN the rotor disc, with the geometric pitch angle at each
// radius taken from the real prop formula  theta(r) = atan(pitch / 2*pi*r).
// Root stations are steeply pitched, tip stations shallow, like a real prop.
function createTwistedBladeGeo(hubR, tipR, chordMax, pitchIn, direction) {
    const N = 28;
    const positions = [], indices = [];
    for (let i = 0; i <= N; i++) {
        const t = i / N;                                  // 0 root → 1 tip
        const x = hubR + t * (tipR - hubR);
        // planform: slim at the root, widest around 60% span, rounded bullnose tip
        const c = chordMax * (0.16 + 0.84 * Math.pow(Math.sin(Math.PI * Math.pow(t, 0.80)), 0.65));
        const sweep = -0.20 * t * t;
        // geometric pitch angle at this radius (clamped so the root doesn't blow up)
        const th = Math.min(1.0, Math.atan(pitchIn / (2 * Math.PI * Math.max(0.3, x))));
        const sinT = Math.sin(th), cosT = Math.cos(th);
        // Angular offsets preserve the specified swept diameter, including at the tip.
        for (const chordOffset of [c * 0.40, -c * 0.60]) {
            const angle = direction * (sweep + chordOffset * cosT / x);
            positions.push(x * Math.cos(angle), chordOffset * sinT, x * Math.sin(angle));
        }
    }
    for (let i = 0; i < N; i++) {
        const a = i * 2, b = (i + 1) * 2;
        indices.push(a, a + 1, b, a + 1, b + 1, b);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    g.setIndex(indices);
    g.computeVertexNormals();
    return g;
}

// pitchIn = the prop's pitch in inches (e.g. 4.0 for a 5x4.0). Drives real blade twist.
function createPropeller(nBlades, radius, pitchIn, direction, shaftRadius) {
    const group = new THREE.Group();
    const pIn   = (typeof pitchIn === 'number' && pitchIn > 0) ? pitchIn : 4.0;
    const hubR  = shaftRadius * 0.53;
    const chord = radius * 0.29;
    const thick = hubR * 0.24;
    // Injection-moulded polycarbonate: slightly translucent body under a glossy skin
    const bladeMat = new THREE.MeshPhysicalMaterial({
        color: 0x526e80, transparent: true, opacity: 0.94, depthWrite: false,
        side: THREE.DoubleSide, roughness: 0.25, metalness: 0.05,
        // Injection-moulded polycarbonate: a glass-like skin over a slightly
        // translucent body. This was softened earlier to hide specular aliasing
        // on the thin twisted blades — that was really the missing MSAA on the
        // composer's render target, which is fixed, so the gloss can come back.
        clearcoat: 0.9, clearcoatRoughness: 0.12
    });
    bladeMat.envMapIntensity = 0.85;   // catches a highlight as it sweeps
    const geo = createTwistedBladeGeo(hubR, radius, chord, pIn, direction);
    for (let i = 0; i < nBlades; i++) {
        const m = new THREE.Mesh(i === 0 ? geo : geo.clone(), bladeMat.clone());
        m.rotation.y = (i / nBlades) * Math.PI * 2;   // blades sweep around the disc
        m.castShadow = true;
        group.add(m);
    }
    // Hub the blades splay from
    const hub = new THREE.Mesh(
        new THREE.CylinderGeometry(hubR * 1.12, hubR * 1.25, thick * 1.9, 24),
        new THREE.MeshStandardMaterial({ color: 0x354958, metalness: 0.23, roughness: 0.38 })
    );
    group.add(hub);
    // Prop nut (hex, anodised red)
    const nut = new THREE.Mesh(
        new THREE.CylinderGeometry(hubR * 0.62, hubR * 0.72, thick * 1.7, 6),
        new THREE.MeshStandardMaterial({ color: 0x77899d, metalness: 0.72, roughness: 0.28 })
    );
    nut.position.y = thick * 1.8;
    group.add(nut);
    return group;
}

function disposeMesh(mesh) {
    if (!mesh) return;
    if (mesh.geometry) mesh.geometry.dispose();
    if (mesh.material) {
        if (Array.isArray(mesh.material)) mesh.material.forEach(m => m.dispose());
        else mesh.material.dispose();
    }
}
function disposeGroup(group) { if (group) group.traverse(c => { if (c.isMesh || c.isLine) disposeMesh(c); }); }

function initViewerQualityPreference() {
    const select = $('viewerQuality');
    select.value = matchMedia('(max-width: 700px)').matches ? 'low' : 'standard';
    try {
        const saved = localStorage.getItem('fpv_viewer_quality');
        if (Object.hasOwn(QUALITY, saved)) select.value = saved;
    } catch (error) { /* Use the responsive default when storage is unavailable. */ }
}

function changeViewerQuality() {
    try { localStorage.setItem('fpv_viewer_quality', $('viewerQuality').value); }
    catch (error) { /* The setting still applies for this page. */ }
    applyViewerQuality();
    if (scene) { switchModel(currentModelPath); updateSimulation(); }
}

function releaseComposer() {
    if (!composer) return;
    composer.passes.forEach(pass => pass.dispose?.());
    if (composer.dispose) composer.dispose();
    else {
        composer.renderTarget1?.dispose();
        composer.renderTarget2?.dispose();
        composer.copyPass?.material?.dispose();
        composer.copyPass?.fsQuad?.dispose();
    }
    composer = null;
}

async function applyViewerQuality() {
    if (!renderer) return;
    const revision = ++qualityRevision;
    const mode = $('viewerQuality').value;
    const settings = QUALITY[mode] || QUALITY.standard;
    releaseComposer();
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, settings.pixelRatio));
    renderer.shadowMap.enabled = settings.shadowSize > 0;
    keyLight.castShadow = renderer.shadowMap.enabled;
    if (settings.shadowSize !== keyLight.shadow.mapSize.x) {
        keyLight.shadow.map?.dispose();
        keyLight.shadow.mapPass?.dispose();
        keyLight.shadow.map = keyLight.shadow.mapPass = null;
        if (settings.shadowSize) keyLight.shadow.mapSize.set(settings.shadowSize, settings.shadowSize);
    }
    keyLight.shadow.blurSamples = settings.blurSamples;
    onResize();
    resetFrameSample();
    if (mode !== 'high') { showPerformanceReadings(); return; }

    try {
        for (const file of ['shaders/CopyShader.js', 'shaders/LuminosityHighPassShader.js',
            'postprocessing/EffectComposer.js', 'postprocessing/RenderPass.js', 'postprocessing/ShaderPass.js',
            'postprocessing/MaskPass.js', 'postprocessing/UnrealBloomPass.js']) {
            await loadThreeScript(`examples/js/${file}`);
        }
        if (revision !== qualityRevision || !renderer) return;
        const viewer = $('viewer');
        const target = new THREE.WebGLRenderTarget(viewer.clientWidth, viewer.clientHeight, {
            encoding: THREE.sRGBEncoding, samples: 4
        });
        composer = new THREE.EffectComposer(renderer, target);
        composer.addPass(new THREE.RenderPass(scene, camera));
        composer.addPass(new THREE.UnrealBloomPass(new THREE.Vector2(viewer.clientWidth, viewer.clientHeight), 0.42, 0.75, 0.92));
        composer.setPixelRatio(renderer.getPixelRatio());
        onResize();
        resetFrameSample();
    } catch (error) {
        if (revision !== qualityRevision) return;
        console.error('High quality effects failed:', error);
        $('viewerQuality').value = 'standard';
        applyViewerQuality();
        if (scene) { switchModel(currentModelPath); updateSimulation(); }
        $('perfStatus').textContent = '高畫質效果無法載入，已切回標準畫質。';
    }
}

function init3D() {
    const c = $('viewer');
    scene = new THREE.Scene();
    scene.fog = new THREE.FogExp2(0x302a43, 0.014);
    camera = new THREE.PerspectiveCamera(45, Math.max(1, c.clientWidth) / Math.max(1, c.clientHeight), 0.1, 1000);
    camera.position.set(0, 15, 22);
    renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setClearColor(0x000000, 0);
    renderer.setSize(c.clientWidth, c.clientHeight);
    // Filmic highlight rolloff + correct colour pipeline
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 0.95;
    renderer.outputEncoding = THREE.sRGBEncoding;
    // Soft contact shadows (castShadow was set everywhere but never switched on)
    renderer.shadowMap.enabled = true;
    // VSM instead of PCFSoft: PCFSoft's blur width is fixed by shadow-map texel
    // size, so `shadow.radius` does nothing and the penumbra can't be widened.
    // VSM blurs the shadow map itself, giving a real, dial-able soft edge.
    renderer.shadowMap.type = THREE.VSMShadowMap;
    c.insertBefore(renderer.domElement, c.firstChild);
    let pointerOrigin;
    renderer.domElement.addEventListener('pointerdown', event => { pointerOrigin = [event.clientX, event.clientY]; });
    renderer.domElement.addEventListener('pointerup', event => {
        if (pointerOrigin && Math.hypot(event.clientX - pointerOrigin[0], event.clientY - pointerOrigin[1]) < 5) inspectMesh(event);
        pointerOrigin = null;
    });
    controls = new THREE.OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;

    // ===== Environment map — metal has nothing to reflect without this =====
    // A DARK studio: emissive softboxes in a near-black room. Gives every
    // metalness>0 surface real specular highlights without lifting the whole
    // scene the way a white room (RoomEnvironment) would on a dark UI.
    {
        const envScene = new THREE.Scene();
        const boxGeo = new THREE.BoxGeometry();
        boxGeo.deleteAttribute('uv');
        const shell = new THREE.Mesh(boxGeo, new THREE.MeshStandardMaterial({
            side: THREE.BackSide, color: 0x0b0c10, roughness: 1, metalness: 0
        }));
        shell.scale.set(26, 15, 26);
        envScene.add(shell);
        const panel = (hex, inten, pos, scl) => {
            const m = new THREE.Mesh(boxGeo, new THREE.MeshStandardMaterial({
                color: 0x000000, emissive: new THREE.Color(hex),
                emissiveIntensity: inten, roughness: 1, metalness: 0
            }));
            m.position.set(pos[0], pos[1], pos[2]);
            m.scale.set(scl[0], scl[1], scl[2]);
            envScene.add(m);
        };
        panel(0xffffff, 1.3, [ 2,  7,  5], [16, 0.2, 13]); // key softbox — bigger + dimmer
                                                          // = wider, softer specular
        panel(0xacb0ba, 0.6, [-9,  3, -6], [0.2, 7, 10]);  // fill, near-neutral
        panel(0xffc890, 0.5, [ 8, -3,  2], [0.2, 4,  8]);  // warm bounce from below
        panel(0xdfe6ff, 0.35,[ 0,  9, -4], [12, 0.2, 4]);  // soft top strip
        const pmrem = new THREE.PMREMGenerator(renderer);
        pmrem.compileEquirectangularShader();
        // 2nd arg is the blur sigma — more blur = softer reflections/highlights
        scene.environment = pmrem.fromScene(envScene, 0.14).texture;
        pmrem.dispose();
        envScene.traverse(o => { if (o.isMesh) { o.geometry.dispose(); o.material.dispose(); } });
    }

    // Neutral fill and a broad, off-axis key keep the carbon weave visible.
    scene.add(new THREE.HemisphereLight(0xe6edf7, 0x343b46, 0.38));
    scene.add(new THREE.AmbientLight(0xffffff, 0.09));
    const spot = new THREE.SpotLight(0xfff6e8, 1.85, 46, Math.PI * 0.20, 0.75, 1.4);
    keyLight = spot;
    spot.position.set(9, 21, 7);
    spot.target.position.set(0, 2, 0);
    scene.add(spot.target);
    spot.castShadow = true;
    spot.shadow.mapSize.set(2048, 2048);
    spot.shadow.camera.near = 2;
    spot.shadow.camera.far  = 60;
    spot.shadow.focus = 1;
    spot.shadow.radius = 10;      // VSM penumbra — still soft, per the earlier pass
    spot.shadow.blurSamples = 25;
    spot.shadow.bias = 0;
    spot.shadow.normalBias = 0.02;
    scene.add(spot);

    // RIM — from behind and above, grazing the top edges. This is what actually
    // draws the bright outline that separates the body from the background.
    const rim = new THREE.DirectionalLight(0xdce8ff, 0.68);
    rim.position.set(-12, 9, -14);
    scene.add(rim);
    // Warm low kicker so the underside isn't dead black
    const kick = new THREE.DirectionalLight(0xffead6, 0.18);
    kick.position.set(-4, -8, 6);
    scene.add(kick);

    // Studio floor — a soft pool of light that fades to nothing at the edges.
    // Gives the drone somewhere to sit AND something for its shadow to land on
    // (a ShadowMaterial over a black background is invisible).
    {
        const cv = document.createElement('canvas');
        cv.width = cv.height = 512;
        const g2 = cv.getContext('2d');
        // three.js reads alphaMap from the GREEN CHANNEL, not alpha — so this has to
        // be an opaque black→white ramp. An alpha ramp leaves green at 255 the whole
        // way and the pool ends in a hard ring.
        g2.fillStyle = '#000'; g2.fillRect(0, 0, 512, 512);
        const grad = g2.createRadialGradient(256, 256, 0, 256, 256, 256);
        grad.addColorStop(0.00, 'rgb(216,216,216)');
        grad.addColorStop(0.30, 'rgb(150,150,150)');
        grad.addColorStop(0.62, 'rgb(58,58,58)');
        grad.addColorStop(0.86, 'rgb(12,12,12)');
        grad.addColorStop(1.00, 'rgb(0,0,0)');
        g2.fillStyle = grad; g2.fillRect(0, 0, 512, 512);
        const fadeTex = new THREE.CanvasTexture(cv);

        // Grid is painted INTO the floor texture rather than being a GridHelper.
        // As separate line geometry hovering 0.01 above the floor it registered as
        // an occluder in the AO pass and speckled the ground with grid noise.
        // IMPORTANT: no texture.repeat here. three.js keeps ONE shared uv transform
        // per material (taken from `map` first), so a repeat set on the grid would
        // also tile the alphaMap — the radial fade would repeat and every tile would
        // sample its own black rim, making the whole floor alpha 0 and invisible.
        // So the grid is drawn at final density into a single non-tiled texture.
        const GRID_CELLS = 26;
        const gv = document.createElement('canvas');
        gv.width = gv.height = 1024;
        const g3 = gv.getContext('2d');
        g3.fillStyle = '#2c3037'; g3.fillRect(0, 0, 1024, 1024);
        g3.strokeStyle = 'rgba(184,196,214,0.15)'; g3.lineWidth = 1.5;
        const step = 1024 / GRID_CELLS;
        for (let i = 0; i <= GRID_CELLS; i++) {
            const p = Math.round(i * step) + 0.5;
            g3.beginPath(); g3.moveTo(p, 0); g3.lineTo(p, 1024); g3.stroke();
            g3.beginPath(); g3.moveTo(0, p); g3.lineTo(1024, p); g3.stroke();
        }
        const gridTex = new THREE.CanvasTexture(gv);
        // MSAA does nothing for texture minification; thin grid lines seen at a
        // grazing angle alias badly without full anisotropic filtering.
        gridTex.anisotropy = renderer.capabilities.getMaxAnisotropy();
        gridTex.generateMipmaps = true;
        gridTex.minFilter = THREE.LinearMipmapLinearFilter;

        const floor = new THREE.Mesh(
            new THREE.CircleGeometry(26, 64),
            new THREE.MeshStandardMaterial({
                // Keep the floor darker than the surrounding graphite backdrop.
                color: 0x737373, roughness: 0.85, metalness: 0.0,
                map: gridTex, alphaMap: fadeTex, transparent: true, depthWrite: false
            })
        );
        floor.material.envMapIntensity = 0.32;
        floor.rotation.x = -Math.PI / 2;
        floor.position.y = -0.5;
        floor.receiveShadow = true;
        scene.add(floor);
    }
    $('viewerQuality').disabled = false;
    applyViewerQuality();
    renderer.domElement.addEventListener('webglcontextlost', event => {
        event.preventDefault();
        contextLost = true;
        $('viewerState').classList.remove('hidden');
        $('viewerState').innerHTML = '<div><b>3D 暫停</b>等待繪圖環境恢復，配置分析仍可使用。</div>';
        updateRenderingState();
        TestFlight.contextLost();
    });
    renderer.domElement.addEventListener('webglcontextrestored', () => {
        contextLost = false;
        if (droneGroup) $('viewerState').classList.add('hidden');
        else retryModel();
        updateRenderingState();
    });
    new ResizeObserver(onResize).observe(c);
    if (typeof IntersectionObserver === 'function') {
        new IntersectionObserver(([entry]) => {
            viewerVisible = entry.isIntersecting;
            updateRenderingState();
        }).observe(c);
    }
    updateRenderingState();

    switchModel(currentModelPath);
    updateSimulation();
}

function buildDrone(size) {
    clearInspection();
    bodyParts = [];
    buildBatteryGroup = batteryGroup = batteryGeometryKey = null;
    moveProceduralArms = null;
    if (droneGroup) { disposeGroup(droneGroup); scene.remove(droneGroup); }
    particles.forEach(p => { disposeMesh(p.mesh); scene.remove(p.mesh); });
    particles = [];
    motorNodes = []; fcNodes = []; batNodes = []; propNodes = [];
    propGroups = []; motorMeshes = [];
    rotorMounts = []; propGeometryKey = null; rotorOverlay = null;
    fcMesh = null; batMesh = null;

    if (modelLoaded === 'procedural' && kitParts) {
        buildProceduralDrone(size);   // sets the full builtConfig itself
        return;
    }

    if (!modelLoaded || modelLoaded === 'procedural') {
        droneGroup = null;
        // model not loaded yet; just mark builtConfig so needsRebuild logic doesn't loop
        builtConfig = { size, bladeCount, propDiameter: $('propDiameter').value };
        return;
    }

    // Deep clone cached scene + clone materials so paint changes don't leak
    const root = modelLoaded.clone(true);
    root.traverse(obj => {
        if (!obj.isMesh) return;
        let parent = obj;
        while (parent && !componentRole(parent)) parent = parent.parent;
        const role = parent && componentRole(parent);
        const matToClone = m => {
            const c = m.clone();
            c.userData.origColor = (m.color ? m.color.getHex() : 0xcccccc);
            if (m.emissive) c.userData.origEmissive = m.emissive.getHex();
            // CAD exports come in near-mirror (roughness ~0.07). Under an environment
            // map that renders as chrome, so floor the roughness and scale the
            // environment contribution by how metallic the surface actually is.
            if (c.roughness !== undefined) c.roughness = Math.max(role === 'frame' ? 0.48 : 0.28, c.roughness);
            const metal = c.metalness ?? 0;
            c.envMapIntensity = role === 'frame' ? 0.3 : role === 'bat' ? 0.18 : 0.2 + metal * 0.9;
            return c;
        };
        obj.material = Array.isArray(obj.material)
            ? obj.material.map(matToClone)
            : matToClone(obj.material);
        obj.castShadow = true; obj.receiveShadow = true;
    });

    droneGroup = new THREE.Group();
    droneGroup.add(root);
    scene.add(droneGroup);

    // SolidWorks native often exports Z-up — detect by bounding box aspect and rotate if needed
    root.updateMatrixWorld(true);
    let bbox = new THREE.Box3().setFromObject(root);
    let sz = new THREE.Vector3(); bbox.getSize(sz);
    if (sz.z > sz.x * 1.2 && sz.z > sz.y * 1.2) {
        root.rotation.x = -Math.PI / 2;
        root.updateMatrixWorld(true);
        bbox = new THREE.Box3().setFromObject(root);
        bbox.getSize(sz);
    }

    // Auto-scale: fit widest horizontal extent to a per-preset target
    const targetWidth = Number(size) * 1.6;
    const widest = Math.max(sz.x, sz.z) || 1;
    root.scale.multiplyScalar(targetWidth / widest);
    root.updateMatrixWorld(true);

    // Recompute bbox after scale, then centre horizontally and sit on grid (y = -0.5)
    bbox = new THREE.Box3().setFromObject(root);
    const ctr = new THREE.Vector3(); bbox.getCenter(ctr);
    root.position.x -= ctr.x;
    root.position.z -= ctr.z;
    root.position.y -= bbox.min.y + 0.5;
    root.updateMatrixWorld(true);

    // ===== Categorize nodes by name =====
    root.traverse(obj => {
        const role = componentRole(obj);
        if (!role) return;
        obj.userData.dronRole = role;
        if (role === 'motor') motorNodes.push(obj);
        else if (role === 'prop' || role === 'spinner') propNodes.push(obj);
        else if (role === 'fc' || role === 'esc') fcNodes.push(obj);
        else if (role === 'bat') batNodes.push(obj);
    });

    // Expose arrays as the paint targets expected by updateDroneColors
    motorMeshes = motorNodes;
    fcMesh      = fcNodes;
    batMesh     = batNodes;

    droneGroup.updateMatrixWorld(true);
    const componentBoxes = nodes => topLevelComponents(nodes)
        .map(node => new THREE.Box3().setFromObject(node)).filter(box => !box.isEmpty());
    const motorBoxes = componentBoxes(motorNodes);
    const fanBoxes = componentBoxes(propNodes.filter(node => node.userData.dronRole === 'prop'));
    const mounts = measureImportedRotors(motorBoxes, fanBoxes, PRESETS[selectedPreset]?.diameter);
    if (mounts.length) {
        propNodes.forEach(node => { node.visible = false; });
        propNodes = [];
        rotorMounts = mounts;
        const parts = new Map();
        root.traverse(node => {
            const role = node.userData.dronRole;
            const label = role === 'bat' ? '電池組' : role === 'camera' ? '相機'
                : role === 'frame' && !/ARM|FRAME/i.test(node.name) ? '機身板件' : null;
            if (label) parts.set(node, label);
        });
        bodyParts = topLevelComponents([...parts.keys()]).map(node => {
            const box = new THREE.Box3().setFromObject(node);
            return { name: parts.get(node), min: box.min, max: box.max, node };
        }).filter(part => part.min.x <= part.max.x);
    }

    const box = new THREE.Box3().setFromObject(droneGroup);
    bakeSkyOcclusion(root, box.min.y, box.max.y);

    builtConfig = { size, bladeCount, propDiameter: $('propDiameter').value };
}

function paintNode(node, bad) {
    if (!node) return;
    node.traverse(obj => {
        if (!obj.isMesh) return;
        const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
        mats.forEach(m => {
            if (!m.color) return;
            if (bad) {
                m.color.setHex(COL.bad);
                if (m.emissive) m.emissive.setHex(0x3a0d0f);
            } else {
                if (m.userData.origColor != null) m.color.setHex(m.userData.origColor);
                if (m.emissive && m.userData.origEmissive != null) m.emissive.setHex(m.userData.origEmissive);
                else if (m.emissive) m.emissive.setHex(0x000000);
            }
        });
    });
}

function updateDroneColors({ motorDanger, propDanger, escDanger, fcDanger, batDanger }) {
    // A chosen real motor keeps its own colours; its propeller carries the warning.
    motorNodes.forEach(n => paintNode(n, (motorDanger || propDanger) && !builtConfig.motor));
    fcNodes   .forEach(n => paintNode(n, escDanger   || fcDanger));
    batNodes  .forEach(n => paintNode(n, batDanger));
    propNodes .forEach(n => paintNode(n, motorDanger || propDanger));
}

// ===== PARTICLES — typed emitters anchored to world positions =====
// kind: 'smoke' | 'spark' | 'debris'
function emitParticle(kind, worldPos) {
    if (!scene) return;
    let geo, mat, vx, vy, vz, life;
    if (kind === 'smoke') {
        const s = 0.14 + Math.random() * 0.22;
        geo = new THREE.SphereGeometry(s, 6, 6);
        const shade = 0x1a1a1a + Math.floor(Math.random() * 0x303030);
        mat = new THREE.MeshBasicMaterial({ color: shade, transparent: true, opacity: 0.78 });
        vx = (Math.random()-.5) * 0.04;
        vy = 0.03 + Math.random() * 0.04;
        vz = (Math.random()-.5) * 0.04;
        life = 1.0;
    } else if (kind === 'spark') {
        const s = 0.05 + Math.random() * 0.06;
        geo = new THREE.BoxGeometry(s, s, s);
        const cols = [0xffbb33, 0xff7733, 0xffffff, 0xffdd66];
        mat = new THREE.MeshBasicMaterial({ color: cols[(Math.random()*cols.length)|0], transparent: true, opacity: 1 });
        vx = (Math.random()-.5) * 0.4;
        vy = Math.random() * 0.35;
        vz = (Math.random()-.5) * 0.4;
        life = 0.55;
    } else {
        const s = 0.12 + Math.random() * 0.14;
        geo = new THREE.BoxGeometry(s, s * 0.5, s);
        mat = new THREE.MeshBasicMaterial({ color: 0x2a2a2d, transparent: true, opacity: 1 });
        vx = (Math.random()-.5) * 0.25;
        vy = Math.random() * 0.25 + 0.05;
        vz = (Math.random()-.5) * 0.25;
        life = 0.9;
    }
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.copy(worldPos).add(new THREE.Vector3((Math.random()-.5)*0.4, (Math.random()-.5)*0.3, (Math.random()-.5)*0.4));
    scene.add(mesh);
    particles.push({
        mesh, vx, vy, vz, life,
        decay: kind === 'smoke' ? 0.012 : kind === 'spark' ? 0.045 : 0.02,
        gravity: kind === 'smoke' ? -0.0005 : kind === 'spark' ? 0.012 : 0.011,
        grow: kind === 'smoke' ? 0.015 : 0,
        spin: kind === 'debris' ? 0.14 : (kind === 'spark' ? 0.3 : 0),
    });
}
function emitSmoke(worldPos, n = 1)  { for (let i = 0; i < n; i++) emitParticle('smoke', worldPos); }
function emitSparks(worldPos, n = 1) { for (let i = 0; i < n; i++) emitParticle('spark', worldPos); }
function emitDebris(worldPos, n = 1) { for (let i = 0; i < n; i++) emitParticle('debris', worldPos); }

function tickParticles() {
    for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i];
        p.mesh.position.x += p.vx;
        p.mesh.position.y += p.vy;
        p.mesh.position.z += p.vz;
        p.vy -= p.gravity;
        p.life -= p.decay;
        p.mesh.material.opacity = Math.max(0, p.life);
        if (p.grow) p.mesh.scale.setScalar(1 + (1 - p.life) * p.grow * 100);
        if (p.spin) { p.mesh.rotation.x += p.spin; p.mesh.rotation.y += p.spin * 0.7; }
        if (p.life <= 0) { disposeMesh(p.mesh); scene.remove(p.mesh); particles.splice(i, 1); }
    }
}
// Legacy stub (updateSimulation still calls this; the state machine owns emission now)
function spawnParticles() {}

function rotatePropellers() {
    propGroups.forEach((prop, index) => {
        const direction = prop.userData.spinDirection ?? (index === 0 || index === 3 ? 1 : -1);
        prop.rotation.y = propAngle * direction;
        const bell = rotorMounts[index]?.bell;
        if (bell) bell.rotation.y = prop.rotation.y;
    });
}

function topLevelComponents(nodes) {
    const matches = new Set(nodes);
    return nodes.filter(node => {
        for (let parent = node.parent; parent; parent = parent.parent) {
            if (matches.has(parent)) return false;
        }
        return true;
    });
}

function measureImportedRotors(motorBoxes, fanBoxes, nominalDiameter) {
    if (motorBoxes.length !== 4 || fanBoxes.length !== 4 || !(Number(nominalDiameter) > 0)) return [];
    const mounts = motorBoxes.map(box => ({ box, position: box.getCenter(new THREE.Vector3()), fans: [] }));
    const hub = new THREE.Vector3();
    mounts.forEach(mount => hub.add(mount.position));
    hub.multiplyScalar(0.25);
    mounts.sort((a, b) => Math.atan2(a.position.z - hub.z, a.position.x - hub.x)
        - Math.atan2(b.position.z - hub.z, b.position.x - hub.x));
    for (const fan of fanBoxes) {
        const center = fan.getCenter(new THREE.Vector3());
        const distance = mount => Math.hypot(mount.position.x - center.x, mount.position.z - center.z);
        const nearest = mounts.reduce((a, b) => distance(a) <= distance(b) ? a : b);
        nearest.fans.push(fan);
    }
    if (mounts.some(mount => mount.fans.length !== 1)) return [];
    const diameters = mounts.map(({ position, fans: [fan] }) => {
        const dx = Math.max(Math.abs(fan.min.x - position.x), Math.abs(fan.max.x - position.x));
        const dz = Math.max(Math.abs(fan.min.z - position.z), Math.abs(fan.max.z - position.z));
        return 2 * Math.max(dx, dz);
    }).sort((a, b) => a - b);
    const unitsPerInch = (diameters[1] + diameters[2]) / (2 * Number(nominalDiameter));
    if (!Number.isFinite(unitsPerInch) || unitsPerInch <= 0) return [];
    return mounts.map(({ box, position, fans: [fan] }, index) => {
        position.y = Math.max(box.max.y, (fan.min.y + fan.max.y) / 2);
        const shaftRadius = Math.min(box.max.x - box.min.x, box.max.z - box.min.z) / 2;
        return { position, direction: index % 2 === 0 ? 1 : -1, unitsPerInch,
            shaftRadius: Math.max(unitsPerInch * 0.18, Math.min(shaftRadius, unitsPerInch * 0.55)) };
    });
}

function syncPropellerGeometry(size, layout) {
    if (!rotorMounts.length) return;
    const diameter = selectedPropDiameter(size);
    const pitch = Number($('propPitch').value);
    const key = `${diameter}/${pitch}/${bladeCount}/${propColor}/${propClear}`;
    if (key === propGeometryKey) return;
    propGeometryKey = key;
    clearInspection();
    propGroups.forEach(group => { droneGroup.remove(group); disposeGroup(group); });
    propNodes = [];
    const create = modelLoaded === 'procedural' ? createKitPropeller : createPropeller;
    propGroups = rotorMounts.map(({ position, direction, unitsPerInch, shaftRadius, motorScale, fit }) => {
        const prop = create(bladeCount, diameter * unitsPerInch / 2, pitch * unitsPerInch, direction, shaftRadius, motorScale, fit);
        prop.userData.spinDirection = direction;
        prop.position.copy(position);
        prop.traverse(node => { if (node.isMesh) { markOrig(node); propNodes.push(node); } });
        droneGroup.add(prop);
        return prop;
    });
    updateRotorOverlay(layout);
}

function syncBatteryGeometry() {
    if (!buildBatteryGroup || !droneGroup) return;
    const cells = Number($('batS').value), capacity = Number($('batCapacity').value);
    const key = `${cells}/${capacity}`;
    if (key === batteryGeometryKey) return;
    batteryGeometryKey = key;
    if (batteryGroup) { clearInspection(); droneGroup.remove(batteryGroup); disposeGroup(batteryGroup); }
    const { group, nodes } = buildBatteryGroup(capacity, cells);
    batteryGroup = group;
    batNodes = batMesh = nodes;
    bodyParts = bodyParts.filter(part => part.name !== group.userData.bodyPart);
    // One box each for pack, straps and leads: together they would claim empty space beside the pack.
    for (const child of group.children) bodyParts.push({ name: group.userData.bodyPart, node: group, ...new THREE.Box3().setFromObject(child) });
    droneGroup.add(group);
}

let guardMesh = null, guardKey = null;
function syncGuards(config) {
    const spec = modelLoaded === 'procedural' ? guardSpec(config) : null;
    const frame = spec && globalThis.GUARD_FRAMES?.[spec.frame];
    const kit = currentKit(), { x, z } = rotorMounts[0]?.position ?? {};
    const key = JSON.stringify([droneGroup.uuid, frame ? [spec.frame, x, z, guardColor] : null]);
    if (key !== guardKey) {
        guardKey = key;
        if (guardMesh) { guardMesh.parent?.remove(guardMesh); disposeMesh(guardMesh); guardMesh = null; }
        if (frame) {
            const motor = [kit.motorX, kit.motorZ];
            guardMesh = new THREE.Mesh(createGuardGeometry(frame, spec, motor, [Math.abs(x) / MM - motor[0], Math.abs(z) / MM - motor[1]]),
                kitMaterial('plastic:' + guardPaint(guardColor)));
            guardMesh.name = 'PROP_GUARD_FRAME';
            guardMesh.position.y = kitHeight(kit.seat);
            guardMesh.castShadow = guardMesh.receiveShadow = true;
            droneGroup.add(guardMesh);
        }
    }
    // The frame is only fetched once it is wanted.
    if (spec && !frame) loadThreeScript(`../../models-local/guard-${spec.frame}.js`).then(() => syncGuards(getConfig()))
        .catch(() => { $('guardInfo').textContent = '防撞框模型載入失敗，請重新勾選。'; });
}

// The 7" model has its own GPS on the antenna mast. The others get a small module: at the back on
// two posts, or flat on the front of the plate where the pack leaves room. Sizes in mm.
const GPS_MOUNTS = { freestyle5: { z: -80, plate: 47, y: 64 }, race5: { z: -66, plate: 41, y: 58 }, tiny35: { z: 35, plate: 34, y: 36 } };
let gpsGroup = null;
function syncGps(config) {
    const kitName = currentModelPath.replace('procedural:', ''), mount = GPS_MOUNTS[kitName];
    const fitted = modelLoaded === 'procedural' && hasGps(config);
    const own = droneGroup.getObjectByName('GPS');
    if (own) own.visible = fitted;
    if (gpsGroup && (gpsGroup.parent !== droneGroup || !fitted)) { gpsGroup.parent?.remove(gpsGroup); disposeGroup(gpsGroup); gpsGroup = null; }
    if (!fitted || !mount || gpsGroup) return;
    gpsGroup = new THREE.Group();
    gpsGroup.name = 'GPS_MODULE';
    const add = (geometry, material, x, y, z) => {
        const mesh = new THREE.Mesh(geometry, kitMaterial(material));
        mesh.position.set(x * MM, y * MM, z * MM);
        mesh.castShadow = mesh.receiveShadow = true;
        markOrig(mesh);
        gpsGroup.add(mesh);
    };
    const box = (w, h, d) => new THREE.BoxGeometry(w * MM, h * MM, d * MM);
    const { y, z, plate } = mount;
    if (y - plate > 5) {
        for (const x of [-6, 6]) add(new THREE.CylinderGeometry(1.6 * MM, 1.6 * MM, (y - plate) * MM, 12), 'metal:#30343a', x, (y + plate) / 2, z + 4);
    } else add(box(15, y - plate, 15), 'rubber:#16181b', 0, (y + plate) / 2, z);
    add(box(20, 1.6, 20), 'pcb:#15304a', 0, y + 0.8, z);
    add(box(18, 4, 18), 'plastic:#d8c8a6', 0, y + 3.6, z);     // ceramic patch antenna
    add(box(7, 0.4, 7), 'metal:#c9ccd0', 0, y + 5.8, z);
    droneGroup.add(gpsGroup);
}

// Room for the blades and between the hoops, and the body parts the frame would touch.
function guardFit(config, layout) {
    const spec = guardSpec(config);
    if (!spec || !layout) return null;
    const middle = kitHeight(currentKit().seat) + (spec.low + spec.high) / 2 * MM;
    const conflicts = droneGroup ? bodyParts.filter(part => rotorMounts.some(({ position }) =>
        diskIntersectsPart({ x: position.x, y: middle, z: position.z }, spec.outer * MM, (spec.high - spec.low) / 2 * MM, part))).map(part => part.name) : [];
    return { ...spec, room: layout.contactDiameter * 25.4 - 2 * spec.outer, conflicts: [...new Set(conflicts)].join('、') };
}

function updateRotorOverlay(layout) {
    if (rotorOverlay) { droneGroup.remove(rotorOverlay); disposeGroup(rotorOverlay); rotorOverlay = null; }
    if (!rotorMounts.length) return;
    rotorOverlay = new THREE.Group();
    rotorOverlay.visible = viewerMode === 'top';
    const { propRadius, clearanceMm } = layout || {};
    const diameter = layout ? null : selectedPropDiameter($('sizeType').value);
    const color = clearanceMm <= 0 ? 0xff737f : clearanceMm < 3 ? 0xffc35b : 0xd2ff38;
    for (const { position, unitsPerInch } of rotorMounts) {
        const closest = layout?.closest?.some(([x, z]) => Math.hypot(x - position.x, z - position.z) < 0.01);
        const radius = propRadius ?? diameter * unitsPerInch / 2;
        const points = Array.from({ length: 64 }, (_, i) => {
            const angle = i * Math.PI / 32;
            return new THREE.Vector3(position.x + Math.cos(angle) * radius, position.y + 0.12, position.z + Math.sin(angle) * radius);
        });
        const ring = new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints(points),
            new THREE.LineBasicMaterial({ color: closest ? color : 0xbca6dc, depthTest: false }));
        ring.renderOrder = 2;
        rotorOverlay.add(ring);
    }
    const y = rotorMounts[0].position.y + 0.14;
    if (layout) {
        const tips = layout.gap.map(([cx, cz]) => new THREE.Vector3(cx, y, cz));
        rotorOverlay.userData.measurement = { tips, clearanceMm };
        const gap = new THREE.Line(new THREE.BufferGeometry().setFromPoints(tips),
            new THREE.LineBasicMaterial({ color, depthTest: false }));
        gap.renderOrder = 3;
        rotorOverlay.add(gap);
    }
    const baseline = $('compareOverlay').checked && !$('compareOverlay').disabled
        && savedBuilds.find(build => build.name === $('savedBuild').value);
    if (baseline) {
        const config = baseline.config;
        const diameter = Number(config.propDiameter === 'auto' ? config.sizeType : config.propDiameter);
        const reference = layout && kitLayout(currentKit(), Number(config.armLength), diameter);
        const circles = reference
            ? reference.corners.map(([cx, cz]) =>
                    ({ cx, cz, radius: reference.propRadius }))
            : rotorMounts.map(({ position, unitsPerInch }) =>
                ({ cx: position.x, cz: position.z, radius: diameter * unitsPerInch / 2 }));
        for (const { cx, cz, radius } of circles) {
            const points = Array.from({ length: 65 }, (_, i) => {
                const angle = i * Math.PI / 32;
                return new THREE.Vector3(cx + Math.cos(angle) * radius, y + 0.04,
                    cz + Math.sin(angle) * radius);
            });
            const line = new THREE.Line(new THREE.BufferGeometry().setFromPoints(points),
                new THREE.LineDashedMaterial({ color: 0xffffad, dashSize: 0.22, gapSize: 0.13, depthTest: false }));
            line.computeLineDistances();
            line.renderOrder = 4;
            rotorOverlay.add(line);
        }
    }
    droneGroup.add(rotorOverlay);
}

function updateCompareOverlay() {
    if (!droneGroup || !rotorMounts.length) return;
    if ($('compareOverlay').checked && !$('compareOverlay').disabled) setViewerMode('top');
    updateRotorOverlay(currentLayout($('sizeType').value));
}

const INSPECT_FIELDS = { motor: 'customKV', prop: 'propDiameter', esc: 'escAmps', fc: 'fcMaxS', bat: 'batCapacity', sag: 'batRi' };
const INSPECT_LABELS = { tw: '推重比 · 馬達', motor: '馬達', prop: '螺旋槳', esc: '電調', fc: '飛控', bat: '電池', sag: '電池' };

function clearInspection() {
    if (partOutline) { scene?.remove(partOutline); disposeMesh(partOutline); }
    partOutline = selectedPart = null;
    $('viewerSelection').textContent = '';
}

function selectComponent(part, role) {
    clearInspection();
    if (!part || !scene) return;
    selectedPart = part;
    partOutline = new THREE.BoxHelper(part, 0xaec4ff);
    partOutline.material.depthTest = false;
    partOutline.renderOrder = 5;
    scene.add(partOutline);
    $('viewerSelection').textContent = INSPECT_LABELS[role] || part.userData.bodyPart || '';
}

function componentGroups() {
    return { motor: motorNodes, prop: propNodes, bat: batNodes,
        esc: fcNodes.filter(node => componentRole(node) === 'esc'),
        fc: fcNodes.filter(node => componentRole(node) === 'fc') };
}

function inspectMesh(event) {
    if (!droneGroup || !camera || CS.phase !== 'nominal') return;
    const box = renderer.domElement.getBoundingClientRect();
    const ray = new THREE.Raycaster();
    ray.setFromCamera(new THREE.Vector2((event.clientX - box.left) / box.width * 2 - 1,
        -(event.clientY - box.top) / box.height * 2 + 1), camera);
    const roles = componentGroups();
    for (let hit of ray.intersectObject(droneGroup, true)) {
        if (!hit.object.isMesh || !isPartVisible(hit.object)) continue;
        for (let node = hit.object; node && node !== droneGroup; node = node.parent) {
            const role = Object.keys(roles).find(key => roles[key].includes(node));
            if (!role) continue;
            selectComponent(node, role);
            revealField(INSPECT_FIELDS[role]);
            return;
        }
        break;
    }
}

function isPartVisible(node) {
    for (let part = node; part; part = part.parent) if (!part.visible) return false;
    return true;
}

// Where each check is fixed. The first entry of every pair is the button label.
const FIXES = {
    motor: ['調整馬達', 'customKV'], prop: ['調整螺旋槳', 'propPitch'],
    propOverlap: ['調整機臂長度', 'armValue'], bodyOverlap: ['調整螺旋槳', 'propDiameter'],
    esc: ['調整電調', 'escAmps'], fc: ['調整電池串數', 'batS'],
    bat: ['調整電池', 'batC'], sag: ['檢查電池', 'batRi'], tw: ['調整重量', 'droneWeight'],
    guard: ['調整防撞框', 'propGuard']
};

// Only the Freestyle's arms can change; on the other frames the propeller has to.
const fixFor = id => FIXES[id === 'propOverlap' && !currentKit()?.adjustable ? 'bodyOverlap' : id];

function openQuickAlerts() {
    $('alertDialog').showModal();
}

function handleIssueAction(event) {
    const { fix, inspect } = event.target.closest('button')?.dataset || {};
    if (!fix && !inspect) return;
    if ($('alertDialog').open) $('alertDialog').close();
    if (inspect === 'propOverlap') inspectClearance();
    else if (fix) revealField(fix);
    else if (inspect) inspectCheck(inspect);
}

// Readings are formatted from validated numbers and fixed unit strings.
function setReading(element, text) {
    if (element.textContent === text) return;
    const match = text.match(/^(.*) (mm|A|分)$/);
    if (!match) {
        element.textContent = text;
        return;
    }
    const unit = document.createElement('small');
    unit.textContent = ' ' + match[2];
    element.replaceChildren(match[1], unit);
}

function signedGap(mm) {
    if (Math.abs(mm) < 0.05) return '0.0';
    return (mm < 0 ? '−' : '+') + Math.abs(mm).toFixed(1);
}

// Project the same blade tips as the Three.js line, in CSS pixels at any pixel ratio.
function projectTips(tips, matrix, camera, width, height) {
    const points = tips.map(tip => tip.clone().applyMatrix4(matrix).project(camera));
    if (points.some(p => Math.abs(p.x) > 1 || Math.abs(p.y) > 1 || Math.abs(p.z) > 1)) return null;
    return points.map(p => [(p.x + 1) * width / 2, (1 - p.y) * height / 2]);
}

function positionTipMeasure() {
    const measure = $('tipMeasure');
    const data = rotorOverlay?.userData.measurement;
    const viewer = $('viewer');
    if (!data || !rotorOverlay.visible || CS.phase !== 'nominal' || contextLost || viewer.hasAttribute('data-invalid')) {
        measure.hidden = true;
        return;
    }
    const points = projectTips(data.tips, rotorOverlay.matrixWorld, camera, viewer.clientWidth, viewer.clientHeight);
    measure.hidden = !points;
    if (!points) return;
    const [[x1, y1], [x2, y2]] = points;
    const label = $('tipLabel');
    const value = signedGap(data.clearanceMm) + ' mm';
    setReading(label, value);
    const state = data.clearanceMm <= 0 ? 'overlap' : data.clearanceMm < 3 ? 'close' : 'clear';
    if (measure.dataset.state !== state) measure.dataset.state = state;
    $('tipStart').style.transform = `translate(${x1}px, ${y1}px)`;
    $('tipEnd').style.transform = `translate(${x2}px, ${y2}px)`;
    const middleX = (x1 + x2) / 2, middleY = (y1 + y2) / 2;
    // Keep both endpoints visible when the gap is narrower than the text.
    const tight = Math.abs(x1 - x2) < 100 && Math.abs(y1 - y2) < 36;
    const offset = tight ? (middleY < 110 ? 25 : -25) : 0;
    label.style.transform = `translate(${middleX}px, ${middleY + offset}px) translate(-50%, -50%)`;
}

function bindQuickSheet() {
    const panel = $('quickPanel');
    const handle = panel.querySelector('summary');
    const mobile = matchMedia('(max-width: 767px)');
    const setDefault = () => { panel.open = !mobile.matches; };
    setDefault();
    mobile.addEventListener?.('change', setDefault);
    let start = null;
    let swiped = false;
    handle.addEventListener('pointerdown', event => {
        swiped = false;
        if (!mobile.matches || !event.isPrimary || event.button !== 0) return;
        start = event.clientY;
        handle.setPointerCapture(event.pointerId);
    });
    handle.addEventListener('pointerup', event => {
        if (start === null || !event.isPrimary) return;
        const dy = event.clientY - start;
        start = null;
        if (Math.abs(dy) < 24) return;
        swiped = true;
        panel.open = dy < 0;
    });
    handle.addEventListener('pointercancel', () => { start = null; });
    handle.addEventListener('click', event => {
        if (swiped && event.detail > 0) event.preventDefault();
        swiped = false;
    });
    panel.addEventListener('toggle', () => {
        if (mobile.matches && panel.open) window.scrollTo(0, 0);
        requestAnimationFrame(onResize);
    });
    panel.addEventListener('keydown', event => {
        if (event.key === 'Escape' && panel.open) {
            panel.open = false;
            handle.focus();
        }
    });
}

function inspectClearance() {
    inspectCheck('propOverlap');
    $('quickPanel').open = true;
    $('secProp').open = true;
    if (!matchMedia('(max-width: 767px)').matches) {
        requestAnimationFrame(() => $('quickPanel').scrollIntoView({ block: 'nearest' }));
    }
}

let clearanceBefore = null;

function startClearanceEdit() {
    rememberCurrentConfig();
    clearanceBefore = currentLayout($('sizeType').value)?.clearanceMm ?? null;
    if (droneGroup) setViewerMode('top');
}

function changeQuickArm(value) {
    setEl('armLength', value);
    setEl('armValue', value);
    scheduleSimulation();
}

function changeQuickDiameter(value, fromSettings = false) {
    if (fromSettings) setEl('propDiameter', $('quickDiameter').value);
    startClearanceEdit();
    setEl('propDiameter', value);
    updateSimulation();
}

function changeQuickBlade(value) {
    if (value === bladeCount) return;
    rememberCurrentConfig();
    selectBlade(value);
}

function clearanceActions(layout, config) {
    if (!layout || layout.clearanceMm > 0) return {};
    const diameter = Number(config.propDiameter === 'auto' ? config.sizeType : config.propDiameter);
    const arm = Math.floor(layout.armMm * diameter / layout.contactDiameter) + 1;
    const smaller = Array.from($('propDiameter').options, option => Number(option.value))
        .filter(value => value < layout.contactDiameter && value < diameter);
    return {
        arm: currentKit()?.adjustable && arm <= Number($('armLength').max) ? arm : null,
        diameter: smaller.length ? Math.max(...smaller) : null
    };
}

function resolveOverlap(extend) {
    const actions = clearanceActions(currentLayout($('sizeType').value), getConfig());
    if (extend && actions.arm) {
        startClearanceEdit();
        setEl('armLength', actions.arm);
        setEl('armValue', actions.arm);
        updateSimulation();
        repaintAllSliders();
    } else if (!extend && actions.diameter) changeQuickDiameter(String(actions.diameter));
}

function updateQuickPanel(layout, config) {
    const gap = $('quickGap');
    const mm = layout?.clearanceMm;
    const changed = layout && clearanceBefore !== null && clearanceBefore !== mm;
    for (const id of ['sideChange', 'quickChange']) {
        const output = $(id);
        output.hidden = !changed;
        setReading(output, changed ? `${signedGap(clearanceBefore)} → ${signedGap(mm)} mm` : '');
    }
    gap.className = mm <= 0 ? 'over' : mm < 3 ? 'caution' : '';
    const gapText = !layout ? '間距未校準' : mm === 0 ? '槳盤接觸' :
        `${mm < 0 ? '槳盤重疊' : '槳尖間距'} ${Math.abs(mm).toFixed(1)} mm`;
    setReading(gap, gapText);
    $('gapWarning').hidden = !(mm <= 0);
    $('gapWarningText').textContent = `${gapText} · 俯視並調整`;
    $('quickArmRow').hidden = !currentKit()?.adjustable;
    $('quickFixed').hidden = !$('quickArmRow').hidden;
    $('quickFixed').textContent = layout ? '固定機架 · ' + layout.armText : '固定機架';
    setEl('quickArm', config.armLength);
    setReading($('quickLength'), `${config.armLength} mm`);
    for (const n of [2, 3, 4]) $('quickBlade' + n).setAttribute('aria-pressed', n === bladeCount);
    const actions = clearanceActions(layout, config);
    $('extendArm').hidden = !actions.arm;
    $('reduceProp').hidden = !actions.diameter;
    setReading($('extendArmText'), actions.arm ? `加長至 ${actions.arm} mm` : '');
    $('reducePropText').textContent = actions.diameter ? `縮小至 ${actions.diameter} 吋` : '';
    return gapText;
}

function inspectCheck(id) {
    showMobilePanel('viewer');
    if (!droneGroup) return;
    if (id === 'propOverlap' || id === 'guard') { clearInspection(); setViewerMode('top'); return; }
    if (id === 'bodyOverlap') {
        setViewerMode('top');
        const part = bodyParts.find(item => rotorMounts.some(({ position, unitsPerInch }) =>
            diskIntersectsPart(position, selectedPropDiameter($('sizeType').value) * unitsPerInch / 2,
                0.06 * unitsPerInch, item)));
        if (part?.node) {
            selectComponent(part.node, 'bodyOverlap');
            $('viewerSelection').textContent = part.name;
        }
        return;
    }
    const roles = componentGroups();
    const part = roles[id === 'sag' ? 'bat' : id === 'tw' ? 'motor' : id]?.[0];
    if (part) { setViewerMode('side'); selectComponent(part, id); }
    else {
        clearInspection();
        $('viewerSelection').textContent = '此模型缺少可辨識的對應零件。';
    }
}

function needsRebuild(size) {
    if (!droneGroup && modelLoaded) return true;
    if (builtConfig.size !== size) return true;
    if (modelLoaded === 'procedural') {
        if (builtConfig.motorAmps !== $('motorAmps').value || builtConfig.motor !== currentMotor()) return true;
    }
    return false;
}

function updateViewerTools() {
    document.querySelectorAll('[data-view]').forEach(button => {
        button.disabled = !droneGroup;
        button.setAttribute('aria-pressed', String(button.dataset.view === viewerMode));
    });
    $('viewer').toggleAttribute('data-inspection', viewerMode !== 'showcase');
    $('hudHint').textContent = viewerMode === 'showcase' ? '拖曳旋轉，捲動縮放' : '固定視角，捲動縮放';
    $('riskDemo').hidden = !riskDemoKey || viewerMode !== 'showcase';
    if (rotorOverlay) rotorOverlay.visible = viewerMode === 'top';
    if (viewerMode !== 'top' || !rotorOverlay) $('tipMeasure').hidden = true;
}

function setViewerMode(mode) {
    if (!droneGroup || viewerMode === mode) return;
    if (CS.phase !== 'nominal') exitCrashSequence();
    viewerMode = mode;
    const hint = $('viewHint');
    hint.textContent = { showcase: '展示', top: '俯視', side: '側視' }[mode];
    hint.hidden = false;
    clearTimeout(viewHintTimer);
    viewHintTimer = setTimeout(() => { hint.hidden = true; }, 1500);
    if (mode === 'showcase') {
        controls.enableRotate = true;
        controls.target.set(0, 0, 0);
        camera.position.set(0, 15, 22);
        controls.update();
    } else frameInspectionView();
    updateViewerTools();
}

function frameInspectionView() {
    if (viewerMode === 'showcase' || !droneGroup || !controls) return;
    droneGroup.position.set(0, 0, 0);
    droneGroup.rotation.set(0, 0, 0);
    currentDroneY = 0;
    const bounds = new THREE.Box3().setFromObject(droneGroup);
    const center = bounds.getCenter(new THREE.Vector3());
    const span = bounds.getSize(new THREE.Vector3()).length();
    const distance = Math.max(span * 1.5 / Math.min(1, camera.aspect), 10);
    controls.enableRotate = false;
    controls.target.copy(center);
    camera.position.copy(center).add(viewerMode === 'top'
        ? new THREE.Vector3(0, distance, 0.001) : new THREE.Vector3(distance, 0, 0));
    controls.update();
}

function selectedPropDiameter(size) {
    const value = $('propDiameter').value;
    return Number(value === 'auto' ? size : value);
}

function currentLayout(size) {
    const kit = currentKit();
    return kit && kitLayout(kit, $('armLength').valueAsNumber, selectedPropDiameter(size));
}


function updatePropGeometryHints(layout) {
    const select = $('propDiameter');
    const size = $('sizeType').value;
    for (const option of select.options) {
        option.dataset.label ??= option.textContent;
        const diameter = Number(option.value === 'auto' ? size : option.value);
        const label = layout && diameter >= layout.contactDiameter ? `${option.dataset.label} · 槳盤干涉`
            : option.dataset.label;
        option.dataset.displayLabel = label;
        if (option.textContent !== label) option.textContent = label;
    }
    $('propGeometryHint').textContent = layout
        ? (currentKit().adjustable ? '' : `機架固定，${layout.armText}，${layout.clearanceMm > 0 ? '槳尖間距' : '相鄰槳盤重疊'} ${Math.abs(layout.clearanceMm).toFixed(1)} mm。`)
            + `槳盤在 ${layout.contactDiameter.toFixed(2)} 吋時接觸。這個間距只計算相鄰槳盤。`
        : rotorMounts.length
            ? '槳徑、螺距與葉片數會更新預覽。機架與馬達位置固定，模型未校準實物尺寸。'
            : '固定模型預覽。若模型沒有可辨識的槳軸，會保留原槳。';
    const quick = $('quickDiameter');
    if (quick.options.length !== select.options.length) quick.innerHTML = select.innerHTML;
    for (const [index, option] of Array.from(quick.options).entries()) {
        const label = select.options[index].dataset.displayLabel;
        if (option.textContent !== label) option.textContent = label;
    }
    quick.value = select.value;
    if (layout) $('frameDimensions').textContent = `${layout.armText} · 對角馬達中心距 ${layout.wheelbaseMm} mm`;
}

function renderPropPlan(layout, overlap, guard) {
    const { corners, gap, propRadius } = layout;
    const hoop = guard ? guard.outer / 25.4 : 0;
    const scale = 92 / (Math.max(...corners.flat().map(Math.abs)) + Math.max(propRadius, hoop));
    const plan = $('propPlan');
    const key = `${corners}/${propRadius}/${hoop}`;
    if (plan.dataset.layout === key) return;
    plan.dataset.layout = key;
    plan.toggleAttribute('data-overlap', overlap);
    // The plan has the nose at the top.
    const [frontRight, , rearLeft] = corners.map(([cx, cz]) => [cx * scale, -cz * scale]);
    const [from, to] = gap.map(([cx, cz]) => [cx * scale, -cz * scale]);
    const circles = corners.map(([cx, cz]) => `<circle cx="${cx * scale}" cy="${-cz * scale}" r="${propRadius * scale}"/>`
        + (hoop ? `<circle class="hoop" cx="${cx * scale}" cy="${-cz * scale}" r="${hoop * scale}"/>` : '')).join('');
    const [px, pz] = rearLeft;
    plan.innerHTML = circles + `<line class="measure" x1="${px}" y1="${pz}" x2="${frontRight[0]}" y2="${frontRight[1]}"/>
        <line class="gap" x1="${from[0]}" y1="${from[1]}" x2="${to[0]}" y2="${to[1]}"/>
        <text x="0" y="-6" text-anchor="middle">對角 ${layout.wheelbaseMm} mm</text>
        <text x="${px / 2}" y="${pz / 2 + 12}" text-anchor="middle">${Math.round(Math.hypot(...corners[2]) * 25.4)} mm</text>
        <text x="0" y="${pz + 15}" text-anchor="middle">${overlap ? '干涉' : '槳尖'} ${Math.abs(layout.clearanceMm).toFixed(1)} mm</text>`;
}

function markOrig(mesh) {
    if (!mesh.material) return;
    const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    mats.forEach(m => {
        if (m.color) m.userData.origColor = m.color.getHex();
        if (m.emissive) m.userData.origEmissive = m.emissive.getHex();
    });
}

// Procedural carbon-fibre weave normal map. A 2x2 twill: each cell is one tow,
// alternating warp/weft, and every tow is a half-cylinder that curves across its
// own width only. Generated once and shared.
let _weaveTex = null;
function carbonWeaveNormal() {
    if (_weaveTex) return _weaveTex;
    const size = 256, cells = 8, cell = size / cells;
    const cv = document.createElement('canvas');
    cv.width = cv.height = size;
    const ctx = cv.getContext('2d');
    const img = ctx.createImageData(size, size);
    for (let y = 0; y < size; y++) {
        for (let x = 0; x < size; x++) {
            const cx = Math.floor(x / cell), cy = Math.floor(y / cell);
            const warp = ((cx + cy) & 1) === 0;              // alternating weave
            const fx = ((x % cell) / cell) * 2 - 1;
            const fy = ((y % cell) / cell) * 2 - 1;
            const nx = warp ? 0 : fx * 0.62;
            const ny = warp ? fy * 0.62 : 0;
            const nz = Math.sqrt(Math.max(1e-4, 1 - nx * nx - ny * ny));
            const i = (y * size + x) * 4;
            img.data[i]     = (nx * 0.5 + 0.5) * 255;
            img.data[i + 1] = (ny * 0.5 + 0.5) * 255;
            img.data[i + 2] = (nz * 0.5 + 0.5) * 255;
            img.data[i + 3] = 255;
        }
    }
    ctx.putImageData(img, 0, 0);
    const t = new THREE.CanvasTexture(cv);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.anisotropy = 4;
    _weaveTex = t;
    return t;
}

// ===== Surface imperfection map =====
// Nothing in the real world has one uniform roughness across a whole part. A
// single roughness value per material is the biggest "CG" tell left after AO,
// so every surface gets soft blotches plus fine micro-scratches.
let _imperfTex = null;
function imperfectionMap() {
    if (_imperfTex) return _imperfTex;
    const S = 512;
    const cv = document.createElement('canvas'); cv.width = cv.height = S;
    const g = cv.getContext('2d');
    g.fillStyle = '#808080'; g.fillRect(0, 0, S, S);
    for (let i = 0; i < 300; i++) {                       // soft wear blotches
        const x = Math.random() * S, y = Math.random() * S, r = 8 + Math.random() * 54;
        const c = Math.round(128 + (Math.random() - 0.5) * 120);
        const grd = g.createRadialGradient(x, y, 0, x, y, r);
        grd.addColorStop(0, 'rgba(' + c + ',' + c + ',' + c + ',0.45)');
        grd.addColorStop(1, 'rgba(' + c + ',' + c + ',' + c + ',0)');
        g.fillStyle = grd; g.beginPath(); g.arc(x, y, r, 0, 6.3); g.fill();
    }
    const img = g.getImageData(0, 0, S, S);               // micro-scratch speckle
    for (let i = 0; i < img.data.length; i += 4) {
        const n = (Math.random() - 0.5) * 30;
        img.data[i] += n; img.data[i + 1] += n; img.data[i + 2] += n;
    }
    g.putImageData(img, 0, 0);
    const t = new THREE.CanvasTexture(cv);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    _imperfTex = t;
    return t;
}

// ===== Baked sky occlusion (vertex colours) =====
// The camera-independent replacement for the screen-space AO that drew halos.
// Approximates how much of the sky dome each vertex can see: up-facing surfaces
// are open, down-facing ones are shadowed by the airframe above them, and lower
// parts of the stack sit under more structure. Baked once per rebuild, so it
// never changes with the camera and cannot fringe the silhouette.
function bakeSkyOcclusion(root, minY, maxY) {
    const span = Math.max(0.001, maxY - minY);
    const v = new THREE.Vector3(), n = new THREE.Vector3();
    root.updateMatrixWorld(true);
    root.traverse(obj => {
        if (!obj.isMesh || !obj.geometry || !obj.geometry.attributes.position) return;
        // geometries are shared between meshes (side plates, blades) — world-space
        // baking onto a shared buffer would corrupt the other user, so clone first
        obj.geometry = obj.geometry.clone();
        const geo = obj.geometry;
        if (!geo.attributes.normal) geo.computeVertexNormals();
        const pos = geo.attributes.position, nrm = geo.attributes.normal;
        const mw = obj.matrixWorld;
        const nMat = new THREE.Matrix3().getNormalMatrix(mw);
        const col = new Float32Array(pos.count * 3);
        for (let i = 0; i < pos.count; i++) {
            v.fromBufferAttribute(pos, i).applyMatrix4(mw);
            n.fromBufferAttribute(nrm, i).applyMatrix3(nMat).normalize();
            const up = n.y * 0.5 + 0.5;                         // 0 = faces down, 1 = faces up
            const h  = THREE.MathUtils.clamp((v.y - minY) / span, 0, 1);
            const ao = THREE.MathUtils.clamp(0.40 + 0.44 * up + 0.16 * h, 0, 1);
            col[i*3] = col[i*3+1] = col[i*3+2] = ao;
        }
        geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
        const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
        mats.forEach(m => { m.vertexColors = true; m.needsUpdate = true; });
    });
}

// ===== SELF-BUILT QUADS — 3D Builds parts, placed and resized to follow the config =====
// Each GLB is in inches with one arm's parts pointing along +X. The figures below are
// the nominal build in mm: heights from the model's own zero, and
// packMid and labelMid measured toward the tail. Only the Freestyle arm can be adjusted.
const KITS = {
    freestyle5: { label: '5 吋 Freestyle', mount: 16, adjustable: true, size: 5, amps: 35, motorX: 85, motorZ: 69.8, seat: 9, blade: 20.3, top: 104,
        capacity: 1700, cells: 4, pack: [78, 38, 34], packBase: 43.2, packMid: 8, packLength: [43.2, 80], packWidth: [26.7, 45.7],
        labelSize: [25.9, 13], labelMid: 8, labelColor: '#d8652b', labelInk: '#f2efe8', propColor: 0x69737e },
    race5: { label: '5 吋 Race', mount: 16, size: 5, amps: 45, motorX: 80, motorZ: 88, seat: 9, blade: 20.98, top: 89,
        capacity: 1800, cells: 6, pack: [92, 44, 36], packBase: 40, packMid: -13, packLength: [54, 100], packWidth: [28, 50],
        labelSize: [24, 11.9], labelMid: -1, labelColor: '#c3d42e', labelInk: '#15171a', propColor: 0xc9d2da },
    // Deadcat: rearX and rearZ place the rear motors, on their own shorter arms
    longrange7: { label: '7 吋 Long Range', mount: 19, size: 7, amps: 30, motorX: 140, motorZ: 84, rearX: 114, rearZ: 110, seat: 10, blade: 23.19, top: 105,
        capacity: 3000, cells: 6, pack: [130, 46, 44], packBase: 47, packMid: 11, packLength: [78, 130], packWidth: [32, 54],
        labelSize: [29, 14.4], labelMid: 14, labelColor: '#3d9bdc', labelInk: '#15171a', propColor: 0x59626c },
    // The pack sits crosswise under one strap, so its label is off to one side
    tiny35: { label: '3.5 吋 Tiny', mount: 12, size: 3.5, amps: 20, motorX: 62, motorZ: 50, seat: 7, blade: 15.54, top: 67,
        capacity: 850, cells: 4, pack: [60, 30, 28], packAcross: true, packBase: 33.5, packMid: -4, packLength: [48, 66], packWidth: [21, 34],
        labelSize: [16.5, 8.2], labelMid: -4, labelSide: 18, labelColor: '#d2488f', labelInk: '#15171a', propColor: 0xaeb7c0 }
};
const MM = 1 / 25.4;
const propModel = () => PROP_MODELS[currentModelPath?.replace('procedural:', '')];
const kitOf = path => path.startsWith('procedural:') ? KITS[path.slice(11)] : null;
const kitAsset = path => `models-full/${path.slice(11)}.glb`;
const currentKit = () => modelLoaded === 'procedural' ? kitOf(currentModelPath) : null;
const kitHeight = mm => (mm + 3) * MM + 0.1;                 // model height to scene height
const kitArmMm = (kit, armLength) => kit.adjustable ? armLength : Math.round(Math.hypot(kit.motorX, kit.motorZ));

// Motor positions and propeller spacing of a kit, in inches.
function kitLayout(kit, armLength, diameter) {
    const arm = kit.adjustable ? armLength : Math.hypot(kit.motorX, kit.motorZ);
    const layout = propDiskDimensions(arm, diameter, kit.motorX, kit.motorZ), armMm = kitArmMm(kit, armLength);
    const { x, z } = layout, backX = kit.rearX ? kit.rearX / 25.4 : x, backZ = kit.rearZ ? kit.rearZ / 25.4 : z;
    // Motors in order: front right, front left, rear left, rear right.
    const corners = [[x, z], [-x, z], [-backX, -backZ], [backX, -backZ]];
    const result = { ...layout, armMm, corners, armText: `機臂 ${armMm} mm`, wheelbaseMm: armMm * 2 };
    if (kit.rearX) {
        result.contactDiameter = Math.min(2 * x, 2 * backX, Math.hypot(x - backX, z + backZ));
        result.clearanceMm = (result.contactDiameter - diameter) * 25.4;
        result.armText = `前臂 ${armMm} mm、後臂 ${Math.round(Math.hypot(kit.rearX, kit.rearZ))} mm`;
        result.wheelbaseMm = Math.round(Math.hypot(x + backX, z + backZ) * 25.4);
    }
    // The closest pair of neighbours, as a line from blade tip to blade tip.
    const [a, b] = [[1, 0], [0, 3], [3, 2]].map(pair => pair.map(i => corners[i]))
        .sort((p, q) => Math.hypot(p[0][0] - p[1][0], p[0][1] - p[1][1]) - Math.hypot(q[0][0] - q[1][0], q[0][1] - q[1][1]))[0];
    const share = layout.propRadius / Math.hypot(b[0] - a[0], b[1] - a[1]);
    result.closest = [a, b];
    result.gap = [share, 1 - share].map(t => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]);
    return result;
}

const KIT_BODY_PARTS = { TOP_PLATE: '機身上板', FPV_CAM: '相機與鏡頭', ACTION_CAM: '運動相機', ANTENNA: '天線', GPS: 'GPS' };
let kitParts = null;

function kitMaterial(name) {
    const [kind, hex] = name.split(':');
    const imperfections = imperfectionMap();
    if (!metalTexture) { metalTexture = imperfections.clone(); metalTexture.repeat.set(2, 2); metalTexture.needsUpdate = true; }
    if (kind === 'carbon') {
        // Matte woven cloth under a glossy epoxy coat.
        const weave = carbonWeaveNormal();
        weave.repeat.set(2.4, 2.4);
        const carbon = new THREE.MeshPhysicalMaterial({
            color: 0x121418, metalness: 0.15, roughness: 0.56, normalMap: weave,
            normalScale: new THREE.Vector2(0.32, 0.32), roughnessMap: imperfections,
            clearcoat: 0.85, clearcoatRoughness: 0.22
        });
        carbon.clearcoatNormalMap = weave;
        carbon.clearcoatNormalScale = new THREE.Vector2(0.12, 0.12);
        carbon.envMapIntensity = 0.3;
        return carbon;
    }
    const [metalness, roughness, envMapIntensity] = {
        edge: [0.1, 0.72, 0.3], metal: [0.88, 0.32, 1.15], copper: [0.7, 0.36, 0.8], gold: [0.85, 0.3, 1.1],
        glass: [0.6, 0.08, 1.3], rubber: [0.02, 0.8, 0.3], pcb: [0.2, 0.5, 0.35], plastic: [0.05, 0.5, 0.45]
    }[kind] || [0.05, 0.5, 0.45];
    // Part colours are display (sRGB) values; lighting works on linear ones.
    const material = new THREE.MeshStandardMaterial({ color: new THREE.Color(hex).convertSRGBToLinear(), metalness, roughness });
    material.envMapIntensity = envMapIntensity;
    return material;
}

// Fresh copy of one named part: colours can be repainted without touching the cached asset.
// Empty when this kit has no such part, such as separate arms on a one-piece frame.
function kitPart(name) {
    const group = new THREE.Group();
    group.name = name;
    kitParts.getObjectByName(name)?.traverse(source => {
        if (!source.isMesh) return;
        const mesh = new THREE.Mesh(source.geometry.clone(), kitMaterial(source.material.name));
        mesh.castShadow = mesh.receiveShadow = true;
        markOrig(mesh);
        group.add(mesh);
    });
    return group;
}

// Move vertices by offset(x, y, z) → [dx, dy, dz], always from the original positions.
function reshapePart(part, offset) {
    part.traverse(mesh => {
        if (!mesh.isMesh) return;
        const position = mesh.geometry.attributes.position;
        const original = mesh.userData.original ??= position.array.slice();
        for (let i = 0; i < original.length; i += 3) {
            const delta = offset(original[i], original[i + 1], original[i + 2]);
            for (let axis = 0; axis < 3; axis++) position.array[i + axis] = original[i + axis] + delta[axis];
        }
        position.needsUpdate = true;
        mesh.geometry.computeBoundingBox();
        mesh.geometry.computeBoundingSphere();
    });
}

function createKitPropeller(blades, radius, pitch, direction, shaftRadius, motorScale, fit) {
    const group = new THREE.Group();
    const kit = currentKit(), model = propModel();
    const plastic = extra => {
        const material = new THREE.MeshPhysicalMaterial({ color: new THREE.Color(PROP_COLORS[propColor].color ?? kit.propColor).convertSRGBToLinear(),
            roughness: 0.22, metalness: 0, clearcoat: 0.7, clearcoatRoughness: 0.12, ...extra });
        material.envMapIntensity = 0.8;
        return material;
    };
    // The hub sits on the bell, 3.3 mm below the propeller's middle. The generic motor is drawn to scale.
    const unit = MM * motorScale, [hubWidth, hubHeight] = model.hub, hubTop = hubHeight - 3.3;
    const clearance = fit || { radius: 14 * unit, drop: 3.3 * unit - 0.8 * MM };
    const blade = createRealBlade(model, radius, pitch > 0 ? pitch : model.pitch, direction,
        [hubWidth / 2 * unit, -3.3 * unit, hubTop * unit], clearance, propClear);
    for (let i = 0; i < blades; i++) {
        const mesh = new THREE.Mesh(i ? blade.clone() : blade, plastic({ transparent: propClear > 0, vertexColors: true }));
        mesh.rotation.y = i / blades * Math.PI * 2;
        mesh.castShadow = true;
        group.add(mesh);
    }
    const bore = fit?.screwed ? 0.8 : 2.55, rim = hubWidth / 2;
    const hub = new THREE.Mesh(new THREE.LatheGeometry([[bore, 0], [rim - 0.3, 0], [rim, 0.3], [rim, hubHeight - 0.5], [rim - 0.5, hubHeight], [bore, hubHeight]]
        .map(([r, y]) => new THREE.Vector2(r * unit, (y - 3.3) * unit)), 40), plastic({ flatShading: false }));
    hub.castShadow = true;
    group.add(hub);
    if (fit?.screwed) {
        // Two M2 screws hold the propeller to the bell instead of a nut.
        for (const side of [-2.5, 2.5]) {
            const screw = new THREE.Mesh(new THREE.CylinderGeometry(1.8 * MM, 1.8 * MM, 1.3 * MM, 16), kitMaterial('metal:#3a3d42'));
            screw.position.set(side * MM, (hubTop + 0.6) * MM, 0);
            screw.castShadow = true;
            group.add(screw);
        }
        return group;
    }
    const nut = kitPart('PROP_NUT');
    nut.scale.setScalar(motorScale);
    nut.position.y = (hubHeight - 6.6 - kit.blade) * unit;   // the nut was modelled on a 6.6 mm hub
    group.add(nut);
    return group;
}

// Pack outline from capacity and cell count. It keeps to the space between the
// camera mount and the XT60, so larger packs mostly grow wider and taller.
function kitPackSize(capacity, cells) {
    const kit = currentKit(), [packL, packW, packH] = kit.pack;
    const ratio = capacity / kit.capacity;
    const length = THREE.MathUtils.clamp(packL * Math.pow(ratio, 0.4), ...kit.packLength);
    const width = THREE.MathUtils.clamp(packW * Math.pow(ratio, 0.3), ...kit.packWidth);
    const height = Math.max(14, packH * packL * packW * ratio * cells / kit.cells / (length * width));
    return { length: length * MM, width: width * MM, height: height * MM };
}

function createPackLabel(capacity, cells) {
    const { labelColor, labelInk, labelSize } = currentKit();
    const canvas = document.createElement('canvas');
    canvas.width = 512; canvas.height = 256;
    const ink = canvas.getContext('2d');
    ink.fillStyle = labelColor; ink.fillRect(0, 0, 512, 256);
    ink.fillStyle = labelInk; ink.textAlign = 'center';
    ink.font = '700 92px "IBM Plex Sans", Arial, sans-serif'; ink.fillText(`${cells}S ${capacity}`, 256, 122);
    ink.font = '500 42px "IBM Plex Sans", Arial, sans-serif'; ink.fillText(`${(cells * 3.7).toFixed(1)} V  LiPo`, 256, 196);
    const texture = new THREE.CanvasTexture(canvas);
    texture.encoding = THREE.sRGBEncoding;
    texture.anisotropy = 4;
    const label = new THREE.Mesh(new THREE.PlaneGeometry(labelSize[0] * MM, labelSize[1] * MM),
        new THREE.MeshStandardMaterial({ map: texture, roughness: 0.55, metalness: 0.02 }));
    label.material.envMapIntensity = 0.4;
    label.material.addEventListener('dispose', () => texture.dispose());
    label.rotation.x = -Math.PI / 2;
    markOrig(label);
    return label;
}

function buildKitBattery(capacity, cells) {
    const kit = currentKit();
    const [packL, packW, packH] = kit.pack.map(mm => mm * MM);
    const packBase = kitHeight(kit.packBase), packMid = kit.packMid * MM;
    const { length, width, height } = kitPackSize(capacity, cells);
    const wider = (width - packW) / 2, taller = height - packH, longer = length - packL;
    const above = y => y - packBase, raise = y => above(y) > packH / 2 ? taller : 0;
    const spread = (v, soft) => Math.sign(v) * Math.min(1, Math.abs(v) / soft);   // corners keep their radius
    const group = new THREE.Group();
    group.userData.bodyPart = '電池組';
    const pack = kitPart('PACK');
    pack.name = 'BATTERY';
    // Lengthwise, the rear face stays by the connector. Crosswise, the pack stays centred.
    reshapePart(pack, kit.packAcross
        ? (x, y, z) => [spread(x, 0.9) * longer / 2, raise(y), spread(z + packMid, 0.45) * wider]
        : (x, y, z) => [spread(x, 0.5) * wider, raise(y), z > -packMid ? longer : 0]);
    const straps = kitPart('STRAPS');
    reshapePart(straps, kit.packAcross
        ? (x, y, z) => [0, raise(y), above(y) > 0.1 ? spread(z + packMid, 0.45) * wider : 0]
        : (x, y) => [above(y) > 0.1 ? spread(x, 0.6) * wider : 0, raise(y), 0]);
    const leads = kitPart('PACK_LEADS');
    // The crosswise pack's leads leave its left end and follow it out.
    reshapePart(leads, (x, y) => [kit.packAcross ? -longer / 2 * THREE.MathUtils.clamp((-x - 0.6) / 0.6, 0, 1) : 0, taller * 0.79 * THREE.MathUtils.clamp((above(y) - 0.2) / (0.635 * packH), 0, 1), 0]);
    const label = createPackLabel(capacity, cells);
    // On top of the pack, clear of the straps.
    const scale = Math.min(1, width / packW);
    label.position.set(Math.min((kit.labelSide || 0) * MM, length / 2 - (kit.labelSize[0] * scale / 2 + 1) * MM), packBase + height + 0.006, -kit.labelMid * MM);
    label.scale.setScalar(scale);
    group.add(pack, straps, leads, label);
    bakeSkyOcclusion(group, 0.1, kitHeight(kit.top));
    return { group, nodes: [pack, label] };
}

function buildProceduralDrone(size) {
    droneGroup = new THREE.Group();
    scene.add(droneGroup);
    const kit = currentKit();
    const { corners, armMm } = currentLayout(size);
    const amps = parseFloat($('motorAmps').value) || kit.amps;
    const frameScale = 1 + (parseFloat(size) - kit.size) * 0.11;
    const real = currentMotor();
    const motorScale = real ? 1 : THREE.MathUtils.clamp(frameScale * (0.86 + amps / 120) / (0.86 + kit.amps / 120), 0.75, 1.3);
    const arm = Math.hypot(kit.motorX, kit.motorZ) * MM, stretchFrom = 1.5, stretchTo = 3.6;
    const seatY = kitHeight(kit.seat);

    for (const name of ['FRAME', 'ELECTRONICS', 'ESC_STACK', 'FC_STACK', ...Object.keys(KIT_BODY_PARTS),
        ...Array.from({ length: 6 }, (_, i) => `STANDOFF_${i}`)]) {
        if (!kitParts.getObjectByName(name)) continue;
        const part = kitPart(name);
        const label = KIT_BODY_PARTS[name] || (name.startsWith('STANDOFF') ? '機身支柱' : null);
        if (label) part.userData.bodyPart = label;
        if (name === 'ESC_STACK' || name === 'FC_STACK') fcNodes.push(part);
        droneGroup.add(part);
    }

    const arms = corners.map(([cx, cz], i) => {
        const group = new THREE.Group();
        group.rotation.y = -Math.atan2(cz, cx);
        const end = kit.rearX && i > 1 ? '_REAR' : '';
        const stretched = [kitPart((i % 2 ? 'ARM_B' : 'ARM_A') + end), kitPart('ARM_WIRES' + end)];
        const tape = kitPart('ARM_TAPE' + end);
        const foot = kitPart('ARM_FOOT' + end);
        const motor = new THREE.Group();
        const { base, bell, blade, fit } = real ? createRealMotor(real)
            : { base: kitPart('MOTOR_BASE'), bell: kitPart('MOTOR_BELL'), blade: kit.blade };
        base.name = `MOTOR_STATOR_${i}`;
        bell.name = `MOTOR_BELL_${i}`;
        motor.scale.setScalar(motorScale);
        motor.position.y = seatY;
        motor.add(base, bell);
        motorNodes.push(base, bell);
        group.add(...stretched, tape, foot, motor);
        droneGroup.add(group);
        rotorMounts.push({
            position: new THREE.Vector3(cx, seatY + blade * MM * motorScale, cz), direction: i % 2 === 0 ? 1 : -1,
            unitsPerInch: 1, shaftRadius: 0.1 * motorScale, motorScale, bell, fit
        });
        return { stretched, tape, foot, motor, length: Math.hypot(cx, cz) };
    });

    const builtExtra = kit.adjustable ? armMm * MM - arm : 0;
    // Only the bare middle of each arm stretches; the root clamp and motor pad keep their size.
    const placeArms = extra => {
        for (const { stretched, tape, foot, motor, length } of arms) {
            stretched.forEach(part => reshapePart(part, px =>
                [extra * THREE.MathUtils.clamp((px - stretchFrom) / (stretchTo - stretchFrom), 0, 1), 0, 0]));
            tape.position.x = extra * 0.58;
            foot.position.x = extra;
            motor.position.x = length + extra - builtExtra;
        }
    };
    placeArms(builtExtra);
    moveProceduralArms = layout => {
        placeArms(layout.armMm * MM - arm);
        layout.corners.forEach(([mx, mz], i) => {
            rotorMounts[i].position.x = mx;
            rotorMounts[i].position.z = mz;
            propGroups[i]?.position.copy(rotorMounts[i].position);
        });
        builtConfig.armLength = $('armLength').value;
        updateRotorOverlay(layout);
    };

    motorMeshes = motorNodes;
    fcMesh = fcNodes;
    bakeSkyOcclusion(droneGroup, 0.1, kitHeight(kit.top));
    droneGroup.updateMatrixWorld(true);
    bodyParts = [];
    droneGroup.children.forEach(node => {
        if (node.userData.bodyPart) bodyParts.push({ name: node.userData.bodyPart, node, ...new THREE.Box3().setFromObject(node) });
    });
    buildBatteryGroup = buildKitBattery;
    syncBatteryGeometry();

    // Remember what config this geometry was built from
    builtConfig = {
        size,
        armLength: $('armLength').value,
        bladeCount,
        propDiameter: $('propDiameter').value,
        propPitch: $('propPitch').value,
        batCap: $('batCapacity').value,
        batS: $('batS').value,
        motorAmps: $('motorAmps').value,
        motor: currentMotor()
    };
}

function onResize() {
    const c = $('viewer');
    if (!renderer || flightRunning || !c.clientWidth || !c.clientHeight) return;
    camera.aspect = c.clientWidth / c.clientHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(c.clientWidth, c.clientHeight);
    if (composer) composer.setSize(c.clientWidth, c.clientHeight);
    if (viewerMode !== 'showcase') frameInspectionView();
}


// ===== SIMULATION =====
const TAG = { ok: '通過', warn: '提醒', danger: '風險' };
const NUM_IDS = ['customKV','motorAmps','escAmps','batCapacity','batC','batRi','motorEff','droneWeight'];


function fieldError(input) {
    const { badInput, rangeUnderflow, rangeOverflow, stepMismatch } = input.validity;
    if (badInput || !Number.isFinite(input.valueAsNumber)) return '請輸入數字。';
    if (rangeUnderflow || rangeOverflow) return `請輸入 ${input.min} 至 ${input.max}。`;
    if (stepMismatch) return `請從 ${input.min} 起以 ${input.step} 為間距調整。`;
    return '';
}

function showFieldError(input, error) {
    const id = `${input.id}Error`;
    let hint = $(id);
    if (!hint && error) {
        hint = document.createElement('span');
        hint.id = id;
        hint.className = 'field-error';
        input.closest('.field-row').after(hint);
    }
    if (hint) { hint.textContent = error; hint.hidden = !error; }
    input.classList.toggle('bad', Boolean(error));
    input.setAttribute('aria-invalid', String(Boolean(error)));
    if (error) input.setAttribute('aria-describedby', id);
    else input.removeAttribute('aria-describedby');
}

function updateModelPreview(config) {
    const size = config.sizeType;
    const diameter = Number(config.propDiameter === 'auto' ? size : config.propDiameter);
    const kit = currentKit();
    const layout = kit && kitLayout(kit, Number(config.armLength), diameter);
    const propOverlap = layout !== null && layout.clearanceMm <= 0;
    $('armControls').hidden = !kit?.adjustable;
    const gapText = updateQuickPanel(layout, config);
    if (layout) {
        const clearance = $('propClearance');
        clearance.className = 'help ' + $('quickGap').className;
        setReading(clearance, gapText);
        renderPropPlan(layout, propOverlap, guardSpec(config));
    }
    const changingMotor = dragSample?.field === 'motorAmpsSlider' && layout && droneGroup;
    const changingBattery = dragSample?.field === 'capSlider' && layout && droneGroup;
    const rebuild = has3D && scene && !changingMotor && needsRebuild(size);
    if (rebuild) buildDrone(size);
    if (droneGroup && modelLoaded) {
        if (layout) {
            if (!changingBattery) syncBatteryGeometry();
            if (kit.adjustable && builtConfig.armLength !== config.armLength) moveProceduralArms?.(layout);
        }
        syncPropellerGeometry(size, layout);
        syncGuards(config);
        syncGps(config);
    }
    if (rebuild) frameInspectionView();
    updateViewerTools();
    if (changingMotor || changingBattery) $('hudHint').textContent = '放開滑桿後更新零件外觀';
    updatePropGeometryHints(layout);
    const obstructedParts = droneGroup && !changingMotor && !changingBattery ? bodyParts.filter(part => rotorMounts.some(({ position, unitsPerInch }) =>
        diskIntersectsPart(position, diameter * unitsPerInch / 2, 0.06 * unitsPerInch, part))) : [];
    const bodyOverlap = obstructedParts.length > 0;
    const names = [...new Set(bodyParts.map(part => part.name))].join('、');
    const conflicts = [...new Set(obstructedParts.map(part => part.name))].join('、');
    $('bodyClearance').textContent = bodyOverlap ? `可能與槳盤交會：${conflicts}`
        : droneGroup && names ? `槳盤與${names}包圍盒未交會。` : '';
    if (changingMotor || changingBattery) $('bodyClearance').textContent = '放開滑桿後重新檢查機身間距。';
    if (!kit?.adjustable && droneGroup && names) {
        $('propGeometryHint').textContent += ' ' + $('bodyClearance').textContent + (kit ? '' : ' 僅供模型預覽。');
    }
    $('bodyClearance').classList.toggle('danger', bodyOverlap);

    const guard = changingMotor || changingBattery ? null : guardFit(config, layout);
    return { guard, propOverlap, bodyOverlap, overlapMm: propOverlap ? Math.abs(layout.clearanceMm) : 0, conflicts };
}

const FIELD_NAMES = { armValue: '機臂長度', customKV: 'KV 值', motorAmps: '單顆電流上限', escAmps: '電調額定電流',
    batCapacity: '電池容量', batC: '放電倍率', batRi: '單芯內阻', motorEff: '推力效率', droneWeight: '全機重量' };
const LOAD_NAMES = { 100: '滿載情境', 55: '高負載情境', 35: '中負載情境', 22: '低負載情境' };
// Settings groups, with the fields and checks that belong to each.
const GROUPS = {
    Frame: { fields: [], checks: ['fc'] },
    Prop: { fields: ['armValue'], checks: ['prop', 'propOverlap', 'bodyOverlap', 'guard'] },
    Motor: { fields: ['customKV', 'motorAmps'], checks: ['motor'] },
    Esc: { fields: ['escAmps'], checks: ['esc'] },
    Bat: { fields: ['batCapacity', 'batC', 'batRi'], checks: ['bat', 'sag'] },
    Weight: { fields: ['motorEff', 'droneWeight'], checks: ['tw'] }
};

function renderGuardOption(config) {
    $('gps').checked = gps;
    $('openFlight').disabled = !currentValidConfig();
    $('gpsInfo').textContent = gps ? `試飛時放開搖桿會停在原地，也能自動返航。總重約 ${totalWeight(config)} g。`
        : '試飛時放開搖桿仍會滑行，也會被風吹偏。';
    const offered = Object.hasOwn(GUARDS, selectedPreset), spec = guardSpec(config);
    $('propGuard').checked = propGuard;
    $('guardOption').hidden = !offered;
    $('guardInfo').textContent = spec ? `四框一體，約 ${spec.weight} g，裝上後總重約 ${totalWeight(config)} g。重量依外型和 PA12 尼龍估計，風阻與推力變化未計入。防撞框只能減輕碰撞，飛行時仍要與人保持距離。`
        : selectedPreset === 'freestyle4s' ? '適合練習時使用。裝上後會變重。' : '適合室內練習。';
    $('guardColors').hidden = !spec;
    $('guardWeight').hidden = !spec;
    $('guardWeight').textContent = spec ? `不含防撞框。加上防撞框後約 ${totalWeight(config)} g，估算以此計算。` : '';
}

function renderSummaries(c) {
    const summaries = {
        Frame: `${c.sizeType} 吋，${c.batS}S${hasGps(c) ? '，GPS' : ''}`,
        Prop: `${c.propDiameter === 'auto' ? c.sizeType : c.propDiameter} × ${Number(c.propPitch).toFixed(1)}，${bladeCount} 葉`,
        Motor: `${c.customKV}KV，${c.motorAmps}A`, Esc: `${c.escAmps}A，最高 ${c.fcMaxS}S`,
        Bat: `${c.batCapacity}mAh，${c.batC}C`, Weight: `${Number(c.motorEff).toFixed(1)} g/W，${totalWeight(c)} g`
    };
    for (const group in summaries) $('sum' + group).textContent = summaries[group];
}

// Chinese and Latin text get a space between them.
const spaced = (verb, name) => verb + (/^[A-Z]/.test(name) ? ' ' : '') + name;

function setBadge(group, level, text) {
    const badge = $('badge' + group);
    badge.hidden = !text;
    badge.textContent = text;
    badge.className = level === 'danger' ? 'bad' : '';
}

// Replaced only when it changes, so a focused button survives unrelated updates.
let issuesHtml = null;
function updateSagChange() {
    const output = $('sagChange');
    output.hidden = sagBefore === null || currentSag === null;
    output.textContent = output.hidden ? '' : `電壓壓降 ${sagBefore.toFixed(1)}% → ${currentSag.toFixed(1)}%`;
}

function renderIssues(entries) {
    const html = entries.join('');
    if (html === issuesHtml) return;
    issuesHtml = html;
    $('alertList').innerHTML = html;
    $('diagList').innerHTML = entries[0] || '';
    $('otherIssues').hidden = entries.length < 2;
    $('otherCount').textContent = `其他提醒 ${entries.length - 1}`;
    $('extraIssues').innerHTML = entries.slice(1).join('');
    $('quickAlerts').hidden = !entries.length;
    $('quickAlertText').textContent = entries.length ? `${entries.length} 項提醒` : '';
}

function issueHtml(title, value, message, level, actions) {
    return `<li><div class="row"><b>${title}</b><strong class="${level === 'danger' ? 'bad' : ''}">${value}</strong></div><p>${message}</p><div class="issue-actions">${actions}</div></li>`;
}

function showInvalidFields(errors) {
    clearTimeout(saveTimer);
    commitConfig();
    $('saveStatus').textContent = '尚未儲存';
    $('gradeText').className = 'verdict bad';
    $('gradeText').textContent = `${errors.length} 個欄位需要修正`;
    $('gradeSub').textContent = '修正後會重新顯示檢查與估算。';
    renderIssues(errors.map(({ id, error }) => issueHtml(FIELD_NAMES[id], $(id).value || '未填', error, 'danger',
        `<button type="button" class="link" data-fix="${id}">${spaced('前往', FIELD_NAMES[id])}</button>`)));
    for (const [group, { fields }] of Object.entries(GROUPS)) {
        const bad = errors.some(({ id }) => fields.includes(id));
        setBadge(group, 'danger', bad ? '需修正' : '');
        if (bad) $('sum' + group).textContent = '';
    }
    $('heroSub').textContent = `${spaced('修正', errors.map(({ id }) => FIELD_NAMES[id]).join('、'))}後更新，3D 維持上一個有效配置`;
    for (const id of ['ftAggressive', 'ftNormal', 'ftCruise', 'barRatio', 'barTime']) $(id).textContent = '—';
    $('barCheck').className = 'bad';
    $('barCheck').textContent = `${errors.length} 欄需修正`;
}

let manualChecks = [];
function updateSimulation() {
    const errors = [];
    NUM_IDS.forEach(id => {
        const input = $(id);
        const error = fieldError(input);
        showFieldError(input, error);
        if (error) errors.push({ id, error });
    });
    const hasAdjustableArms = currentKit()?.adjustable;
    const armError = hasAdjustableArms ? fieldError($('armValue')) : '';
    showFieldError($('armValue'), armError);
    if (armError) errors.unshift({ id: 'armValue', error: armError });
    const invalid = errors.length > 0;
    updatePresetStatus();
    renderSummaries(getConfig());
    renderMotorChoice();
    document.querySelector('main').toggleAttribute('data-invalid', invalid);
    $('results').toggleAttribute('data-invalid', invalid);
    $('viewer').toggleAttribute('data-invalid', invalid);
    if (invalid) {
        $('sideChange').hidden = $('quickChange').hidden = $('tipMeasure').hidden = true;
        $('quickGap').textContent = '請修正輸入';
        currentSag = null;
        updateSagChange();
        $('tabletRatio').textContent = '—';
        for (const id of ['resultTime', 'resultRatio', 'resultCurrent']) $(id).textContent = '—';
        $('mobileStatus').setAttribute('aria-label', '查看檢查結果');
        $('gapWarning').hidden = $('extendArm').hidden = $('reduceProp').hidden = true;
        showInvalidFields(errors);
        evaluateCrashNarrative([]);
        $('buildComparison').hidden = true;
        $('lastChange').hidden = true;
        return;
    }

    const config = getConfig();
    const size   = config.sizeType;
    const batS   = Number(config.batS);
    const kv     = Number(config.customKV);
    const mAmps  = Number(config.motorAmps);
    const escA   = Number(config.escAmps);
    const cap    = Number(config.batCapacity);
    const cRate  = Number(config.batC);
    const weight = totalWeight(config);
    const pitch  = Number(config.propPitch);
    const fcMaxS = Number(config.fcMaxS);

    const { guard, propOverlap, bodyOverlap, overlapMm, conflicts } = updateModelPreview(config);
    renderGuardOption(config);
    const { maxV, nomV, rpm, tipSpeed, tipKv, batAh, maxDis, totA, peakA, chargedA, reqDis, reqEsc, loadPercent,
        load, vsag, actualV, pwr, thr1, sagPct, totThr, twRatio, kvMax, kvMin, levels, score } = calculatePerformance(config);
    rpmGlobal = rpm;
    $('loadAssumption').textContent = `${loadPercent}% × 滿油門 ${load.fullCurrent.toFixed(1)} A，估算每顆 ${load.motorCurrent.toFixed(1)} A、全機 ${load.current.toFixed(1)} A。電調與電池規格檢查採用馬達電流上限，若滿電全油門更高則採用後者。`;
    $('propEstimateNote').textContent = '轉速、槳徑、螺距和葉片數都會影響推力與耗電，依原廠滿油門台架數據推算。實測參照另列。';
    const sample = matchedBench(config);
    $('benchStatus').textContent = sample
        ? `EMAX ECO II 2306 ${sample.kv}KV ＋ ${sample.prop} 三葉，滿油門台架：${sample.voltage} V、${sample.current} A、單顆 ${sample.thrust} g。單顆實測效率 ${(sample.thrust / (sample.voltage * sample.current)).toFixed(2)} g/W。工況估算另計。`
        : '選擇原廠測試組合後套用。變更馬達、電池串數或槳規格後，僅顯示相符的樣本。';

    let currentRows = '';
    const flight = estimateEndurance(config);
    for (const [id, scenario, name] of [['ftCruise', flight.cruise, '平穩巡航'], ['ftNormal', flight.normal, '一般飛行'], ['ftAggressive', flight.hard, '激烈飛行']]) {
        setReading($(id), flightMinutes(scenario));
        currentRows += `<dt>${name}全機電流</dt><dd>${scenario.current === null ? '—' : `${scenario.current.toFixed(1)} A`}</dd>`;
    }
    $('flightAssumption').textContent = `續航依全機重量（含電池）和槳徑估算：懸停約 ${Math.round(flight.hoverPower)} W，巡航取 ${FLIGHT.cruise} 倍、一般飛行 ${FLIGHT.normal} 倍，另加機上設備 ${FLIGHT.electronics} W。激烈飛行取滿油門電流的 ${FLIGHT.hardShare * 100}%。動力效率假設 ${FLIGHT.efficiency * 100}%，電池用到剩 ${Math.round(100 - FLIGHT.usable * 100)}%。風、溫度、電池老化和飛法都會改變實際時間。`;
    for (const id of ['resultTime', 'barTime']) setReading($(id), flightMinutes(flight.normal));
    setReading($('resultCurrent'), load.inRange ? load.current.toFixed(1) + ' A' : '—');

    const { sag: sagLv, motor: rpmLv, prop: propLv, esc: escLv, fc: fcLv, bat: batLv, tw: twLv } = levels;
    const motorDanger = rpmLv === 'danger', propDanger = propLv === 'danger',
          escDanger = escLv === 'danger', fcDanger = fcLv === 'danger', batDanger = batLv === 'danger';

    const R = Math.round(rpm).toLocaleString();
    const checks = [];
    const add = (id, t, lv, v, m) => checks.push({ id, t, lv, v, m });
    if (propOverlap) add('propOverlap', '螺旋槳干涉', 'danger', `重疊 ${overlapMm.toFixed(1)} mm`, currentKit().adjustable ? '相鄰槳盤重疊或接觸。增加機臂長度或縮小槳徑。' : '相鄰槳盤重疊或接觸。這台機架的機臂長度固定，請縮小槳徑。');
    if (bodyOverlap) add('bodyOverlap', '槳盤與機身', 'danger', '可能干涉', `槳盤與${conflicts}的包圍盒交會，請在俯視與側視確認。`);
    if (guard && !propOverlap) {
        const heavy = currentKit().adjustable, blocked = guard.tipGap <= 0 || guard.room < 0 || guard.conflicts;
        const close = guard.tipGap < 2;
        add('guard', '防撞框', blocked ? 'danger' : heavy || close ? 'warn' : 'ok',
            guard.tipGap <= 0 ? '槳太大' : guard.room < 0 ? `重疊 ${Math.abs(guard.room).toFixed(1)} mm` : guard.conflicts ? '可能干涉' : `槳尖距框 ${guard.tipGap.toFixed(1)} mm`,
            guard.tipGap <= 0 ? `防撞框是照 ${guard.prop} 吋槳做的，請縮小槳徑或取消防撞框。`
          : guard.room < 0 ? '機臂太短，四個框會重疊。請增加機臂長度或取消防撞框。'
          : guard.conflicts ? `防撞框與${guard.conflicts}的包圍盒交會，請在俯視與側視確認。`
          : close ? `增重約 ${guard.weight} g，槳尖離框太近，建議縮小槳徑。`
          : heavy ? `增重約 ${guard.weight} g，花飛動作會較遲鈍。` : `增重約 ${guard.weight} g，裝得下。`);
    }
    add('motor', '馬達轉速', rpmLv, `${R} RPM`,
        rpmLv === 'danger' ? `超出轉速檢查門檻。KV 降到 ${tipKv} 以下，或改用較低電壓的電池。`
      : rpmLv === 'warn'   ? '轉速偏高，注意散熱。'
      : `槳尖約 ${Math.round(tipSpeed)} m/s，通過目前的轉速規則。`);
    add('prop', '槳 / KV 搭配', propLv, `${kv} KV`,
        propLv === 'danger' ? `滿電全油門每顆約 ${chargedA.toFixed(1)} A，超過馬達上限 ${mAmps} A。KV 降到 ${kvMax} 以下，或改用較小、螺距較低的槳。`
      : propLv === 'warn'   ? `滿電全油門每顆約 ${chargedA.toFixed(1)} A，略高於馬達上限 ${mAmps} A。建議 KV 降到 ${kvMax} 以下。`
      : `滿電全油門每顆約 ${chargedA.toFixed(1)} A，馬達上限 ${mAmps} A，負載合理。`);
    add('esc', '電調容量', escLv, `${escA} A`,
        escLv === 'danger' ? `低於馬達滿載的 ${peakA} A，可能超出電調能力。請換成 ${Math.ceil(reqEsc)} A 以上。`
      : escLv === 'warn'   ? `餘裕不足，建議換成 ${Math.ceil(reqEsc)} A（馬達 ${peakA} A × 1.2）。`
      : `需要 ${Math.ceil(reqEsc)} A，容量足夠。`);
    add('fc', '飛控電壓', fcLv, `${batS}S，上限 ${fcMaxS}S`,
        fcLv === 'danger' ? '電池超過飛控上限，請核對實際供電規格。' : '電壓相容。');
    add('bat', '電池放電', batLv, `${maxDis.toFixed(0)} A`,
        maxDis < totA ? `低於馬達總需求 ${totA} A，可能超出放電能力。請換 ${Math.ceil(totA/batAh)}C 以上。`
      : maxDis < reqDis ? `未達 1.2 倍安全餘裕（需 ${reqDis.toFixed(0)} A），可能出現額外壓降。建議換 ${Math.ceil(reqDis/batAh)}C 以上。`
      : `需要 ${reqDis.toFixed(0)} A，放電充足。`);
    add('tw', '推重比', twLv, twRatio.toFixed(2),
        twLv === 'danger' ? '低於目前的推重比門檻。'
      : twLv === 'warn'   ? '適合柔和航拍，花飛會吃力。'
      : twRatio > 9.0     ? '競速等級的動力，油門收著用。'
      : '動力充沛，適合花式飛行。');
    add('sag', '電壓壓降', sagLv, `${sagPct.toFixed(1)}%`,
        sagLv === 'danger' ? `工況電壓估算為 ${actualV.toFixed(2)} V，推力明顯下降。請換低內阻電池（每芯 5 mΩ 以下）或降低串數。`
      : sagLv === 'warn'   ? '壓降略高，建議換低內阻電池。'
      : '在合理範圍內。');

    const order = { danger: 0, warn: 1, ok: 2 };
    const sorted = checks.slice().sort((a, b) => order[a.lv] - order[b.lv]
        || Number(b.id === 'propOverlap') - Number(a.id === 'propOverlap')
        || Number(b.id === 'sag') - Number(a.id === 'sag'));
    manualChecks = sorted;
    const passed = checks.filter(c => c.lv === 'ok');
    renderIssues(sorted.filter(c => c.lv !== 'ok').map(c => issueHtml(c.t, c.v, c.m, c.lv,
        c.id === 'propOverlap' ? '<button type="button" class="link" data-inspect="propOverlap">俯視並調整</button>' :
        `<button type="button" class="link" data-fix="${fixFor(c.id)[1]}">${fixFor(c.id)[0]}</button><button type="button" class="link quiet" data-inspect="${c.id}">在 3D 中查看</button>`)));
    $('passList').innerHTML = passed.map(c => `<li><div class="row"><b>${c.t}</b><span>${c.v}</span></div><p>${c.m}</p></li>`).join('');
    $('passCount').textContent = `${passed.length} 項通過`;
    $('passed').hidden = !passed.length;

    const nD = checks.filter(c => c.lv === 'danger').length;
    const nW = checks.filter(c => c.lv === 'warn').length;
    $('scoreVal').textContent = load.inRange ? score : '—';
    const level = nD ? 'bad' : nW ? '' : 'ok';
    $('gradeText').className = `verdict ${level}`;
    $('gradeText').textContent = nD ? `${nD} 項未通過` : nW ? `${nW} 項需要留意` : '通過目前檢查';
    $('gradeSub').textContent = !load.inRange ? '工況超出估算範圍，部分數字無法估算。'
        : nD ? (nW ? `另有 ${nW} 項提醒` : '其他項目都通過')
        : nW ? '沒有未通過的項目' : '沒有需要處理的項目';
    $('barCheck').className = level || 'warn';
    $('barCheck').textContent = propOverlap ? '槳盤干涉' : nD ? `${nD} 項未通過` : nW ? `${nW} 項提醒` : '全部通過';

    for (const [group, { checks: ids }] of Object.entries(GROUPS)) {
        const worst = sorted.find(c => ids.includes(c.id));
        setBadge(group, worst?.lv, !worst || worst.lv === 'ok' ? '' : TAG[worst.lv]);
    }

    // — Hero: thrust/weight —
    $('hero').classList.toggle('alert', twLv === 'danger');
    $('heroNum').innerHTML = load.inRange ? `${twRatio.toFixed(2)}<small>:1</small>` : '—';
    $('heroSub').textContent = load.inRange ? LOAD_NAMES[loadPercent] : '超出估算範圍';
    $('resultRatio').textContent = $('barRatio').textContent = load.inRange ? twRatio.toFixed(2) : '—';
    $('mobileStatus').setAttribute('aria-label', propOverlap ? '槳盤干涉，俯視並調整' : '查看檢查結果');

    // — Context scale: marker position + light up the band we're in —
    const SCALE_MAX = 14;
    $('hsMarker').style.left = `calc(${(Math.min(twRatio, SCALE_MAX) / SCALE_MAX * 100).toFixed(2)}% - 1px)`;
    const band = twRatio < 2 ? 'bad' : twRatio < 4 ? 'warn' : twRatio <= 9 ? 'ok' : 'hot';
    document.querySelectorAll('.scale [data-band]').forEach(s => s.classList.toggle('on', s.dataset.band === band));

    // — Numbers block —
    $('mThrust').innerHTML = load.inRange ? `${(totThr/1000).toFixed(2)}<small> kg</small>` : '—';
    $('mPower').innerHTML = load.inRange ? `${Math.round(pwr)}<small> W</small>` : '—';
    $('mRpm').innerHTML = `${(rpm/1000).toFixed(1)}<small> k rpm</small>`;
    $('sRpm').classList.toggle('bad', rpmLv === 'danger');
    $('mVolt').innerHTML = load.inRange ? `${actualV.toFixed(1)}<small> V</small>` : '—';

    // — Gauges —
    const lvClass = lv => lv === 'danger' ? 'bad' : lv === 'warn' ? 'warn' : 'ok';
    currentSag = load.inRange ? sagPct : null;
    updateSagChange();
    $('tabletRatio').textContent = `推重比 ${$('resultRatio').textContent}`;
    if (!$('quickAlerts').hidden) {
        const first = sorted[0];
        $('quickAlertText').textContent = `${first.t} ${first.v}${nD + nW > 1 ? ' +' + (nD + nW - 1) : ''}`;
        $('quickAlerts').classList.toggle('bad', first.lv === 'danger');
    }
    $('sagVal').textContent = load.inRange ? `−${vsag.toFixed(2)}V · ${sagPct.toFixed(1)}%` : '≥ 50%';
    $('sagBarFill').className = lvClass(sagLv);
    $('sagBarFill').style.transform = `scaleX(${Math.min(1, sagPct / 30).toFixed(3)})`;
    $('sagNote').textContent = load.inRange ? `標稱 ${nomV.toFixed(1)} V → 工況 ${actualV.toFixed(2)} V`
        : '預估壓降超過標稱電壓的一半，已超出估算範圍。';

    let a = 0;
    if (twRatio <= 1) {
        $('altInfo').textContent = '推重比 ≤ 1，無法起飛';
    } else {
        a = Math.min(100, Math.round(((twRatio - 1) / 11) * 100));
        const saving = Math.round(weight * 0.1);
        $('altInfo').textContent = `減重 ${saving}g 約可提升 ${((saving / weight) * a * 0.9).toFixed(1)}%`;
    }
    altScoreGlobal = a;
    $('altVal').textContent = a + '%';
    $('altBarFill').className = (a > 60 ? 'ok' : a > 30 ? 'warn' : 'bad');
    $('altBarFill').style.transform = `scaleX(${a / 100})`;

    const propInch = Number(config.propDiameter === 'auto' ? size : config.propDiameter);

    // — The math —
    $('thrustCalcDisplay').innerHTML = load.inRange ?
        `<dt>標稱電壓</dt><dd>${nomV.toFixed(1)} V</dd>` +
        `<dt>工況壓降</dt><dd>−${vsag.toFixed(2)} V · ${sagPct.toFixed(1)}%</dd>` +
        `<dt>估算電壓</dt><dd>${actualV.toFixed(2)} V</dd>` +
        `<dt>單顆估算功率</dt><dd>${Math.round(pwr)} W</dd>` +
        `<dt>單顆推力</dt><dd>${Math.round(thr1)} g</dd>` +
        `<dt>總推力</dt><dd>${Math.round(totThr)} g</dd>` +
        `<dt>全機重量</dt><dd>${weight} g</dd>` +
        `<dt>推重比</dt><dd>${twRatio.toFixed(2)}</dd>` +
        `<dt>空載轉速</dt><dd>${maxV.toFixed(1)} V × ${kv} KV</dd>` + currentRows
        : '<dt>工況</dt><dd>超出估算範圍</dd>';

    // — Prop/KV —
    const bladeTxt = { 2: '2 葉（高效低阻）', 3: '3 葉（主流）', 4: '4 葉（高扭力）' };
    const pitchRec = kv > 2500 ? '低螺距 3.0–4.0"' : kv > 1800 ? '中螺距 4.0–4.5"' : '高螺距 4.5–5.1"';
    const real = propModel(), paired = real && propInch === Number(PRESETS[selectedPreset].diameter)
        && pitch === real.pitch && bladeCount === real.blades;
    $('propRecommend').textContent = paired ? '' : `建議 ${propInch}" 槳，${pitchRec}，${bladeTxt[bladeCount]}`;
    $('propInfo').textContent = !real ? '' : paired ? `葉形參照 ${real.name}。` : `葉形參照 ${real.name}，已依目前設定調整。`;
    $('propSource').hidden = !real;
    if (real) $('propSource').href = real.url;

    const kvHint = $('kvHint');
    const kvRange = `建議 ${kvMin}–${kvMax} KV`;
    kvHint.className = kv > kvMax * 1.07 ? 'help over' : kv > kvMax || kv < kvMin * 0.85 ? 'help caution' : 'help';
    kvHint.textContent = kv > kvMax ? `高於${kvRange}` : kv < kvMin * 0.85 ? `低於${kvRange}` : kvRange;

    updateDroneColors({ motorDanger, propDanger, escDanger, fcDanger, batDanger });
    evaluateCrashNarrative(sorted);

    // ===== slider recommended zones =====
    setZone('kvSlider',  { min: kvMin, max: kvMax });
    setZone('escSlider', { min: Math.ceil(reqEsc), max: parseFloat($('escSlider').max) });
    // battery C: need maxDis >= reqDis → C >= reqDis / batAh
    const minC = Math.ceil(reqDis / batAh);
    setZone('cSlider',   { min: minC, max: parseFloat($('cSlider').max) });
    // battery internal resistance: lower is better; "ok" band is 1–5 mΩ
    setZone('riSlider',  { min: parseFloat($('riSlider').min), max: 5 });

    saveConfig(config);
    renderBuildComparison();
    if (performanceReadings.analysis === null) {
        performanceReadings.analysis = performance.now();
        showPerformanceReadings();
    }
}

// ===== CRASH NARRATIVE STATE MACHINE =====
// Phases: nominal → zoom (1s) → incident (2s) → tumble (2s) → impact (1s) → autopsy
const PHASE_FRAMES = { zoom: 60, incident: 120, tumble: 120, impact: 60 };
const CS = {
    phase: 'nominal', frame: 0,
    suspect: null,
    camFrom: null, camTo: null, lookFrom: null, lookTo: null,
    angVel: null,
};

const AUTOPSY_META = {
    motor: {
        label: '馬達過熱燒毀',
        narr: '理論空載轉速超出目前的檢查門檻，馬達可能過熱或受損。',
        node: () => motorNodes[2] || motorNodes[0],
        fix: (s) => '比對輸入的 KV 和電壓。這組電壓對應的程式檢查門檻約為 <b>' + s.kvSafe + ' KV</b>。',
    },
    prop: {
        label: '馬達扭矩超載',
        narr: 'KV 與螺距組合觸發負載提醒，實際電流與溫升需要測試資料。',
        node: () => propNodes[0],
        fix: (s) => '降 KV 到 <b>' + s.kvSafe + '</b> 以下，或改用螺距較低的槳。',
    },
    esc: {
        label: '電調燒毀',
        narr: '估算需求超過輸入的電調額定電流，可能出現過熱或保護。',
        node: () => componentGroups().esc[0],
        fix: (s) => '升級到 <b>' + s.escNeed + 'A</b> 以上的電調（馬達 ' + s.motorA + 'A × 1.2）。',
    },
    fc: {
        label: '飛控被電壓擊穿',
        narr: '輸入的電池串數超過飛控設定上限，可能損壞供電元件。',
        node: () => componentGroups().fc[0],
        fix: (s) => '核對飛控標示是否支援所選的 <b>' + s.batS + 'S</b> 電池。',
    },
    bat: {
        label: '電池熱失控',
        narr: '估算需求超過輸入的電池放電能力，可能壓降或過熱。',
        node: () => batNodes[0],
        fix: (s) => '換 <b>' + s.cNeed + 'C</b> 以上的電池。目前 ' + s.cHave + 'C × ' + s.cap + 'mAh 無法支撐這組馬達。',
    },
    tw: {
        label: '動力不足墜機',
        narr: '估算推重比低於目前的檢查門檻，應重新檢查動力配置。',
        node: () => motorNodes[0],
        fix: (s) => '減重 <b>' + Math.round(parseFloat($('droneWeight').value) * 0.15) + 'g</b>，或改用 KV 較高、槳徑較大的配置。',
    },
    sag: {
        label: '電壓崩潰',
        narr: '估算壓降超出目前的檢查門檻，可能影響可用功率。',
        node: () => batNodes[0],
        fix: (s) => '換內阻 <b>≤ 4 mΩ/芯</b> 的新電池。老電池內阻高，請直接換掉。',
    },
};

function worldPosOf(node, out) {
    out = out || new THREE.Vector3();
    if (!node) { out.set(0, 1, 0); return out; }
    node.updateMatrixWorld(true);
    return node.getWorldPosition(out);
}
function computeSuspectSnapshot(key) {
    const batS   = $('batS').value;
    const { kvMax: kvSafe, peakA } = calculatePerformance(getConfig());
    const cap    = parseFloat($('batCapacity').value);
    const totA   = peakA * 4;
    const reqDis = totA * 1.2;
    return {
        batS, motorA: peakA, kvSafe,
        escNeed: Math.ceil(peakA * 1.2),
        cNeed:   Math.ceil(reqDis / (cap / 1000)),
        cHave:   $('batC').value,
        cap:     cap,
    };
}

let riskDemoKey = null;
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
function startCrashSequence(key) {
    const meta = AUTOPSY_META[key];
    const focusNode = meta?.node();
    if (!camera || !droneGroup || !focusNode || key !== riskDemoKey || reducedMotion.matches || viewerMode !== 'showcase') return;
    CS.phase = 'zoom'; CS.frame = 0;
    const target = worldPosOf(focusNode);
    CS.suspect = { key, meta, target };

    if (controls) controls.enabled = false;
    CS.camFrom  = camera.position.clone();
    CS.lookFrom = controls ? controls.target.clone() : new THREE.Vector3(0, 2, 0);

    const dir = CS.camFrom.clone().sub(target).normalize();
    CS.camTo  = target.clone().add(dir.multiplyScalar(5.5)).add(new THREE.Vector3(0, 1.2, 0));
    CS.lookTo = target.clone();

    CS.angVel = new THREE.Vector3();

    showCrashHud(`風險示意 · ${meta.label}`, '鏡頭聚焦相關零件');
    hideAutopsy(); hideReplay();
}

function advancePhase(next) {
    CS.phase = next; CS.frame = 0;
    if (next === 'incident') {
        setCrashCaption(CS.suspect.meta.narr);
    } else if (next === 'tumble') {
        setCrashCaption('示意情境：失去控制');
        CS.camFrom  = camera.position.clone();
        CS.lookFrom = controls.target.clone();
        CS.camTo  = new THREE.Vector3(14, 10, 20);
        CS.lookTo = new THREE.Vector3(0, 2, 0);
    } else if (next === 'impact') {
        setCrashCaption('示意情境：接觸地面');
    } else if (next === 'autopsy') {
        hideCrashHud();
        showAutopsy();
        showReplay();
    }
}

function exitCrashSequence() {
    CS.phase = 'nominal'; CS.frame = 0; CS.suspect = null;
    hideCrashHud(); hideAutopsy(); hideReplay();
    if (controls) controls.enabled = true;
}

function showCrashHud(label, caption) {
    $('crashHud').classList.add('on');
    $('crashTag').textContent = label;
    setCrashCaption(caption);
}
function setCrashCaption(txt) { $('crashCaption').textContent = txt; }
function hideCrashHud() { $('crashHud').classList.remove('on'); }
function showReplay()   { $('replayChip').classList.add('on'); }
function hideReplay()   { $('replayChip').classList.remove('on'); }
function showAutopsy()  {
    const S = CS.suspect; if (!S) return;
    const meta = S.meta;
    const snap = computeSuspectSnapshot(S.key);
    $('autopsyTitle').textContent = `風險示意 · ${meta.label}`;
    $('autopsySub').innerHTML   = meta.narr;
    $('autopsyTimeline').innerHTML = '<li><span class="t">判定</span><span>輸入值觸發檢查規則</span></li>'
        + '<li><span class="t">示意</span><span>畫面展示一種可能的故障情境</span></li>';
    $('autopsyFix').innerHTML = meta.fix(snap);
    $('autopsy').classList.add('on');
}
function hideAutopsy() { $('autopsy').classList.remove('on'); }

function closeAutopsy() { exitCrashSequence(); }
function replayCrash() {
    if (!CS.suspect || CS.suspect.key !== riskDemoKey) return;
    startCrashSequence(CS.suspect.key);
}

function evaluateCrashNarrative(sortedChecks) {
    const check = !reducedMotion.matches && droneGroup
        && sortedChecks.find(c => c.lv === 'danger' && AUTOPSY_META[c.id]?.node());
    riskDemoKey = check ? check.id : null;
    $('riskDemo').hidden = !riskDemoKey || viewerMode !== 'showcase';
    if (CS.phase !== 'nominal' && CS.suspect?.key !== riskDemoKey) exitCrashSequence();
}

// ===== CAMERA / DRONE POSE PER PHASE =====
function lerp3(from, to, k) { return from.clone().lerp(to, k); }
function easeInOut(t) { return t < 0.5 ? 2*t*t : 1 - Math.pow(-2*t+2, 2)/2; }

function nominalTick() {
    const targetY = (altScoreGlobal / 100) * 12 + Math.sin(frame * 0.022) * 0.3;
    currentDroneY += (targetY - currentDroneY) * 0.025;
    droneGroup.position.y = currentDroneY;
    droneGroup.position.x = 0;
    droneGroup.rotation.y = frame * 0.006;
    droneGroup.rotation.x = 0; droneGroup.rotation.z = 0;
    camera.position.y += ((currentDroneY + 15) - camera.position.y) * 0.03;
    if (controls) controls.target.y += (currentDroneY - controls.target.y) * 0.03;
    propAngle += Math.max(0.06, Math.min(0.45, (rpmGlobal - 10000) / 40000 * 0.39 + 0.06));
    rotatePropellers();
}

function zoomTick() {
    const t = easeInOut(CS.frame / PHASE_FRAMES.zoom);
    camera.position.copy(lerp3(CS.camFrom, CS.camTo, t));
    if (controls) controls.target.copy(lerp3(CS.lookFrom, CS.lookTo, t));
    propAngle += 0.4;
    rotatePropellers();
    $('crashTimer').textContent = (CS.frame / 60).toFixed(1) + 's';
    if (CS.frame >= PHASE_FRAMES.zoom) advancePhase('incident');
}

function incidentTick() {
    // Continue the orbit from where the zoom ended, so the view does not jump.
    const pivot = CS.lookTo, start = CS.camTo.clone().sub(pivot);
    const r = Math.hypot(start.x, start.z), w = Math.atan2(start.z, start.x) + CS.frame * 0.004;
    camera.position.x = pivot.x + Math.cos(w) * r;
    camera.position.z = pivot.z + Math.sin(w) * r;
    if (controls) controls.target.copy(pivot);
    droneGroup.position.x = (Math.random() - .5) * 0.08;
    droneGroup.rotation.z = Math.sin(CS.frame * 0.25) * 0.05;
    propAngle += 0.5;
    rotatePropellers();
    if (CS.frame % 3 === 0) emitSmoke(pivot, 2);
    if (CS.frame % 2 === 0 && CS.frame < 60) emitSparks(pivot, 2);
    $('crashTimer').textContent = ((PHASE_FRAMES.zoom + CS.frame) / 60).toFixed(1) + 's';
    if (CS.frame >= PHASE_FRAMES.incident) advancePhase('tumble');
}

function tumbleTick() {
    camera.position.copy(lerp3(camera.position, CS.camTo, 0.05));
    if (controls) controls.target.copy(lerp3(controls.target, CS.lookTo, 0.05));
    CS.angVel.x += 0.003;
    CS.angVel.z += 0.002;
    droneGroup.rotation.x += CS.angVel.x;
    droneGroup.rotation.z += CS.angVel.z;
    droneGroup.position.y -= 0.02 + CS.frame * 0.004;
    droneGroup.position.x += 0.015;
    propAngle += Math.max(0.02, 0.5 - CS.frame * 0.004);
    rotatePropellers();
    if (CS.frame % 2 === 0) emitSmoke(worldPosOf(CS.suspect.meta.node()), 1);
    $('crashTimer').textContent = ((PHASE_FRAMES.zoom + PHASE_FRAMES.incident + CS.frame) / 60).toFixed(1) + 's';
    if (CS.frame >= PHASE_FRAMES.tumble || droneGroup.position.y < -0.4) advancePhase('impact');
}

function impactTick() {
    if (CS.frame === 0) {
        const p = droneGroup.position.clone();
        p.y = -0.4;
        emitDebris(p, 14);
        emitSmoke(p, 6);
        emitSparks(p, 10);
    }
    droneGroup.position.y = -0.4 + (Math.random() - .5) * 0.04;
    droneGroup.position.x += (Math.random() - .5) * 0.03;
    droneGroup.rotation.x += (0.3 - droneGroup.rotation.x) * 0.05;
    droneGroup.rotation.z += (-0.2 - droneGroup.rotation.z) * 0.05;
    if (CS.frame % 6 === 0) emitSmoke(droneGroup.position, 1);
    $('crashTimer').textContent = ((PHASE_FRAMES.zoom + PHASE_FRAMES.incident + PHASE_FRAMES.tumble + CS.frame) / 60).toFixed(1) + 's';
    if (CS.frame >= PHASE_FRAMES.impact) advancePhase('autopsy');
}

function autopsyTick() {
    camera.position.x += Math.sin(frame * 0.004) * 0.004;
}

function canRender(tabHidden, inViewport, lostContext) { return !tabHidden && inViewport && !lostContext; }

function resetFrameSample() {
    frameWindow = 0;
    frameCount = 0;
    performanceReadings.fps = null;
}

function updateRenderingState() {
    const active = renderer && canRender(document.hidden, viewerVisible && !flightRunning, contextLost);
    if (!active && renderRequest) {
        cancelAnimationFrame(renderRequest);
        renderRequest = 0;
        resetFrameSample();
        dragSample = null;
    }
    if (active && !renderRequest) {
        renderRequest = requestAnimationFrame(animate);
        if (droneGroup && modelLoaded === 'procedural' && !dragSample) scheduleSimulation();
    }
    const status = $('perfStatus');
    status.textContent = renderer && !active ? '3D 預覽目前暫停。' : '幾何與貼圖是資源件數，幀率為本頁的即時取樣。';
    showPerformanceReadings();
}
document.addEventListener('visibilitychange', updateRenderingState);

function showPerformanceReadings() {
    if (!$('performancePanel').open) return;
    const data = performanceReadings;
    const ms = value => value === null ? '—' : `${Math.round(value)} ms`;
    $('perfAnalysis').textContent = ms(data.analysis);
    $('perfFirstModel').textContent = ms(data.firstModel);
    $('perfSwitch').textContent = ms(data.model);
    $('perfAsset').textContent = loadedModelAsset?.startsWith('models-preview/') ? '輕量貼圖'
        : loadedModelAsset?.startsWith('models-full/') ? '完整貼圖'
        : loadedModelAsset?.startsWith('procedural:') ? '參數化模型' : '—';
    $('perfFps').textContent = data.fps === null ? '—' : `${Math.round(data.fps)} FPS`;
    const memory = renderer?.info.memory;
    $('perfResources').textContent = memory ? `${memory.geometries}／${memory.textures}` : '—';
    $('perfDrag').textContent = dragFps === null ? '—' : `${Math.round(dragFps)} FPS`;
    const previous = modelHistory.at(-2), current = modelHistory.at(-1);
    const signed = value => value > 0 ? '+' + value : String(value);
    $('perfDelta').textContent = previous && current
        ? `${signed(current.geometries - previous.geometries)}／${signed(current.textures - previous.textures)}` : '—';
    $('perfHistory').textContent = modelHistory.map(entry => Math.round(entry.duration) + ' ms').join(' · ') || '—';
}

function animate(now) {
    renderRequest = 0;
    if (!renderer || !canRender(document.hidden, viewerVisible && !flightRunning, contextLost)) return;
    renderRequest = requestAnimationFrame(animate);
    frame++;
    if (droneGroup) {
        switch (CS.phase) {
            case 'nominal':
                if (viewerMode === 'showcase' && !reducedMotion.matches) nominalTick();
                break;
            case 'zoom':     zoomTick();     break;
            case 'incident': incidentTick(); break;
            case 'tumble':   tumbleTick();   break;
            case 'impact':   impactTick();   break;
            case 'autopsy':  autopsyTick();  break;
        }
        if (CS.phase !== 'nominal') {
            // controls.update() is paused during the demo, so aim the camera here.
            if (controls) camera.lookAt(controls.target);
            CS.frame++;
        }
    }
    tickParticles();
    if (controls && CS.phase === 'nominal') controls.update();
    if (partOutline && selectedPart) partOutline.update();
    if (composer) composer.render(); else renderer.render(scene, camera);
    if (viewerMode === 'top') positionTipMeasure();
    if (dragSample) dragSample.frames++;
    if (droneGroup && performanceReadings.modelStart !== null) {
        noteModelFrame(performance.now(), renderer.info.memory);
        showPerformanceReadings();
    }
    if (!frameWindow) frameWindow = now;
    else {
        frameCount++;
        if (now - frameWindow >= 1000) {
            performanceReadings.fps = frameCount * 1000 / (now - frameWindow);
            frameWindow = now;
            frameCount = 0;
            showPerformanceReadings();
        }
    }
}

// ===== SLIDER DECORATIONS (fill and recommended zone) =====
function wrapSliders() {
    document.querySelectorAll('input[type="range"]').forEach(s => {
        const wrap = document.createElement('div');
        wrap.className = 'slider-wrap';
        s.parentNode.insertBefore(wrap, s);
        const zone = document.createElement('div');
        zone.className = 'slider-zone';
        zone.hidden = true;
        wrap.append(zone, s);
    });
}

// Positions along the track run from 0 to 1. The stylesheet accounts for the thumb width.
function sliderPosition(s, value) {
    const min = parseFloat(s.min), max = parseFloat(s.max);
    return Math.max(0, Math.min(1, (value - min) / (max - min)));
}

function paintSliderTrack(s) { s.style.setProperty('--v', sliderPosition(s, parseFloat(s.value))); }

// zone data: {min, max} — set per slider by updateSimulation()
const ZONES = {};
function setZone(id, zone) { ZONES[id] = zone; applyZone(id); }
function applyZone(id) {
    const s = document.getElementById(id); if (!s) return;
    const zEl = s.parentNode.querySelector('.slider-zone');
    if (!zEl) return;
    const { min, max } = ZONES[id];
    zEl.hidden = false;
    zEl.style.setProperty('--a', sliderPosition(s, min));
    zEl.style.setProperty('--b', sliderPosition(s, max));
}
function repaintAllSliders() {
    document.querySelectorAll('input[type="range"]').forEach(paintSliderTrack);
    Object.keys(ZONES).forEach(applyZone);
}

document.addEventListener('DOMContentLoaded', function() {
    renderPresetSpecs();
    wrapSliders();
    bindQuickSheet();
    if (!loadConfig()) applyPreset('freestyle4s');
    loadBuildLibrary();
    document.querySelector('.preset-cards').addEventListener('keydown', handlePresetKey);
    for (const id of ['armLength', 'quickArm', 'armValue']) {
        const input = $(id);
        input.addEventListener('pointerdown', startClearanceEdit);
        input.addEventListener('keydown', event => {
            if (!event.repeat && /^(Arrow|Page|Home|End|\d|Backspace|Delete)/.test(event.key)) startClearanceEdit();
        });
    }
    for (const id of ['batRi', 'riSlider']) {
        $(id).addEventListener('focus', () => {
            if (sagBefore === null) sagBefore = currentSag;
            updateSagChange();
        });
    }
    document.addEventListener('pointerdown', event => {
        if (event.target.closest('input[type="range"], #viewer canvas')) beginDragSample(event.target);
    });
    window.addEventListener('pointerup', finishDragSample);
    window.addEventListener('pointercancel', finishDragSample);
    window.addEventListener('blur', finishDragSample);
    showMobilePanel('viewer');
    updateSimulation();
    repaintAllSliders();
    initViewerQualityPreference();
    // Give the computed form and results a render opportunity before requesting 3D.
    requestAnimationFrame(() => requestAnimationFrame(startViewer));
});
