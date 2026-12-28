'use strict';
// Headless Canvas2D command-buffer shim for macOS native JavaScriptCore + CoreGraphics renderer.
// Also loads PetOutfit's global `window` reference cleanly without WebKit/DOM.
if (typeof globalThis.window === 'undefined') {
    globalThis.window = globalThis;
}

class NativePaths {
    constructor() {
        this.data = new Float64Array(4096);
        this.stack = [];
        this.n = 8;
        this.globalAlpha = 1;
        this.fillStyle = '#000000';
        this.strokeStyle = '#000000';
        this.lineWidth = 1;
        this.lineCap = 'round';
        this.lineJoin = 'round';
    }
    start(x, y, meta3, meta4, wx, wy, sc) {
        this.data[0] = 8;
        this.data[1] = x || 0;
        this.data[2] = y || 0;
        this.data[3] = meta3 || 0;
        this.data[4] = meta4 || 0;
        this.data[5] = wx || 0;
        this.data[6] = wy || 0;
        this.data[7] = sc || 1;
        this.n = 8;
        this.stack.length = 0;
        this.globalAlpha = 1;
        this.fillStyle = '#000000';
        this.strokeStyle = '#000000';
        this.lineWidth = 1;
    }
    ensure(extra) {
        if (this.n + extra <= this.data.length) return;
        let len = this.data.length;
        while (len < this.n + extra) len *= 2;
        const next = new Float64Array(len);
        next.set(this.data);
        this.data = next;
    }
    emit(a, b, c, d, e, f, g) {
        const argc = arguments.length;
        this.ensure(argc);
        const arr = this.data;
        let i = this.n;
        arr[i++] = a;
        if (argc > 1) arr[i++] = b;
        if (argc > 2) arr[i++] = c;
        if (argc > 3) arr[i++] = d;
        if (argc > 4) arr[i++] = e;
        if (argc > 5) arr[i++] = f;
        if (argc > 6) arr[i++] = g;
        this.n = i;
    }
    finish() {
        this.data[0] = this.n;
        return this.data;
    }
    save() {
        this.stack.push([this.globalAlpha, this.fillStyle, this.strokeStyle, this.lineWidth]);
        this.emit(1);
    }
    restore() {
        const prev = this.stack.pop();
        if (prev) {
            this.globalAlpha = prev[0];
            this.fillStyle = prev[1];
            this.strokeStyle = prev[2];
            this.lineWidth = prev[3];
        }
        this.emit(2);
    }
    translate(x, y) { if (Number.isFinite(x + y)) this.emit(3, x, y); }
    scale(x, y) { if (Number.isFinite(x + y)) this.emit(4, x, y); }
    rotate(a) { if (Number.isFinite(a)) this.emit(5, a); }
    transform(a, b, c, d, e, f) { this.emit(6, a, b, c, d, e, f); }
    beginPath() { this.emit(7); }
    moveTo(x, y) { if (Number.isFinite(x + y)) this.emit(8, x, y); }
    lineTo(x, y) { if (Number.isFinite(x + y)) this.emit(9, x, y); }
    closePath() { this.emit(10); }
    quadraticCurveTo(cx, cy, x, y) { if (Number.isFinite(cx + cy + x + y)) this.emit(11, cx, cy, x, y); }
    bezierCurveTo(c1x, c1y, c2x, c2y, x, y) { if (Number.isFinite(c1x + c1y + c2x + c2y + x + y)) this.emit(12, c1x, c1y, c2x, c2y, x, y); }
    arc(x, y, r, a, b, ccw) { if (Number.isFinite(x + y + r + a + b)) this.emit(13, x, y, r, a, b, ccw ? 1 : 0); }
    ellipse(x, y, rx, ry, angle) { if (Number.isFinite(x + y + rx + ry)) this.emit(14, x, y, rx, ry, angle || 0); }
    clip(rule) { this.emit(15, rule === 'evenodd' ? 1 : 0); }
    parseColor(c) {
        if (typeof c !== 'string') return [0, 1];
        if (c.charCodeAt(0) === 35) { // '#'
            let hex = c.slice(1);
            if (hex.length === 3) hex = hex[0] + hex[0] + hex[1] + hex[1] + hex[2] + hex[2];
            const rgb = parseInt(hex.slice(0, 6), 16);
            return [Number.isFinite(rgb) ? rgb : 0, this.globalAlpha];
        }
        const open = c.indexOf('(');
        const close = c.indexOf(')');
        if (open >= 0 && close > open) {
            const parts = c.slice(open + 1, close).split(',');
            const r = Math.max(0, Math.min(255, Math.round(Number(parts[0]) || 0)));
            const g = Math.max(0, Math.min(255, Math.round(Number(parts[1]) || 0)));
            const b = Math.max(0, Math.min(255, Math.round(Number(parts[2]) || 0)));
            const a = parts.length > 3 ? Number(parts[3]) : 1;
            return [(r << 16) | (g << 8) | b, (Number.isFinite(a) ? a : 1) * this.globalAlpha];
        }
        return [0, this.globalAlpha];
    }
    fill(rule) {
        const [rgb, a] = this.parseColor(this.fillStyle);
        this.emit(16, rule === 'evenodd' ? 1 : 0, rgb, a);
    }
    stroke() {
        const [rgb, a] = this.parseColor(this.strokeStyle);
        this.emit(17, this.lineWidth, rgb, a);
    }
    rect(x, y, w, h) {
        if (Number.isFinite(x + y + w + h)) this.emit(18, x, y, w, h);
    }
    roundRect(x, y, w, h, r) {
        if (!Number.isFinite(x + y + w + h)) return;
        const rad = Array.isArray(r) ? (Number(r[0]) || 0) : (Number(r) || 0);
        this.emit(19, x, y, w, h, Math.max(0, rad));
    }
}

