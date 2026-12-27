'use strict';
const canvas = document.querySelector('#pet') || document.querySelector('canvas');
const ctx = canvas.getContext('2d');
const ratio = devicePixelRatio;
canvas.width = canvas.height = 300 * ratio;
ctx.scale(ratio, ratio);

const cfg = {
    coat: 'dachshund',
    scale: 0.85,
    speed: 1.0,
    opacity: 1.0,
    lowPower: false,
    vfxClick: true,
    vfxTrail: true,
    vfxDust: true,
    vfxMood: true,
    vfxYarn: false,
    yarnColor: 'gold',
    sfxEnabled: true,
    sfxVolume: 0.45,
    customColor: false,
    customFur: '#2D221E',
    customAccent: '#CB8742',
    customEye: '#EAB73C',
    customWord: '',
    hat: 'none',
    eyewear: 'none',
    accessoryColor: '#E04F5F',
    chub: 1.0,
    headScale: 1.0,
    tailScale: 1.0,
    eyeScale: 1.0,
    outlineScale: 1.0,
};

let cat, last, lastMove, frame, reported;
let frameCount = 0, started = 0, worst = 0;
let limited = false, nextDraw = 0;

function setLowPower(enabled) {
    limited = !!enabled;
    nextDraw = frameCount = started = worst = 0;
}

function applyCoat() {
    if (typeof PetOutfit !== 'undefined' && PetOutfit.applyProportions) {
        PetOutfit.applyProportions(cfg);
    }
    const resolved = (typeof PetVFX !== 'undefined' && PetVFX.resolveCoat)
        ? PetVFX.resolveCoat(cfg)
        : cfg.coat;
    CatRig.coat = resolved;
    if (typeof CatClips !== 'undefined' && CatRig.animal) CatClips.animal = CatRig.animal;
}

function setConfig(next) {
    try {
        const obj = typeof next === 'string' ? JSON.parse(next) : next;
        if (obj && typeof obj === 'object') Object.assign(cfg, obj);
    } catch (_) {}
    setLowPower(cfg.lowPower);
    canvas.style.opacity = String(Math.max(0.2, Math.min(1, cfg.opacity || 1)));
    if (typeof ballCanvas !== 'undefined') {
        ballCanvas.style.opacity = String(Math.max(0.2, Math.min(1, cfg.opacity || 1)));
    }
    applyCoat();
    if (!cfg.vfxYarn) {
        if (cat && held) cat.drop();
        held = false;
        yarn = null;
        if (typeof ballCanvas !== 'undefined') ballCanvas.hidden = true;
    } else if (yarn && yarn.setPalette && typeof PetVFX !== 'undefined' && PetVFX.yarnPalette) {
        yarn.setPalette(PetVFX.yarnPalette(cfg.yarnColor));
    }
    if (cat && cfg.scale) cat.setScale(cfg.scale);
}

function tick(now) {
    if (limited) {
        if (now + 2 < nextDraw) {
            frame = requestAnimationFrame(tick);
            return;
        }
        const interval = 1000 / 60;
        if (!nextDraw || now - nextDraw > interval) nextDraw = now;
        nextDraw += interval;
    }
    if (!started) started = now;
    if (now > started + 500) {
        frameCount++;
        worst = Math.max(worst, now - last);
        if (now > started + 3500) {
            webkit.messageHandlers.status.postMessage("fps " + (1000 * frameCount / (now - started - 500)).toFixed(1) + " worstMs " + worst.toFixed(1));
            started = frameCount = worst = 0;
        }
    }
    const rawDt = Math.min(0.05, Math.max(0.001, (now - last) / 1000));
    last = now;
    const speed = Math.max(0.4, Math.min(2.5, cfg.speed || 1.0));
    const p = cat.update(rawDt * speed, now);
    const x = Math.round(p.x) - 150, y = Math.round(p.y) - 190;
    canvas.style.transform = 'translate3d(' + x + 'px,' + y + 'px,0)';
    ctx.clearRect(0, 0, 300, 300);
    ctx.save();
    ctx.translate(-x, -y);
    const hasOutfit = typeof PetOutfit !== 'undefined' && PetOutfit.drawBack && PetOutfit.drawFront;
    const posed = (hasOutfit && PetOutfit.applyPose) ? PetOutfit.applyPose(p.pose, cfg) : p.pose;
    const preSk = (hasOutfit && CatRig.solve) ? CatRig.solve(posed) : null;
    if (preSk) {
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.scale(p.scale, p.scale);
        PetOutfit.drawBack(ctx, preSk, posed, cfg, now);
        ctx.restore();
    }
    const sk = CatRig.draw(ctx, posed, { x: p.x, y: p.y, scale: p.scale, view: [0, 0, innerWidth, innerHeight] });
    if (hasOutfit && sk) {
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.scale(p.scale, p.scale);
        PetOutfit.drawFront(ctx, sk, posed, cfg, now);
        ctx.restore();
    }
    ctx.restore();
    drawYarn(p, rawDt, now);
    if (typeof PetVFX !== 'undefined' && PetVFX.step) PetVFX.step(rawDt, now, p, cfg);
    if (!reported) {
        reported = true;
        webkit.messageHandlers.status.postMessage('drawn');
    }
    frame = requestAnimationFrame(tick);
}

