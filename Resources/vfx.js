'use strict';
(function (global) {
    const YARN_PALETTES = {
        gold:   { main: '#E9B53A', dark: '#B98717' },
        red:    { main: '#E04F5F', dark: '#9B2635' },
        blue:   { main: '#4A90E2', dark: '#275A9B' },
        pink:   { main: '#F07BAE', dark: '#B8477B' },
        purple: { main: '#9B6CE2', dark: '#6238A3' },
    };

    // Register 8th built-in coat: Golden Retriever
    if (global.CatRig && CatRig.COATS && CatRig.COATS.dog && !CatRig.COATS.golden) {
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

    const originalWords = {};
    if (global.CatRig && CatRig.ANIMALS) {
        for (const k of Object.keys(CatRig.ANIMALS)) {
            originalWords[k] = CatRig.ANIMALS[k].word || 'MEOW';
        }
    }

    function yarnPalette(name) {
        return YARN_PALETTES[name] || YARN_PALETTES.gold;
    }

    function shadeHex(hex, factor) {
        const m = /^#?([0-9a-f]{6})$/i.exec(hex || '');
        if (!m) return '#584336';
        const n = parseInt(m[1], 16);
        const r = Math.max(0, Math.min(255, Math.round(((n >> 16) & 255) * factor)));
        const g = Math.max(0, Math.min(255, Math.round(((n >> 8) & 255) * factor)));
        const b = Math.max(0, Math.min(255, Math.round((n & 255) * factor)));
        return '#' + ((1 << 24) + (r << 16) + (g << 8) + b).toString(16).slice(1);
    }

    function resolveCoat(cfg) {
        if (!global.CatRig || !CatRig.COATS) return (cfg && cfg.coat) || 'dachshund';
        const baseKey = (cfg && cfg.coat && CatRig.COATS[cfg.coat]) ? cfg.coat : 'dachshund';
        const base = CatRig.COATS[baseKey];
        const animal = base.animal || 'cat';
        if (CatRig.ANIMALS && CatRig.ANIMALS[animal]) {
            const customWord = (cfg && cfg.customWord || '').trim();
            CatRig.ANIMALS[animal].word = (cfg && cfg.customColor && customWord)
                ? customWord.toUpperCase()
                : (originalWords[animal] || 'MEOW');
        }
        if (cfg && cfg.customColor) {
            const fur = cfg.customFur || base.fur || '#2D221E';
            const acc = cfg.customAccent || base.tan || '#CB8742';
            const eye = cfg.customEye || base.eye || '#EAB73C';
            CatRig.COATS.__custom = Object.assign({}, base, {
                label: 'Custom',
                fur,
                tan: acc,
                ear: shadeHex(acc, 0.9),
                rim: shadeHex(fur, 0.72),
                eye,
                lid: eye,
                stripe: shadeHex(fur, 0.78),
                cream: acc,
                light: acc,
                pink: acc,
                spin: [[255, 255, 255], [140, 110, 80]],
            });
            return '__custom';
        }
        return baseKey;
    }

    // Full-screen VFX canvas (lazy cleared: minimal CPU when idle)
    const vfxCanvas = document.createElement('canvas');
    vfxCanvas.id = 'vfx';
    vfxCanvas.style.cssText = 'position:fixed;inset:0;width:100vw;height:100vh;pointer-events:none;z-index:1;';
    document.body.insertBefore(vfxCanvas, document.body.firstChild);
    const g = vfxCanvas.getContext('2d');
    let dpr = global.devicePixelRatio || 1;
    let vw = 0, vh = 0;

    function resize() {
        dpr = global.devicePixelRatio || 1;
        vw = global.innerWidth || 1;
        vh = global.innerHeight || 1;
        vfxCanvas.width = Math.max(1, Math.round(vw * dpr));
        vfxCanvas.height = Math.max(1, Math.round(vh * dpr));
        g.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
    resize();
    global.addEventListener('resize', resize);

    const ripples = [];
    const sparks = [];
    const prints = [];
    const puffs = [];
    const floats = [];
    const bubbles = [];
    let dirty = false;
    let lastPos = null;
    let trailDist = 0;
    let pawSide = 1;
    let lastClickAt = 0;
    let moodTimer = 0;
    let dustTimer = 0;
    let audioCtx = null;

    function playSFX(kind, cfg) {
        if (!cfg || !cfg.sfxEnabled) return;
        const vol = Math.max(0, Math.min(1, cfg.sfxVolume == null ? 0.4 : cfg.sfxVolume));
        if (vol <= 0.005) return;
        try {
            const AC = global.AudioContext || global.webkitAudioContext;
            if (!AC) return;
            if (!audioCtx) audioCtx = new AC();
            if (audioCtx.state === 'suspended') audioCtx.resume().catch(() => {});
            const t = audioCtx.currentTime;
            const osc = audioCtx.createOscillator();
            const gain = audioCtx.createGain();
            osc.connect(gain);
            gain.connect(audioCtx.destination);
            if (kind === 'left') {
                osc.type = 'triangle';
                osc.frequency.setValueAtTime(520, t);
                osc.frequency.exponentialRampToValueAtTime(240, t + 0.065);
                gain.gain.setValueAtTime(0.18 * vol, t);
                gain.gain.exponentialRampToValueAtTime(0.001, t + 0.075);
                osc.start(t);
                osc.stop(t + 0.08);
            } else if (kind === 'right') {
                osc.type = 'sine';
                osc.frequency.setValueAtTime(420, t);
                osc.frequency.exponentialRampToValueAtTime(640, t + 0.055);
                gain.gain.setValueAtTime(0.16 * vol, t);
                gain.gain.exponentialRampToValueAtTime(0.001, t + 0.085);
                osc.start(t);
                osc.stop(t + 0.09);
            } else if (kind === 'speech') {
                const animal = (global.CatRig && CatRig.animal) || 'cat';
                osc.type = animal === 'dog' || animal === 'pug' || animal === 'dachshund' ? 'sawtooth' : 'sine';
                const f0 = animal === 'dachshund' ? 320 : animal === 'dog' ? 240 : animal === 'hamster' ? 920 : 560;
                const f1 = animal === 'cat' ? 880 : animal === 'rabbit' ? 760 : f0 * 0.62;
                osc.frequency.setValueAtTime(f0, t);
                osc.frequency.exponentialRampToValueAtTime(f1, t + 0.14);
                gain.gain.setValueAtTime(0.12 * vol, t);
                gain.gain.exponentialRampToValueAtTime(0.001, t + 0.16);
                osc.start(t);
                osc.stop(t + 0.17);
            } else if (kind === 'purr') {
                osc.type = 'triangle';
                osc.frequency.setValueAtTime(115, t);
                osc.frequency.linearRampToValueAtTime(95, t + 0.18);
                gain.gain.setValueAtTime(0.07 * vol, t);
                gain.gain.exponentialRampToValueAtTime(0.001, t + 0.22);
                osc.start(t);
                osc.stop(t + 0.23);
            }
        } catch (_) {}
    }

    function activeWord(cfg) {
        if (cfg && cfg.customWord && cfg.customWord.trim()) return cfg.customWord.trim().toUpperCase() + '!';
        const animal = (global.CatRig && CatRig.animal) || 'cat';
        const w = (global.CatRig && CatRig.ANIMALS && CatRig.ANIMALS[animal] && CatRig.ANIMALS[animal].word) || 'WOOF';
        return w.endsWith('!') ? w : w + '!';
    }

    function accentColor(cfg) {
        if (cfg && cfg.customColor && cfg.customAccent) return cfg.customAccent;
        return yarnPalette(cfg && cfg.yarnColor).main;
    }

    function spawnRipple(x, y, maxR, color, lw) {
        ripples.push({ x, y, r: 5, maxR, life: 0, dur: 0.42, color, lw: lw || 2.5 });
    }

    function spawnSparks(x, y, count, color) {
        for (let i = 0; i < count; i++) {
            const a = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.4;
            const spd = 75 + Math.random() * 90;
            sparks.push({ x, y, vx: Math.cos(a) * spd, vy: Math.sin(a) * spd, life: 0, dur: 0.32 + Math.random() * 0.16, r: 3 + Math.random() * 2.5, color });
        }
    }

    function spawnBubble(x, y, text, color) {
        if (bubbles.length >= 4) bubbles.shift();
        bubbles.push({ x, y: y - 48, text, color, life: 0, dur: 1.05 });
    }

    function spawnFloat(x, y, kind, color) {
        if (floats.length >= 24) floats.shift();
        floats.push({
            x: x + (Math.random() - 0.5) * 26,
            y: y - 24,
            vx: (Math.random() - 0.5) * 28,
            vy: kind === 'star' ? -(35 + Math.random() * 25) : -(42 + Math.random() * 32),
            life: 0,
            dur: kind === 'zzz' ? 1.55 : 1.05,
            size: kind === 'zzz' ? 13 : 11 + Math.random() * 4,
            kind,
            color,
            rot: (Math.random() - 0.5) * 0.6,
        });
    }

    function onAction(action, x, y, cfg) {
        if (!action) return;
        const c = cfg || {};
        const acc = accentColor(c);
        const now = performance.now();
        if (action === 'left') {
            playSFX('left', c);
            if (c.vfxClick !== false) {
                spawnRipple(x, y, 36, acc, 2.5);
                spawnSparks(x, y, 7, acc);
            }
            if (now - lastClickAt < 340) {
                if (c.vfxClick !== false) spawnBubble(x, y, activeWord(c), acc);
                playSFX('speech', c);
                lastClickAt = 0;
            } else {
                lastClickAt = now;
            }
        } else if (action === 'right') {
            playSFX('right', c);
            if (c.vfxClick !== false) {
                spawnRipple(x, y, 30, '#FFFFFF', 2.4);
                spawnRipple(x, y, 48, acc, 2.0);
                if (prints.length >= 40) prints.shift();
                prints.push({ x, y, angle: 0, life: 0, dur: 1.0, size: 11, color: acc });
            }
        } else if (action === 'both') {
            playSFX('speech', c);
            if (c.vfxClick !== false) {
                spawnRipple(x, y, 46, '#FF6B8A', 2.6);
                spawnBubble(x, y, activeWord(c), '#FF6B8A');
                for (let i = 0; i < 6; i++) spawnFloat(x, y + 10, 'heart', '#FF6B8A');
            }
        } else if (action === 'scroll' && c.vfxDust !== false) {
            for (let i = 0; i < 2; i++) {
                puffs.push({ x: x + (Math.random() - 0.5) * 20, y: y + (Math.random() - 0.5) * 14, vx: (Math.random() - 0.5) * 35, vy: -15 - Math.random() * 20, r: 4 + Math.random() * 4, life: 0, dur: 0.45 });
            }
        }
    }

    function drawPaw(ctx, x, y, angle, size, color, alpha) {
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(angle);
        ctx.globalAlpha = alpha;
        ctx.fillStyle = color;
        ctx.strokeStyle = 'rgba(255,255,255,0.65)';
        ctx.lineWidth = 1;
        // Main pad
        ctx.beginPath();
        ctx.ellipse(0, size * 0.16, size * 0.42, size * 0.32, 0, 0, Math.PI * 2);
        ctx.fill();
        // Toes
        const toes = [[-0.42, -0.22], [-0.15, -0.44], [0.15, -0.44], [0.42, -0.22]];
        for (const [tx, ty] of toes) {
            ctx.beginPath();
            ctx.ellipse(tx * size, ty * size, size * 0.17, size * 0.21, 0, 0, Math.PI * 2);
            ctx.fill();
        }
        ctx.restore();
    }

    function drawHeart(ctx, x, y, s, color, alpha) {
        ctx.save();
        ctx.translate(x, y);
        ctx.globalAlpha = alpha;
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.moveTo(0, s * 0.35);
        ctx.bezierCurveTo(-s, -s * 0.2, -s * 0.55, -s * 0.95, 0, -s * 0.35);
        ctx.bezierCurveTo(s * 0.55, -s * 0.95, s, -s * 0.2, 0, s * 0.35);
        ctx.fill();
        ctx.restore();
    }

    function drawStar(ctx, x, y, r, color, alpha, rot) {
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(rot);
        ctx.globalAlpha = alpha;
        ctx.fillStyle = color;
        ctx.strokeStyle = '#6A4600';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        for (let i = 0; i < 10; i++) {
            const rad = i % 2 === 0 ? r : r * 0.46;
            const a = (Math.PI * i) / 5 - Math.PI / 2;
            const px = Math.cos(a) * rad, py = Math.sin(a) * rad;
            if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
        }
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.restore();
    }

    function step(dt, now, p, cfg) {
        const c = cfg || {};
        const acc = accentColor(c);

        if (p) {
            const px = p.x, py = p.y;
            const yaw = (p.pose && p.pose.root && p.pose.root.yaw) || 0;
            const state = p.state || '';
            const fx = (p.pose && p.pose.fx) || {};
            if (lastPos) {
                const dx = px - lastPos.x, dy = py - lastPos.y;
                const dist = Math.hypot(dx, dy);
                const spd = dt > 0 ? dist / dt : 0;
                // Paw trail
                if (c.vfxTrail !== false && dist < 240) {
                    trailDist += dist;
                    if (trailDist >= 34) {
                        trailDist = 0;
                        const ang = Math.atan2(dy, dx) + Math.PI / 2;
                        const ox = Math.cos(ang - Math.PI / 2) * 7 * pawSide;
                        const oy = Math.sin(ang - Math.PI / 2) * 7 * pawSide;
                        pawSide = -pawSide;
                        if (prints.length >= 40) prints.shift();
                        prints.push({ x: px + ox, y: py + oy + 4, angle: ang, life: 0, dur: 1.3, size: 7.5 * Math.max(0.75, p.scale || 0.85), color: acc });
                    }
                }
                // Dust clouds on sprint
                dustTimer += dt;
                if (c.vfxDust !== false && spd > 260 && dustTimer > 0.055 && puffs.length < 36) {
                    dustTimer = 0;
                    puffs.push({
                        x: px - (dx / (dist || 1)) * 12 + (Math.random() - 0.5) * 10,
                        y: py + 6 + (Math.random() - 0.5) * 6,
                        vx: -(dx / (dist || 1)) * (18 + Math.random() * 20),
                        vy: -12 - Math.random() * 18,
                        r: 5 + Math.random() * 5,
                        life: 0,
                        dur: 0.48,
                    });
                }
            }
            lastPos = { x: px, y: py };

            // Mood particles
            moodTimer += dt;
            if (c.vfxMood !== false) {
                if ((state === 'sleep' || fx.zzz > 0.2) && moodTimer > 0.72) {
                    moodTimer = 0;
                    spawnFloat(px + 10, py - 10, 'zzz', '#FFFFFF');
                } else if ((state === 'purr360' || fx.hearts > 0.25) && moodTimer > 0.22) {
                    moodTimer = 0;
                    spawnFloat(px, py - 10, 'heart', '#FF6B8A');
                    if (state === 'purr360') playSFX('purr', c);
                } else if ((state === 'spinFall' || fx.stars > 0.25) && moodTimer > 0.18) {
                    moodTimer = 0;
                    spawnFloat(px, py - 12, 'star', '#FFD447');
                }
            }
            // Keep yaw referenced cleanly if needed later
            void yaw;
        }

        const hasWork = ripples.length || sparks.length || prints.length || puffs.length || floats.length || bubbles.length;
        if (!hasWork) {
            if (dirty) { g.clearRect(0, 0, vw, vh); dirty = false; }
            return;
        }
        dirty = true;
        g.clearRect(0, 0, vw, vh);

        // Paw prints
        for (let i = prints.length - 1; i >= 0; i--) {
            const o = prints[i];
            o.life += dt;
            if (o.life >= o.dur) { prints.splice(i, 1); continue; }
            const k = 1 - o.life / o.dur;
            drawPaw(g, o.x, o.y, o.angle, o.size, o.color, k * 0.42);
        }

        // Dust puffs
        for (let i = puffs.length - 1; i >= 0; i--) {
            const o = puffs[i];
            o.life += dt;
            if (o.life >= o.dur) { puffs.splice(i, 1); continue; }
            o.x += o.vx * dt; o.y += o.vy * dt;
            const k = o.life / o.dur;
            g.save();
            g.globalAlpha = (1 - k) * 0.55;
            g.fillStyle = '#F6F6F3';
            g.strokeStyle = 'rgba(40,40,40,0.22)';
            g.lineWidth = 1;
            g.beginPath();
            g.arc(o.x, o.y, o.r * (0.7 + k * 0.9), 0, Math.PI * 2);
            g.fill();
            g.stroke();
            g.restore();
        }

        // Ripples
        for (let i = ripples.length - 1; i >= 0; i--) {
            const o = ripples[i];
            o.life += dt;
            if (o.life >= o.dur) { ripples.splice(i, 1); continue; }
            const k = o.life / o.dur;
            const ease = 1 - Math.pow(1 - k, 3);
            g.save();
            g.globalAlpha = (1 - k) * 0.85;
            g.strokeStyle = o.color;
            g.lineWidth = o.lw * (1 - k * 0.5);
            g.beginPath();
            g.arc(o.x, o.y, o.r + (o.maxR - o.r) * ease, 0, Math.PI * 2);
            g.stroke();
            g.restore();
        }

        // Sparks
        for (let i = sparks.length - 1; i >= 0; i--) {
            const o = sparks[i];
            o.life += dt;
            if (o.life >= o.dur) { sparks.splice(i, 1); continue; }
            o.x += o.vx * dt; o.y += o.vy * dt;
            o.vx *= Math.pow(0.08, dt); o.vy *= Math.pow(0.08, dt);
            const k = 1 - o.life / o.dur;
            g.save();
            g.globalAlpha = k;
            g.fillStyle = o.color;
            g.beginPath();
            g.arc(o.x, o.y, o.r * k, 0, Math.PI * 2);
            g.fill();
            g.restore();
        }

        // Mood floats (hearts, stars, zzz)
        for (let i = floats.length - 1; i >= 0; i--) {
            const o = floats[i];
            o.life += dt;
            if (o.life >= o.dur) { floats.splice(i, 1); continue; }
            o.x += o.vx * dt; o.y += o.vy * dt;
            const k = o.life / o.dur;
            const alpha = k < 0.2 ? k / 0.2 : 1 - (k - 0.2) / 0.8;
            if (o.kind === 'heart') {
                drawHeart(g, o.x, o.y, o.size * (0.85 + k * 0.3), o.color, alpha);
            } else if (o.kind === 'star') {
                o.rot += dt * 4;
                drawStar(g, o.x, o.y, o.size * 0.75, o.color, alpha, o.rot);
            } else {
                g.save();
                g.globalAlpha = alpha;
                g.font = `700 ${Math.round(o.size + k * 6)}px system-ui, -apple-system, sans-serif`;
                g.strokeStyle = 'rgba(20,20,20,0.85)';
                g.lineWidth = 3;
                g.strokeText('z', o.x, o.y);
                g.fillStyle = o.color;
                g.fillText('z', o.x, o.y);
                g.restore();
            }
        }

        // Speech bubbles
        for (let i = bubbles.length - 1; i >= 0; i--) {
            const o = bubbles[i];
            o.life += dt;
            if (o.life >= o.dur) { bubbles.splice(i, 1); continue; }
            const k = o.life / o.dur;
            const pop = k < 0.14 ? 0.6 + (k / 0.14) * 0.52 : k < 0.24 ? 1.12 - ((k - 0.14) / 0.1) * 0.12 : 1;
            const alpha = k > 0.72 ? 1 - (k - 0.72) / 0.28 : 1;
            const rise = k * 18;
            g.save();
            g.translate(o.x, o.y - rise);
            g.scale(pop, pop);
            g.globalAlpha = alpha;
            g.font = '800 13px system-ui, -apple-system, sans-serif';
            const tw = g.measureText(o.text).width;
            const pw = tw + 18, ph = 26, rx = -pw / 2, ry = -ph;
            g.fillStyle = '#FFFFFF';
            g.strokeStyle = o.color;
            g.lineWidth = 2.2;
            g.beginPath();
            g.roundRect(rx, ry, pw, ph, 12);
            g.fill();
            g.stroke();
            g.fillStyle = '#181818';
            g.textAlign = 'center';
            g.textBaseline = 'middle';
            g.fillText(o.text, 0, ry + ph / 2 + 0.5);
            g.restore();
        }
    }

    function clear() {
        ripples.length = sparks.length = prints.length = puffs.length = floats.length = bubbles.length = 0;
        lastPos = null;
        trailDist = 0;
        if (dirty) { g.clearRect(0, 0, vw, vh); dirty = false; }
    }

    global.PetVFX = { YARN_PALETTES, yarnPalette, resolveCoat, onAction, step, clear };
})(window);