function registerGoldenCoat() {
    if (typeof CatRig !== 'undefined' && CatRig.COATS && CatRig.COATS.dog && !CatRig.COATS.golden) {
        CatRig.COATS.golden = Object.assign({}, CatRig.COATS.dog, {
            label: 'Golden Retriever',
            fur: '#E8B968',
            rim: '#B88435',
            ear: '#C99443',
            tan: '#F7DFAB',
            nose: '#261B16',
            spin: [[255, 255, 255], [184, 132, 53]],
        });
    }
}

const _originalWords = {};
function snapshotWords() {
    if (typeof CatRig === 'undefined' || !CatRig.ANIMALS) return;
    for (const k of Object.keys(CatRig.ANIMALS)) {
        if (!_originalWords[k]) _originalWords[k] = CatRig.ANIMALS[k].word || 'MEOW';
    }
}

function _shadeHex(hex, factor) {
    const m = /^#?([0-9a-f]{6})$/i.exec(hex || '');
    if (!m) return '#584336';
    const n = parseInt(m[1], 16);
    const r = Math.max(0, Math.min(255, Math.round(((n >> 16) & 255) * factor)));
    const g = Math.max(0, Math.min(255, Math.round(((n >> 8) & 255) * factor)));
    const b = Math.max(0, Math.min(255, Math.round((n & 255) * factor)));
    return '#' + ((1 << 24) + (r << 16) + (g << 8) + b).toString(16).slice(1);
}

const cfg = {
    coat: 'dachshund', scale: 0.85, speed: 1.0, opacity: 1.0, lowPower: false,
    vfxClick: true, vfxTrail: true, vfxDust: true, vfxMood: true,
    vfxYarn: false, yarnColor: 'gold',
    sfxEnabled: true, sfxVolume: 0.45,
    customColor: false, customFur: '#2D221E', customAccent: '#CB8742', customEye: '#EAB73C', customWord: '',
    hat: 'none', eyewear: 'none', accessoryColor: '#E04F5F',
    chub: 1.0, headScale: 1.0, tailScale: 1.0, eyeScale: 1.0, outlineScale: 1.0,
};

const YARN_PALETTES = {
    gold:   { main: '#E9B53A', dark: '#B98717' },
    red:    { main: '#E04F5F', dark: '#9B2635' },
    blue:   { main: '#4A90E2', dark: '#275A9B' },
    pink:   { main: '#F07BAE', dark: '#B8477B' },
    purple: { main: '#9B6CE2', dark: '#6238A3' },
};

function _yarnPalette(name) {
    return YARN_PALETTES[name] || YARN_PALETTES.gold;
}