function input(x, y, coat, scale, action, dx, dy) {
    const now = performance.now();
    if (coat) cfg.coat = coat;
    if (scale) cfg.scale = scale;
    applyCoat();
    if (!cat) {
        cat = CatController.create({ x, y, scale: cfg.scale });
        cat.setBounds(innerWidth, innerHeight);
        last = now - 16;
        canvas.style.opacity = String(Math.max(0.2, Math.min(1, cfg.opacity || 1)));
        frame = requestAnimationFrame(tick);
    }
    cat.setScale(cfg.scale);
    if (!lastMove || x !== lastMove.x || y !== lastMove.y) {
        cat.pointerMove(x, y, now);
        lastMove = { x, y };
    }
    if (action && typeof PetVFX !== 'undefined' && PetVFX.onAction) {
        PetVFX.onAction(action, x, y, cfg);
    }
    if (cfg.vfxYarn) {
        if (action === 'drag' && !held) beginYarn(x, y, cfg.scale);
        if (action === 'drop' && held) releaseYarn(now);
    }
    if (action === 'drag' || action === 'drop') return;
    if (action === 'scroll') cat.scroll(dx, dy, now);
    else if (action) cat.press(action, x, y, now);
}

function stopCat() {
    nextDraw = frameCount = started = worst = 0;
    cancelAnimationFrame(frame);
    held = false;
    yarn = cat = lastMove = null;
    ballCanvas.hidden = true;
    ctx.clearRect(0, 0, 300, 300);
    if (typeof PetVFX !== 'undefined' && PetVFX.clear) PetVFX.clear();
}

window.onerror = message => webkit.messageHandlers.status.postMessage(String(message));
webkit.messageHandlers.status.postMessage('ready');

// Separate layer lets the released ball travel independently of the cat.
const ballCanvas = canvas.cloneNode();
ballCanvas.removeAttribute('id');
document.body.append(ballCanvas);
const brush = ballCanvas.getContext('2d');
brush.scale(ratio, ratio);
const sin = Math.sin(CatRig.ELEVATION), cos = Math.cos(CatRig.ELEVATION);
let yarn, held = false, released, gripTime, grabbed;
let lastPetPos = null;
let lastBumpAt = 0;

function spawnYarnAt(x, y, scale) {
    const pal = (typeof PetVFX !== 'undefined' && PetVFX.yarnPalette) ? PetVFX.yarnPalette(cfg.yarnColor) : null;
    yarn = createYarn(pal);
    yarn.bounds(0, innerWidth, 0, innerHeight, scale, true);
    const b = yarn.b;
    const clampedX = Math.max(b.r + 12, Math.min(innerWidth - b.r - 12, x));
    const clampedY = Math.max(b.r + 24, Math.min(innerHeight - b.r - 12, y));
    b.x = clampedX;
    b.z = (clampedY + b.r * cos) / sin;
    for (const [i, t] of b.tail.entries()) {
        t.x = clampedX + i * b.r * 0.2;
        t.z = b.z + Math.sin(i * 0.62) * b.r * 0.42;
    }
    held = false;
    grabbed = false;
    gripTime = 0;
}