function _accentColor() {
    if (cfg.customColor && cfg.customAccent) return cfg.customAccent;
    return _yarnPalette(cfg.yarnColor).main;
}

function _activeWord() {
    if (cfg.customWord && cfg.customWord.trim()) return cfg.customWord.trim().toUpperCase() + '!';
    const animal = (typeof CatRig !== 'undefined' && CatRig.animal) || 'cat';
    const w = (typeof CatRig !== 'undefined' && CatRig.ANIMALS && CatRig.ANIMALS[animal] && CatRig.ANIMALS[animal].word) || 'WOOF';
    return w.endsWith('!') ? w : w + '!';
}

function applyCoat() {
    registerGoldenCoat();
    snapshotWords();
    if (typeof PetOutfit !== 'undefined' && PetOutfit.applyProportions) {
        PetOutfit.applyProportions(cfg);
    }
    const baseKey = (CatRig.COATS && CatRig.COATS[cfg.coat]) ? cfg.coat : 'dachshund';
    const base = CatRig.COATS[baseKey];
    const animal = base.animal || 'cat';
    if (CatRig.ANIMALS && CatRig.ANIMALS[animal]) {
        const cw = (cfg.customWord || '').trim();
        CatRig.ANIMALS[animal].word = (cfg.customColor && cw) ? cw.toUpperCase() : (_originalWords[animal] || 'MEOW');
    }
    let resolved = baseKey;
    if (cfg.customColor) {
        const fur = cfg.customFur || base.fur || '#2D221E';
        const acc = cfg.customAccent || base.tan || '#CB8742';
        const eye = cfg.customEye || base.eye || '#EAB73C';
        CatRig.COATS.__custom = Object.assign({}, base, {
            label: 'Custom', fur, tan: acc, ear: _shadeHex(acc, 0.9), rim: _shadeHex(fur, 0.72),
            eye, lid: eye, stripe: _shadeHex(fur, 0.78), cream: acc, light: acc, pink: acc,
            spin: [[255, 255, 255], [140, 110, 80]],
        });
        resolved = '__custom';
    }
    CatRig.coat = resolved;
    if (typeof CatClips !== 'undefined' && CatRig.animal) CatClips.animal = CatRig.animal;
}

const petPaths = new NativePaths();
const yarnPaths = new NativePaths();
const events = [];

let cat = null, yarn = null, held = false, grabbed = false, gripTime = 0;
let lastX, lastY, lastPetPos = null, lastBumpAt = 0;
let lastState = '', lastMeowActive = false, lastClickAt = 0;
let lastLoop = '', moodTimer = 0, dustTimer = 0, trailDist = 0, pawSide = 1;
let rubAccum = 0, lastRubAt = 0, lastHotspot = null;

function pushEv(ev) {
    if (events.length < 64) events.push(ev);
}

function drainEvents() {
    if (events.length === 0) return [];
    const copy = events.slice();
    events.length = 0;
    return copy;
}

function setLoop(kind) {
    if (kind === lastLoop) return;
    lastLoop = kind;
    pushEv('sfx:loop:' + (kind || 'stop'));
}

function reset() {
    cat = yarn = null;
    held = grabbed = false;
    gripTime = 0;
    lastX = lastY = undefined;
    lastPetPos = lastHotspot = null;
    lastState = '';
    lastMeowActive = false;
    moodTimer = dustTimer = trailDist = rubAccum = 0;
    events.length = 0;
    setLoop('');
}

function setConfig(jsonStr) {
    try {
        const obj = typeof jsonStr === 'string' ? JSON.parse(jsonStr) : jsonStr;
        if (obj && typeof obj === 'object') Object.assign(cfg, obj);
    } catch (_) {}
    applyCoat();
    if (!cfg.vfxYarn) {
        if (cat && held) cat.drop();
        held = grabbed = false;
        yarn = null;
    } else if (yarn && yarn.setPalette) {
        yarn.setPalette(_yarnPalette(cfg.yarnColor));
    }
    if (cat && cfg.scale) cat.setScale(cfg.scale);
}