function beginYarn(x, y, scale) {
    if (!yarn) spawnYarnAt(x, y, scale);
    else if (yarn.setPalette && typeof PetVFX !== 'undefined' && PetVFX.yarnPalette) {
        yarn.setPalette(PetVFX.yarnPalette(cfg.yarnColor));
    }
    const b = yarn.b;
    held = true;
    gripTime = 0;
    grabbed = cat.grab({ height: b.r * 1.45 / scale, dy: b.r * cos });
}

function releaseYarn(now) {
    if (cat) cat.drop();
    held = false;
    grabbed = false;
    released = now;
    if (!yarn) return;
    const b = yarn.b;
    const speed = Math.hypot(b.vx, b.vz);
    const factor = speed < 60 ? 0 : Math.min(1, 1100 / speed);
    b.vx *= factor;
    b.vz *= factor;
}

function drawYarn(p, dt, now) {
    if (!cfg.vfxYarn) {
        if (yarn) {
            yarn = null;
            held = false;
            ballCanvas.hidden = true;
        }
        lastPetPos = p ? { x: p.x, y: p.y } : null;
        return;
    }
    if (!yarn) {
        spawnYarnAt(p.x + 56 * (p.scale || 1), p.y + 10, p.scale || cfg.scale);
    }
    const b = yarn.b;
    yarn.bounds(0, innerWidth, 0, innerHeight, p.scale || cfg.scale, false);
    if (held) {
        if (!grabbed) grabbed = cat.grab({ height: b.r * 1.45 / p.scale, dy: b.r * cos });
        gripTime += dt;
        const g = p.grip?.g || 0, angle = p.pose.root.yaw;
        const x = p.hotspot.x, y = p.hotspot.y + b.r * cos;
        const tx = x + g * ((p.grip?.x || 0) + Math.sin(angle) * b.r * 0.85 - x);
        const ty = y + g * ((p.grip?.y || 0) + Math.cos(angle) * b.r * 0.85 * sin - y);
        const blend = Math.max(1 - Math.exp(-dt / 0.035), Math.min(1, gripTime / 0.3));
        yarn.carry(b.x + (tx - b.x) * blend, b.z + (ty / sin - b.z) * blend, dt);
    } else if (lastPetPos) {
        // Let the pet gently bat/push the persistent yarn ball when running into it
        const yg = b.z * sin;
        const dx = b.x - p.x;
        const dy = yg - p.y;
        const dist = Math.hypot(dx, dy);
        const hitR = b.r + 24 * (p.scale || 1);
        const pvx = (p.x - lastPetPos.x) / Math.max(dt, 0.008);
        const pvy = (p.y - lastPetPos.y) / Math.max(dt, 0.008);
        const pspd = Math.hypot(pvx, pvy);
        if (dist < hitR && pspd > 20) {
            const nx = dist > 0.5 ? dx / dist : (pvx >= 0 ? 1 : -1);
            const ny = dist > 0.5 ? dy / dist : 0;
            const pushMag = Math.min(520, pspd * 0.65 + 90);
            yarn.push(nx * pushMag, (ny * pushMag) / sin, pspd > 260 ? 180 : 40);
            if (pspd > 180 && typeof PetVFX !== 'undefined' && PetVFX.emitSfx && now - lastBumpAt > 260) {
                lastBumpAt = now;
                PetVFX.emitSfx('drop', cfg);
            }
        }
    }
    lastPetPos = p ? { x: p.x, y: p.y } : null;

    yarn.step(dt, held);
    const x = Math.round(b.x) - 150, y = Math.round(b.z * sin) - 150;
    ballCanvas.hidden = false;
    const baseOp = Math.max(0.2, Math.min(1, cfg.opacity || 1));
    ballCanvas.style.opacity = String(baseOp);
    // 2.5D depth sorting: if yarn is higher up on screen (smaller ground Y), render it UNDER the pet
    const yarnGroundY = b.z * sin;
    const behindPet = yarnGroundY < p.y + 4 * (p.scale || 1);
    ballCanvas.style.zIndex = behindPet ? '2' : '3';
    canvas.style.zIndex = behindPet ? '3' : '2';
    ballCanvas.style.transform = 'translate3d(' + x + 'px,' + y + 'px,0)';
    brush.clearRect(0, 0, 300, 300);
    brush.save();
    brush.translate(-x, -y);
    yarn.draw(brush);
    brush.restore();
}