function spawnYarnAt(x, y, width, height, scale) {
    const sin = Math.sin(CatRig.ELEVATION), cos = Math.cos(CatRig.ELEVATION);
    yarn = createYarn(_yarnPalette(cfg.yarnColor));
    yarn.bounds(0, width, 0, height, scale, true);
    const b = yarn.b;
    const cx = Math.max(b.r + 12, Math.min(width - b.r - 12, x));
    const cy = Math.max(b.r + 24, Math.min(height - b.r - 12, y));
    b.x = cx;
    b.z = (cy + b.r * cos) / sin;
    for (const [i, t] of b.tail.entries()) {
        t.x = cx + i * b.r * 0.2;
        t.z = b.z + Math.sin(i * 0.62) * b.r * 0.42;
    }
    held = grabbed = false;
    gripTime = 0;
}

function beginYarn(x, y, width, height, scale) {
    const cos = Math.cos(CatRig.ELEVATION);
    if (!yarn) spawnYarnAt(x, y, width, height, scale);
    else if (yarn.setPalette) yarn.setPalette(_yarnPalette(cfg.yarnColor));
    const b = yarn.b;
    held = true;
    gripTime = 0;
    grabbed = cat.grab({ height: b.r * 1.45 / scale, dy: b.r * cos });
}

function releaseYarn() {
    if (cat) cat.drop();
    held = grabbed = false;
    if (!yarn) return;
    const b = yarn.b;
    const speed = Math.hypot(b.vx, b.vz);
    const factor = speed < 60 ? 0 : Math.min(1, 1100 / speed);
    b.vx *= factor;
    b.vz *= factor;
}

function handleActionEvents(action, x, y, now) {
    const acc = _accentColor();
    if (action === 'left') {
        pushEv('sfx:pat');
        if (cfg.vfxClick) pushEv('vfx:click:' + x.toFixed(1) + ':' + y.toFixed(1) + ':' + acc);
        if (now - lastClickAt < 340) {
            if (cfg.vfxClick) pushEv('vfx:bubble:' + x.toFixed(1) + ':' + y.toFixed(1) + ':' + acc + ':' + _activeWord());
            pushEv('sfx:voice');
            lastClickAt = 0;
        } else {
            lastClickAt = now;
        }
    } else if (action === 'right') {
        pushEv('sfx:pats');
        if (cfg.vfxClick) pushEv('vfx:right:' + x.toFixed(1) + ':' + y.toFixed(1) + ':' + acc);
    } else if (action === 'both') {
        pushEv('sfx:voice');
        if (cfg.vfxClick) {
            pushEv('vfx:both:' + x.toFixed(1) + ':' + y.toFixed(1) + ':' + _activeWord());
        }
    } else if (action === 'drop') {
        pushEv('sfx:drop');
    } else if (action === 'scroll' && cfg.vfxDust) {
        pushEv('vfx:dust:' + x.toFixed(1) + ':' + y.toFixed(1));
    } else if (action === 'up' || action === 'down') {
        pushEv('sfx:' + (action === 'up' ? 'voice' : 'softvoice'));
        if (cfg.vfxMood) {
            pushEv('vfx:bubble:' + x.toFixed(1) + ':' + y.toFixed(1) + ':' + acc + ':' + (action === 'up' ? _activeWord() : '♪'));
        }
    }
}

function updateFrame(now, rawDt, x, y, width, height, action, dx, dy) {
    applyCoat();
    const dt = Math.min(0.05, Math.max(0.001, rawDt || 0.016));
    const speed = Math.max(0.4, Math.min(2.5, cfg.speed || 1.0));
    const scale = cfg.scale || 0.85;
    if (!cat) {
        cat = CatController.create({ x, y, scale });
        cat.setBounds(width, height);
    }
    cat.setScale(scale);
    cat.setBounds(width, height);
    if (x !== lastX || y !== lastY) {
        cat.pointerMove(x, y, now);
        lastX = x; lastY = y;
    }
    if (action) handleActionEvents(action, x, y, now);
    if (cfg.vfxYarn) {
        if (action === 'drag' && !held) beginYarn(x, y, width, height, scale);
        if (action === 'drop' && held) releaseYarn();
    }
    if (action === 'scroll') cat.scroll(dx || 0, dy || 0, now);
    else if (action === 'left' || action === 'right' || action === 'both') cat.press(action, x, y, now);
    else if (action === 'up' || action === 'down') {
        // Trigger subtle happy reaction on volume change
        if (typeof cat.meow === 'function') cat.meow(action === 'up' ? 1 : 0);
        else cat.press(action === 'up' ? 'both' : 'left', x, y, now);
    }

    const p = cat.update(dt * speed, now);
    const st = p.state || '';
    const winX = Math.round(p.x) - 150;
    const winY = Math.round(p.y) - 190;

    // Emit state-driven SFX & VFX
    if (st !== lastState) {
        if (st === 'roll') pushEv('sfx:roll');
        else if (st === 'fall') pushEv('sfx:fall');
        else if (st === 'purr360') pushEv('sfx:softvoice');
        lastState = st;
    }
    const meowNow = Boolean(p.meow && p.meow.active);
    if (meowNow && !lastMeowActive) pushEv('sfx:voice');
    lastMeowActive = meowNow;

    if (st === 'sleep') setLoop('sleep');
    else if (st === 'purr360') setLoop('happy');
    else setLoop('');

    // Gentle pet-rub detection
    if (p.hotspot && lastHotspot) {
        const md = Math.hypot(p.hotspot.x - lastHotspot.x, p.hotspot.y - lastHotspot.y);
        const onPet = Math.hypot(p.hotspot.x - p.x, p.hotspot.y - p.y) < 52 * (p.scale || 1);
        if (onPet && md > 4 && md < 60) {
            rubAccum += md;
            if (rubAccum > 140 && now - lastRubAt > 900) {
                rubAccum = 0; lastRubAt = now;
                pushEv('sfx:rub');
            }
        } else if (!onPet) rubAccum *= 0.85;
    }
    lastHotspot = p.hotspot ? { x: p.hotspot.x, y: p.hotspot.y } : null;

    // Trail & dust & mood VFX
    if (lastPetPos) {
        const dpx = p.x - lastPetPos.x, dpy = p.y - lastPetPos.y;
        const dist = Math.hypot(dpx, dpy);
        const spd = dist / dt;
        if (cfg.vfxTrail && dist > 0.5 && dist < 80) {
            trailDist += dist;
            if (trailDist >= 26) {
                trailDist = 0;
                pawSide *= -1;
                const ang = Math.atan2(dpy, dpx) + Math.PI / 2;
                const ox = Math.cos(ang) * pawSide * 7 * (p.scale || 1);
                const oy = Math.sin(ang) * pawSide * 4 * (p.scale || 1);
                pushEv('vfx:trail:' + (p.x + ox).toFixed(1) + ':' + (p.y + oy).toFixed(1) + ':' + ang.toFixed(2) + ':' + _accentColor());
            }
        }
        if (cfg.vfxDust && spd > 280) {
            dustTimer += dt;
            if (dustTimer > 0.08) {
                dustTimer = 0;
                pushEv('vfx:dust:' + p.x.toFixed(1) + ':' + (p.y + 4).toFixed(1));
            }
        }
    }
    if (cfg.vfxMood && (st === 'sleep' || st === 'purr360')) {
        moodTimer += dt;
        if (moodTimer > (st === 'sleep' ? 0.95 : 0.35)) {
            moodTimer = 0;
            const kind = st === 'sleep' ? 'zzz' : (Math.random() < 0.6 ? 'heart' : 'star');
            pushEv('vfx:mood:' + kind + ':' + p.x.toFixed(1) + ':' + (p.y - 26 * (p.scale || 1)).toFixed(1) + ':' + (st === 'purr360' ? '#FF6B8A' : '#9AA4B2'));
        }
    } else moodTimer = 0;

    // Render yarn first to know whether sleeping can throttle to 10 FPS
    let yarnMoving = false;
    yarnPaths.start(0, 0, 1, 1, 0, 0, 1);
    if (cfg.vfxYarn) {
        const sin = Math.sin(CatRig.ELEVATION), cos = Math.cos(CatRig.ELEVATION);
        if (!yarn) spawnYarnAt(p.x + 56 * (p.scale || 1), p.y + 10, width, height, p.scale || scale);
        const b = yarn.b;
        yarn.bounds(0, width, 0, height, p.scale || scale, false);
        if (held) {
            if (!grabbed) grabbed = cat.grab({ height: b.r * 1.45 / p.scale, dy: b.r * cos });
            gripTime += dt;
            const g = p.grip?.g || 0, angle = p.pose.root.yaw;
            const hx = p.hotspot.x, hy = p.hotspot.y + b.r * cos;
            const tx = hx + g * ((p.grip?.x || 0) + Math.sin(angle) * b.r * 0.85 - hx);
            const ty = hy + g * ((p.grip?.y || 0) + Math.cos(angle) * b.r * 0.85 * sin - hy);
            const blend = Math.max(1 - Math.exp(-dt / 0.035), Math.min(1, gripTime / 0.3));
            yarn.carry(b.x + (tx - b.x) * blend, b.z + (ty / sin - b.z) * blend, dt);
        } else if (lastPetPos) {
            const yg = b.z * sin;
            const bdx = b.x - p.x, bdy = yg - p.y;
            const bdist = Math.hypot(bdx, bdy);
            const hitR = b.r + 24 * (p.scale || 1);
            const pvx = (p.x - lastPetPos.x) / Math.max(dt, 0.008);
            const pvy = (p.y - lastPetPos.y) / Math.max(dt, 0.008);
            const pspd = Math.hypot(pvx, pvy);
            if (bdist < hitR && pspd > 20) {
                const nx = bdist > 0.5 ? bdx / bdist : (pvx >= 0 ? 1 : -1);
                const ny = bdist > 0.5 ? bdy / bdist : 0;
                const pushMag = Math.min(520, pspd * 0.65 + 90);
                yarn.push(nx * pushMag, (ny * pushMag) / sin, pspd > 260 ? 180 : 40);
                if (pspd > 180 && now - lastBumpAt > 260) {
                    lastBumpAt = now;
                    pushEv('sfx:drop');
                }
            }
        }
        yarn.step(dt, held);
        yarnMoving = held || Math.hypot(b.vx, b.vz) > 4;
        const yarnGroundY = b.z * sin;
        const bWinX = Math.round(b.x) - 150;
        const bWinY = Math.round(yarnGroundY) - 150;
        const behindPet = yarnGroundY < p.y + 4 * (p.scale || 1) ? 1 : 0;
        const op = Math.max(0.2, Math.min(1, cfg.opacity || 1));
        yarnPaths.start(bWinX, bWinY, behindPet, op, b.x, yarnGroundY, 1);
        yarnPaths.save();
        yarnPaths.globalAlpha = op;
        yarnPaths.translate(-bWinX, -bWinY);
        yarn.draw(yarnPaths);
        yarnPaths.restore();
    }
    lastPetPos = { x: p.x, y: p.y };

    const sleeping = (st === 'sleep' && !yarnMoving) ? 1 : 0;
    const stateCode = sleeping ? 2 : (st === 'purr360' ? 3 : (meowNow ? 4 : 1));
    petPaths.start(winX, winY, sleeping, stateCode, p.x, p.y, p.scale || scale);
    petPaths.globalAlpha = Math.max(0.2, Math.min(1, cfg.opacity || 1));

    const hasOutfit = typeof PetOutfit !== 'undefined' && PetOutfit.drawBack && PetOutfit.drawFront;
    const needsOutfit = hasOutfit && ((cfg.hat && cfg.hat !== 'none') || (cfg.eyewear && cfg.eyewear !== 'none'));
    const posed = (needsOutfit && PetOutfit.applyPose) ? PetOutfit.applyPose(p.pose, cfg) : p.pose;

    petPaths.save();
    petPaths.translate(-winX, -winY);
    if (needsOutfit && CatRig.solve) {
        const preSk = CatRig.solve(posed);
        if (preSk) {
            petPaths.save();
            petPaths.translate(p.x, p.y);
            petPaths.scale(p.scale, p.scale);
            PetOutfit.drawBack(petPaths, preSk, posed, cfg, now);
            petPaths.restore();
        }
    }
    const sk = CatRig.draw(petPaths, posed, { x: p.x, y: p.y, scale: p.scale, view: [0, 0, width, height] });
    if (needsOutfit && sk) {
        petPaths.save();
        petPaths.translate(p.x, p.y);
        petPaths.scale(p.scale, p.scale);
        PetOutfit.drawFront(petPaths, sk, posed, cfg, now);
        petPaths.restore();
    }
    petPaths.restore();
    return petPaths.finish();
}

function ballFrame() {
    return yarnPaths.finish();
}
