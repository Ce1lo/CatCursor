'use strict';
(function (global) {
    // Snapshot original animal geometry once so proportion sliders never drift.
    const baseGeom = {};
    function snapshotAnimals() {
        if (!global.CatRig || !CatRig.ANIMALS) return;
        for (const k of Object.keys(CatRig.ANIMALS)) {
            if (baseGeom[k]) continue;
            const a = CatRig.ANIMALS[k];
            const d = a.dim || {};
            baseGeom[k] = {
                head: a.head == null ? 0.8 : a.head,
                skull: d.skull ? d.skull.slice() : [26, 20, 21.5],
                eyeR: d.eyeR == null ? 5.6 : d.eyeR,
                tailLen: d.tailLen == null ? 45 : d.tailLen,
                outline: d.outline == null ? 3.1 : d.outline,
                body: a.body ? JSON.parse(JSON.stringify(a.body)) : null,
            };
        }
    }

    function applyProportions(cfg) {
        snapshotAnimals();
        if (!global.CatRig || !CatRig.ANIMALS) return;
        const c = cfg || {};
        const chub = clamp(c.chub == null ? 1 : c.chub, 0.75, 1.45);
        const headS = clamp(c.headScale == null ? 1 : c.headScale, 0.75, 1.35);
        const tailS = clamp(c.tailScale == null ? 1 : c.tailScale, 0.5, 1.6);
        const eyeS = clamp(c.eyeScale == null ? 1 : c.eyeScale, 0.7, 1.45);
        const outS = clamp(c.outlineScale == null ? 1 : c.outlineScale, 0.5, 1.8);

        for (const k of Object.keys(baseGeom)) {
            const a = CatRig.ANIMALS[k];
            const b = baseGeom[k];
            if (!a || !b) continue;
            if (a.dim) {
                a.dim.skull = [b.skull[0] * headS, b.skull[1] * headS, b.skull[2] * headS];
                a.dim.eyeR = b.eyeR * eyeS;
                a.dim.tailLen = b.tailLen * tailS;
                a.dim.outline = b.outline * outS;
            }
            if (b.body && a.body) {
                if (b.body.pelvis) a.body.pelvis = [b.body.pelvis[0] * chub, b.body.pelvis[1] * chub];
                if (b.body.mid) a.body.mid = [b.body.mid[0] * chub, b.body.mid[1] * chub];
                if (b.body.chest) a.body.chest = [b.body.chest[0] * chub, b.body.chest[1] * chub];
            }
        }
    }

    // Gently tuck/splay the pet's ears so the animal naturally looks like it is WEARING the hat.
    function applyPose(pose, cfg) {
        if (!pose || !cfg || !cfg.hat || cfg.hat === 'none' || cfg.hat === 'halo' || cfg.hat === 'sprout') {
            return pose;
        }
        const h = cfg.hat;
        let splayAdd = 0.28, pitchAdd = 0.16;
        if (h === 'beanie' || h === 'bucket' || h === 'headphones') {
            splayAdd = 0.64; pitchAdd = 0.44;
        } else if (h === 'santa' || h === 'wizard' || h === 'cap') {
            splayAdd = 0.72; pitchAdd = 0.50;
        } else if (h === 'crown' || h === 'beret') {
            splayAdd = 0.20; pitchAdd = 0.10;
        }
        const out = Object.assign({}, pose);
        out.earL = Object.assign({}, pose.earL, {
            splay: (pose.earL && pose.earL.splay || 0) + splayAdd,
            pitch: (pose.earL && pose.earL.pitch || 0) + pitchAdd,
        });
        out.earR = Object.assign({}, pose.earR, {
            splay: (pose.earR && pose.earR.splay || 0) + splayAdd,
            pitch: (pose.earR && pose.earR.pitch || 0) + pitchAdd,
        });
        return out;
    }

    // --- 3D vector helpers ---
    function clamp(v, lo, hi) { return v < lo ? lo : v > hi ? hi : v; }
    function v3(x, y, z) { return { x, y, z }; }
    function add(a, b, s = 1) { return { x: a.x + b.x * s, y: a.y + b.y * s, z: a.z + b.z * s }; }
    function dot(a, b) { return a.x * b.x + a.y * b.y + a.z * b.z; }
    function len(a) { return Math.hypot(a.x, a.y, a.z); }
    function nrm(a, fb) {
        const l = len(a);
        return l > 1e-5 ? { x: a.x / l, y: a.y / l, z: a.z / l } : (fb || v3(0, 1, 0));
    }

    function elev() { return (global.CatRig && CatRig.ELEVATION) || (22 * Math.PI / 180); }
    function camDir() {
        const el = elev();
        return { x: 0, y: Math.sin(el), z: Math.cos(el) };
    }
    function proj(p) {
        if (global.CatRig && CatRig.project) return CatRig.project(p);
        const el = elev();
        return { x: p.x, y: p.z * Math.sin(el) - p.y * Math.cos(el), depth: p.z * Math.cos(el) + p.y * Math.sin(el) };
    }

    function shade(hex, f) {
        const m = /^#?([0-9a-f]{6})$/i.exec(hex || '');
        if (!m) return '#8B2632';
        const n = parseInt(m[1], 16);
        const r = clamp(Math.round(((n >> 16) & 255) * f), 0, 255);
        const g = clamp(Math.round(((n >> 8) & 255) * f), 0, 255);
        const b = clamp(Math.round((n & 255) * f), 0, 255);
        return '#' + ((1 << 24) + (r << 16) + (g << 8) + b).toString(16).slice(1);
    }

    function hpWorld(sk, lx, ly, lz) {
        if (sk._ && typeof sk._.hp === 'function') return sk._.hp(lx, ly, lz);
        const ax = sk.headAxes;
        return add(add(add(sk.head, ax.x, lx), ax.y, ly), ax.z, lz);
    }

    function hpProj(sk, lx, ly, lz) {
        const w = hpWorld(sk, lx, ly, lz);
        const p = proj(w);
        return { x: p.x, y: p.y, depth: p.depth, w };
    }

    function getFrame(sk) {
        if (!sk || !sk.head || !sk.headAxes) return null;
        const dim = (global.CatRig && CatRig.DIM) || { skull: [24, 19, 21], eyeAz: 0.48, eyeEl: 0.16, eyeR: 5.2 };
        const skR = dim.skull || [24, 19, 21];
        const rx = skR[0], ry = skR[1], rz = skR[2];
        const cam = camDir();
        const hFwdUnit = nrm(sk.headAxes.z, v3(0, 0, 1));
        const pH = proj(sk.head);
        const pTop = hpProj(sk, 0, ry * 1.0, 0);
        const headAngle = Math.atan2(pTop.x - pH.x, pH.y - pTop.y);
        const headFacingDot = dot(hFwdUnit, cam);

        const az = dim.eyeAz || 0.48;
        const el = dim.eyeEl || 0.16;
        const pEyeL = hpProj(sk, Math.sin(az) * Math.cos(el) * rx, Math.sin(el) * ry, Math.cos(az) * Math.cos(el) * rz);
        const pEyeR = hpProj(sk, -Math.sin(az) * Math.cos(el) * rx, Math.sin(el) * ry, Math.cos(az) * Math.cos(el) * rz);
        const eyeMid = { x: (pEyeL.x + pEyeR.x) * 0.5, y: (pEyeL.y + pEyeR.y) * 0.5 };
        const eyeAngle = Math.atan2(pEyeR.y - pEyeL.y, pEyeR.x - pEyeL.x);
        const eyeDist = Math.max(5, Math.hypot(pEyeR.x - pEyeL.x, pEyeR.y - pEyeL.y));

        return {
            sk, rx, ry, rz, dim, cam, pH, pTop, headAngle, headFacingDot,
            pEyeL, pEyeR, eyeMid, eyeAngle, eyeDist,
        };
    }

    // Draw a depth-sorted list of 3D quads with crisp cel shading and white sticker rim
    function renderQuads(ctx, quads, rimW = 2.8, outlineColor = null) {
        if (!quads.length) return;
        quads.sort((a, b) => a.d - b.d);
        ctx.save();
        ctx.lineJoin = 'round';
        ctx.lineCap = 'round';
        if (rimW > 0) {
            ctx.strokeStyle = '#F6F6F3';
            ctx.lineWidth = rimW;
            for (const q of quads) {
                const p = q.pts;
                ctx.beginPath();
                ctx.moveTo(p[0].x, p[0].y);
                for (let i = 1; i < p.length; i++) ctx.lineTo(p[i].x, p[i].y);
                ctx.closePath();
                ctx.stroke();
            }
        }
        for (const q of quads) {
            const p = q.pts;
            ctx.fillStyle = q.fill;
            ctx.strokeStyle = q.stroke || q.fill;
            ctx.lineWidth = q.stroke ? (q.sw || 1.0) : 0.7;
            ctx.beginPath();
            ctx.moveTo(p[0].x, p[0].y);
            for (let i = 1; i < p.length; i++) ctx.lineTo(p[i].x, p[i].y);
            ctx.closePath();
            ctx.fill();
            ctx.stroke();
        }
        if (outlineColor) {
            ctx.strokeStyle = outlineColor;
            ctx.lineWidth = 1.05;
            for (const q of quads) {
                if (!q.edge) continue;
                const p = q.pts;
                for (const [i, j] of q.edge) {
                    ctx.beginPath();
                    ctx.moveTo(p[i].x, p[i].y);
                    ctx.lineTo(p[j].x, p[j].y);
                    ctx.stroke();
                }
            }
        }
        ctx.restore();
    }

    // Build a 3D multi-ring dome/cylinder/cone mesh from ring evaluator fn(t, theta) -> {lx, ly, lz}
    function collectMeshQuads(fr, rings, segs, evalPt, colorFn, pass, opts = {}) {
        const grid = [];
        for (let r = 0; r <= rings; r++) {
            const t = r / rings;
            const row = [];
            for (let c = 0; c <= segs; c++) {
                const th = (c / segs) * Math.PI * 2;
                const local = evalPt(t, th);
                const p = hpProj(fr.sk, local.x, local.y, local.z);
                row.push(p);
            }
            grid.push(row);
        }
        const splitDepth = opts.splitDepth != null ? opts.splitDepth : fr.pH.depth;
        const bias = opts.bias || 0;
        const quads = [];
        for (let r = 0; r < rings; r++) {
            for (let c = 0; c < segs; c++) {
                const a = grid[r][c], b = grid[r][c + 1];
                const d = grid[r + 1][c + 1], e = grid[r + 1][c];
                const avgD = (a.depth + b.depth + d.depth + e.depth) * 0.25;
                const inFront = avgD >= splitDepth - bias;
                if (pass === 'all' || (pass === 'front' ? inFront : !inFront)) {
                    const edge = [];
                    if (r === 0 && opts.edgeStart) edge.push([0, 1]);
                    if (r === rings - 1 && opts.edgeEnd) edge.push([2, 3]);
                    quads.push({
                        pts: [a, b, d, e],
                        d: avgD,
                        fill: colorFn((r + 0.5) / rings, ((c + 0.5) / segs) * Math.PI * 2, avgD - splitDepth),
                        edge: edge.length ? edge : null,
                    });
                }
            }
        }
        return quads;
    }

    // 3D ring tube split cleanly into back and front arcs around the skull
    function drawSkullRing(ctx, fr, yLocal, radX, radZ, color, thickness, pass, zOff = 0) {
        const segs = 28;
        const pts = [];
        for (let i = 0; i <= segs; i++) {
            const a = (i / segs) * Math.PI * 2;
            pts.push(hpProj(fr.sk, Math.sin(a) * radX, yLocal, Math.cos(a) * radZ + zOff));
        }
        const cD = hpProj(fr.sk, 0, yLocal, zOff).depth;
        const runs = [];
        let cur = [];
        for (let i = 0; i < segs; i++) {
            const d = (pts[i].depth + pts[i + 1].depth) * 0.5;
            const keep = pass === 'back' ? (d <= cD + 0.8) : (d >= cD - 0.8);
            if (keep) {
                if (!cur.length) cur.push(pts[i]);
                cur.push(pts[i + 1]);
            } else if (cur.length) {
                runs.push(cur); cur = [];
            }
        }
        if (cur.length) runs.push(cur);
        if (!runs.length) return;

        ctx.save();
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        const strokeRuns = (st, lw) => {
            ctx.strokeStyle = st; ctx.lineWidth = lw;
            for (const run of runs) {
                ctx.beginPath();
                ctx.moveTo(run[0].x, run[0].y);
                for (let j = 1; j < run.length; j++) ctx.lineTo(run[j].x, run[j].y);
                ctx.stroke();
            }
        };
        strokeRuns('#F6F6F3', thickness + 2.4);
        strokeRuns(shade(color, 0.65), thickness + 0.6);
        strokeRuns(color, Math.max(1.8, thickness - 0.8));
        ctx.restore();
    }

    // === 1. BASEBALL CAP (3D dome + forward curved visor + button) ===
    function drawCap3D(ctx, fr, color, pass) {
        const { rx, ry, rz } = fr;
        const baseY = ry * 0.56;
        const domeH = ry * 0.62;
        const baseD = hpProj(fr.sk, 0, baseY, 0).depth;
        const allPass = pass === 'front' ? 'all' : null;
        if (pass === 'back') {
            // Only far brim rim behind head
            const backQuads = collectMeshQuads(fr, 4, 20, (t, th) => {
                const rad = Math.cos(t * Math.PI * 0.5);
                return { x: Math.sin(th) * rx * 0.96 * rad, y: baseY + Math.sin(t * Math.PI * 0.5) * domeH, z: Math.cos(th) * rz * 0.94 * rad };
            }, (t, th, dd) => shade(color, 0.82 + 0.14 * t), 'back', { splitDepth: baseD, bias: 2 });
            renderQuads(ctx, backQuads, 2.6, shade(color, 0.52));
            return;
        }
        // Front dome sits smoothly on top of the skull
        const domeQuads = collectMeshQuads(fr, 4, 22, (t, th) => {
            const rad = Math.cos(t * Math.PI * 0.5);
            return { x: Math.sin(th) * rx * 0.97 * rad, y: baseY + Math.sin(t * Math.PI * 0.5) * domeH, z: Math.cos(th) * rz * 0.95 * rad };
        }, (t, th, dd) => {
            const lit = 0.88 + 0.18 * t + (Math.cos(th) > 0 ? 0.05 : -0.05);
            return shade(color, lit);
        }, 'all', { splitDepth: baseD, edgeStart: true });
        renderQuads(ctx, domeQuads, 2.8, shade(color, 0.52));

        // 3D curved visor extending strictly forward (+z) in skull coordinates
        const visorGrid = [];
        const vRows = 2, vCols = 8;
        for (let r = 0; r <= vRows; r++) {
            const t = r / vRows; // 0 = forehead, 1 = visor tip
            const row = [];
            for (let c = 0; c <= vCols; c++) {
                const u = (c / vCols) * 2 - 1; // -1 .. +1
                const ang = u * 0.92;
                const radX = rx * (0.94 + t * 0.14);
                const extZ = rz * (0.86 + t * 0.62 * Math.cos(u * 0.55));
                const vy = baseY + 1.8 - t * 3.0 - (u * u) * 1.1;
                row.push(hpProj(fr.sk, Math.sin(ang) * radX, vy, Math.cos(ang) * extZ));
            }
            visorGrid.push(row);
        }
        const vQuads = [];
        for (let r = 0; r < vRows; r++) {
            for (let c = 0; c < vCols; c++) {
                const a = visorGrid[r][c], b = visorGrid[r][c + 1];
                const d = visorGrid[r + 1][c + 1], e = visorGrid[r + 1][c];
                vQuads.push({
                    pts: [a, b, d, e],
                    d: (a.depth + b.depth + d.depth + e.depth) * 0.25,
                    fill: shade(color, r === 0 ? 0.80 : 0.70),
                    edge: r === vRows - 1 ? [[2, 3]] : null,
                });
            }
        }
        renderQuads(ctx, vQuads, 2.4, shade(color, 0.45));

        // Top cap button
        const btn = hpProj(fr.sk, 0, baseY + domeH + 1.2, 0);
        ctx.save();
        ctx.fillStyle = shade(color, 0.62);
        ctx.strokeStyle = '#FFFFFF';
        ctx.lineWidth = 1.2;
        ctx.beginPath(); ctx.arc(btn.x, btn.y, 2.6, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.restore();
        void allPass;
    }

    // === 2. BUCKET HAT (3D wide drooping brim split back/front + flat-top crown + band) ===
    function drawBucket3D(ctx, fr, color, pass) {
        const { rx, ry, rz } = fr;
        const brimY = ry * 0.68;
        const crownTopY = ry * 1.28;
        const baseD = hpProj(fr.sk, 0, brimY, 0).depth;

        const brimQuads = collectMeshQuads(fr, 2, 24, (t, th) => {
            const radX = rx * (0.86 + t * 0.54);
            const radZ = rz * (0.86 + t * 0.54);
            const y = brimY - t * 4.4;
            return { x: Math.sin(th) * radX, y, z: Math.cos(th) * radZ };
        }, (t) => shade(color, t === 0 ? 0.82 : 0.74), pass, { splitDepth: baseD, edgeEnd: true, bias: 0.4 });
        renderQuads(ctx, brimQuads, 2.6, shade(color, 0.50));

        if (pass === 'front') {
            const crownQuads = collectMeshQuads(fr, 3, 22, (t, th) => {
                const rad = 0.88 - t * 0.14;
                return { x: Math.sin(th) * rx * rad, y: brimY + (crownTopY - brimY) * t, z: Math.cos(th) * rz * rad };
            }, (t) => shade(color, t < 0.35 ? 0.64 : 0.96 + (t - 0.35) * 0.12), 'all', { splitDepth: baseD });
            renderQuads(ctx, crownQuads, 2.6, shade(color, 0.48));
            // Flat top cap disc
            const segs = 22;
            const topPts = [];
            for (let i = 0; i < segs; i++) {
                const th = (i / segs) * Math.PI * 2;
                topPts.push(hpProj(fr.sk, Math.sin(th) * rx * 0.74, crownTopY, Math.cos(th) * rz * 0.74));
            }
            ctx.save();
            ctx.fillStyle = shade(color, 1.06);
            ctx.strokeStyle = shade(color, 0.54);
            ctx.lineWidth = 1.1;
            ctx.beginPath();
            ctx.moveTo(topPts[0].x, topPts[0].y);
            for (let i = 1; i < segs; i++) ctx.lineTo(topPts[i].x, topPts[i].y);
            ctx.closePath();
            ctx.fill(); ctx.stroke();
            ctx.restore();
        }
    }

    // === 3. BEANIE (3D knit dome + 2-pass ribbed cuff + pom-pom) ===
    function drawBeanie3D(ctx, fr, color, pass) {
        const { rx, ry, rz } = fr;
        const cuffY = ry * 0.58;
        const domeH = ry * 0.78;
        const baseD = hpProj(fr.sk, 0, cuffY, 0).depth;

        if (pass === 'back') {
            drawSkullRing(ctx, fr, cuffY, rx * 1.02, rz * 1.0, shade(color, 0.85), 7.6, 'back', -0.04 * rz);
            return;
        }
        const domeQuads = collectMeshQuads(fr, 4, 22, (t, th) => {
            const rad = Math.cos(t * Math.PI * 0.48);
            return { x: Math.sin(th) * rx * 0.96 * rad, y: cuffY + Math.sin(t * Math.PI * 0.48) * domeH, z: Math.cos(th) * rz * 0.96 * rad - rz * 0.04 };
        }, (t, th) => shade(color, 0.88 + 0.16 * t + (Math.sin(th * 8) > 0 ? 0.04 : -0.04)), 'all', { splitDepth: baseD });
        renderQuads(ctx, domeQuads, 2.8, shade(color, 0.52));
        drawSkullRing(ctx, fr, cuffY, rx * 1.02, rz * 1.0, shade(color, 0.86), 7.6, 'front', -0.04 * rz);
        const pom = hpProj(fr.sk, 0, cuffY + domeH + 2.5, -rz * 0.06);
        ctx.save();
        ctx.fillStyle = '#F6F6F3';
        ctx.strokeStyle = '#B8B8B4';
        ctx.lineWidth = 1.4;
        ctx.beginPath(); ctx.arc(pom.x, pom.y, 5.4, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.restore();
    }

    // === 4. SANTA HAT (3D white fluffy brim + drooping backward cone along -z + bobbing pom-pom) ===
    function drawSanta3D(ctx, fr, now, pass) {
        const { rx, ry, rz } = fr;
        const brimY = ry * 0.66;
        const bob = Math.sin(now * 0.007) * 2.0;

        if (pass === 'back') {
            drawSkullRing(ctx, fr, brimY, rx * 1.00, rz * 0.99, '#FFFFFF', 6.8, 'back', -0.04 * rz);
            // Draw drooping cone behind head when facing forward
            if (fr.headFacingDot > 0.25) {
                const coneQuads = collectMeshQuads(fr, 5, 16, (t, th) => {
                    const rad = (1 - t * 0.90);
                    const cx = t * t * rx * 0.52;
                    const cy = brimY + Math.sin(t * Math.PI * 0.82) * ry * 1.25 - t * t * ry * 0.12 + bob * t;
                    const cz = -t * t * rz * 1.28;
                    return { x: cx + Math.sin(th) * rx * 0.90 * rad, y: cy, z: cz + Math.cos(th) * rz * 0.88 * rad };
                }, (t) => shade('#D92B3A', 0.88 + (1 - t) * 0.10), 'all');
                renderQuads(ctx, coneQuads, 2.6, '#7E131E');
                const tip = hpProj(fr.sk, rx * 0.52, brimY + ry * 0.56 + bob, -rz * 1.28);
                ctx.save();
                ctx.fillStyle = '#FFFFFF'; ctx.strokeStyle = '#C9C9C6'; ctx.lineWidth = 1.3;
                ctx.beginPath(); ctx.arc(tip.x, tip.y, 5.2, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
                ctx.restore();
            }
            return;
        }
        // Front cone
        const coneQuads = collectMeshQuads(fr, 5, 18, (t, th) => {
            const rad = (1 - t * 0.90);
            const cx = t * t * rx * 0.52;
            const cy = brimY + Math.sin(t * Math.PI * 0.82) * ry * 1.25 - t * t * ry * 0.12 + bob * t;
            const cz = -t * t * rz * 1.28;
            return { x: cx + Math.sin(th) * rx * 0.90 * rad, y: cy, z: cz + Math.cos(th) * rz * 0.88 * rad };
        }, (t) => shade('#D92B3A', 0.94 + (1 - t) * 0.10), 'all');
        renderQuads(ctx, coneQuads, 2.6, '#7E131E');
        drawSkullRing(ctx, fr, brimY, rx * 1.00, rz * 0.99, '#FFFFFF', 6.8, 'front', -0.04 * rz);
        const tip = hpProj(fr.sk, rx * 0.52, brimY + ry * 0.56 + bob, -rz * 1.28);
        ctx.save();
        ctx.fillStyle = '#FFFFFF'; ctx.strokeStyle = '#C9C9C6'; ctx.lineWidth = 1.3;
        ctx.beginPath(); ctx.arc(tip.x, tip.y, 5.2, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.restore();
    }

    // === 5. ROYAL CROWN (true 3D 6-point cylindrical gold crown split back/front) ===
    function drawCrown3D(ctx, fr, pass) {
        const { rx, ry, rz } = fr;
        const pts = 6;
        const segs = pts * 2;
        const rBaseX = rx * 0.62, rBaseZ = rz * 0.60;
        const rTopX = rx * 0.72, rTopZ = rz * 0.70;
        const y0 = ry * 0.82;
        const cD = hpProj(fr.sk, 0, y0, 0).depth;
        const quads = [];
        for (let i = 0; i < segs; i++) {
            const a0 = (i / segs) * Math.PI * 2;
            const a1 = ((i + 1) / segs) * Math.PI * 2;
            const h0 = i % 2 === 0 ? ry * 1.56 : ry * 1.12;
            const h1 = (i + 1) % 2 === 0 ? ry * 1.56 : ry * 1.12;
            const p0 = hpProj(fr.sk, Math.sin(a0) * rBaseX, y0, Math.cos(a0) * rBaseZ);
            const p1 = hpProj(fr.sk, Math.sin(a1) * rBaseX, y0, Math.cos(a1) * rBaseZ);
            const p2 = hpProj(fr.sk, Math.sin(a1) * rTopX, h1, Math.cos(a1) * rTopZ);
            const p3 = hpProj(fr.sk, Math.sin(a0) * rTopX, h0, Math.cos(a0) * rTopZ);
            const avgD = (p0.depth + p1.depth + p2.depth + p3.depth) * 0.25;
            const inFront = avgD >= cD - 0.5;
            if (pass === 'front' ? inFront : !inFront) {
                quads.push({
                    pts: [p0, p1, p2, p3],
                    d: avgD,
                    fill: pass === 'back' ? '#B98717' : (i % 2 === 0 ? '#FFD952' : '#F2BC2C'),
                    edge: [[2, 3]],
                });
            }
        }
        renderQuads(ctx, quads, pass === 'front' ? 2.6 : 1.8, '#8A5A00');
        // Gems on front points
        if (pass === 'front') {
            const gemCols = ['#E04F5F', '#4A90E2', '#53C665'];
            for (let k = 0; k < pts; k++) {
                const a = ((k * 2) / segs) * Math.PI * 2;
                const gp = hpProj(fr.sk, Math.sin(a) * rBaseX * 1.08, y0 + (ry * 1.12 - y0) * 0.55, Math.cos(a) * rBaseZ * 1.08);
                if (gp.depth >= cD + 0.5) {
                    ctx.save();
                    ctx.fillStyle = gemCols[k % gemCols.length];
                    ctx.strokeStyle = '#7A5400';
                    ctx.lineWidth = 0.9;
                    ctx.beginPath(); ctx.arc(gp.x, gp.y, 2.0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
                    ctx.restore();
                }
            }
        }
    }

    // === 6. WIZARD HAT (3D wide circular brim + tilted cone leaning back + gold band) ===
    function drawWizard3D(ctx, fr, color, pass) {
        const { rx, ry, rz } = fr;
        const c = (color === '#E04F5F') ? '#3E2F7E' : color;
        const brimY = ry * 0.72;
        const baseD = hpProj(fr.sk, 0, brimY, 0).depth;
        const brimQuads = collectMeshQuads(fr, 2, 24, (t, th) => {
            const radX = rx * (0.76 + t * 0.68);
            const radZ = rz * (0.76 + t * 0.68);
            return { x: Math.sin(th) * radX, y: brimY - t * 2.4, z: Math.cos(th) * radZ };
        }, (t) => shade(c, t === 0 ? 0.85 : 0.72), pass, { splitDepth: baseD, edgeEnd: true, bias: 0.4 });
        renderQuads(ctx, brimQuads, 2.6, '#1B1442');

        if (pass === 'front') {
            const coneQuads = collectMeshQuads(fr, 5, 18, (t, th) => {
                const rad = 1 - t * 0.96;
                const cz = -t * t * rz * 0.62;
                const cy = brimY + t * ry * 1.95;
                return { x: Math.sin(th) * rx * 0.80 * rad, y: cy, z: cz + Math.cos(th) * rz * 0.78 * rad };
            }, (t) => t < 0.18 ? '#FFD447' : shade(c, 0.90 + t * 0.16), 'all');
            renderQuads(ctx, coneQuads, 2.4, '#1B1442');
            // Cute gold star on front of cone
            const sp = hpProj(fr.sk, 0, brimY + ry * 0.92, rz * 0.36);
            if (sp.depth >= baseD - 1) {
                ctx.save();
                ctx.fillStyle = '#FFE066';
                ctx.beginPath(); ctx.arc(sp.x, sp.y, 2.5, 0, Math.PI * 2); ctx.fill();
                ctx.restore();
            }
        }
    }

    // === 7. BERET (3D tilted plush oval beret) ===
    function drawBeret3D(ctx, fr, color, pass) {
        if (pass === 'back') return;
        const { rx, ry, rz } = fr;
        const by = ry * 0.76;
        const quads = collectMeshQuads(fr, 3, 22, (t, th) => {
            const rad = 0.82 + Math.sin(t * Math.PI) * 0.36 - t * 0.65;
            return { x: rx * 0.18 + Math.sin(th) * rx * rad, y: by + t * ry * 0.44 - Math.sin(th) * ry * 0.14, z: Math.cos(th) * rz * rad };
        }, (t) => shade(color, 0.85 + t * 0.18), 'all');
        renderQuads(ctx, quads, 2.8, shade(color, 0.50));
        const stem = hpProj(fr.sk, rx * 0.18, by + ry * 0.46, 0);
        ctx.save();
        ctx.strokeStyle = shade(color, 0.55); ctx.lineWidth = 2.6; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(stem.x, stem.y + 1); ctx.lineTo(stem.x + 1.5, stem.y - 4.5); ctx.stroke();
        ctx.restore();
    }

    // === 8. HEADPHONES (3D arched headband + 2 depth-sorted ear-cups) ===
    function drawHeadphones3D(ctx, fr, color, pass) {
        const { rx, ry, rz } = fr;
        const pL = hpProj(fr.sk, rx * 1.06, ry * 0.08, -rz * 0.05);
        const pR = hpProj(fr.sk, -rx * 1.06, ry * 0.08, -rz * 0.05);
        const cD = fr.pH.depth;

        const drawCup = (p) => {
            ctx.save();
            ctx.translate(p.x, p.y);
            ctx.fillStyle = '#F6F6F3';
            ctx.beginPath(); ctx.ellipse(0, 0, 8.8, 10.6, 0, 0, Math.PI * 2); ctx.fill();
            ctx.fillStyle = '#252830';
            ctx.beginPath(); ctx.ellipse(0, 0, 7.2, 8.8, 0, 0, Math.PI * 2); ctx.fill();
            ctx.fillStyle = color;
            ctx.beginPath(); ctx.ellipse(0, 0, 4.6, 5.8, 0, 0, Math.PI * 2); ctx.fill();
            ctx.restore();
        };

        if (pass === 'back') {
            if (pL.depth < cD) drawCup(pL);
            if (pR.depth < cD) drawCup(pR);
            return;
        }
        // Arched 3D headband over top of skull
        const segs = 16;
        const pts = [];
        for (let i = 0; i <= segs; i++) {
            const a = (i / segs) * Math.PI; // 0 = right, PI = left
            pts.push(hpProj(fr.sk, Math.cos(a) * rx * 1.06, Math.sin(a) * ry * 1.18 + ry * 0.08, -rz * 0.05));
        }
        ctx.save();
        ctx.lineCap = 'round'; ctx.lineJoin = 'round';
        const trace = () => {
            ctx.beginPath();
            ctx.moveTo(pts[0].x, pts[0].y);
            for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
        };
        trace(); ctx.strokeStyle = '#F6F6F3'; ctx.lineWidth = 7.4; ctx.stroke();
        trace(); ctx.strokeStyle = '#252830'; ctx.lineWidth = 4.6; ctx.stroke();
        trace(); ctx.strokeStyle = color; ctx.lineWidth = 2.0; ctx.stroke();
        ctx.restore();

        if (pL.depth >= cD) drawCup(pL);
        if (pR.depth >= cD) drawCup(pR);
    }

    // === 9. HALO & 10. SPROUT ===
    function drawHalo3D(ctx, fr, now, pass) {
        const bob = Math.sin(now * 0.005) * 2.5;
        const y = fr.ry * 1.48 + bob;
        const segs = 24;
        const pts = [];
        for (let i = 0; i <= segs; i++) {
            const a = (i / segs) * Math.PI * 2;
            pts.push(hpProj(fr.sk, Math.sin(a) * fr.rx * 0.62, y, Math.cos(a) * fr.rz * 0.62));
        }
        const cD = hpProj(fr.sk, 0, y, 0).depth;
        ctx.save();
        ctx.lineCap = 'round';
        for (let i = 0; i < segs; i++) {
            const d = (pts[i].depth + pts[i + 1].depth) * 0.5;
            if (pass === 'back' ? d <= cD : d >= cD) {
                ctx.beginPath();
                ctx.moveTo(pts[i].x, pts[i].y);
                ctx.lineTo(pts[i + 1].x, pts[i + 1].y);
                ctx.strokeStyle = 'rgba(255,224,92,0.4)'; ctx.lineWidth = 6.2; ctx.stroke();
                ctx.strokeStyle = '#FFE066'; ctx.lineWidth = 2.8; ctx.stroke();
            }
        }
        ctx.restore();
    }

    function drawSprout3D(ctx, fr, now, pass) {
        if (pass === 'back') return;
        const p = hpProj(fr.sk, 0, fr.ry * 0.96, 0);
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(fr.headAngle * 0.6 + Math.sin(now * 0.006) * 0.14);
        ctx.strokeStyle = '#2F8F46'; ctx.lineWidth = 3; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(0, 2); ctx.quadraticCurveTo(2, -8, 0, -14); ctx.stroke();
        ctx.fillStyle = '#53C665'; ctx.strokeStyle = '#1F6A30'; ctx.lineWidth = 1.3;
        ctx.beginPath(); ctx.ellipse(-7, -15, 7, 3.8, -0.45, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.beginPath(); ctx.ellipse(7, -14, 6.5, 3.5, 0.4, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.restore();
    }

    function drawEyewear(ctx, fr, eyewear, color) {
        if (!eyewear || eyewear === 'none') return;
        if (fr.headFacingDot <= 0.14) return;
        const d = fr.eyeDist;
        const er = clamp(d * 0.42, 4.0, 11.0);
        const alpha = clamp((fr.headFacingDot - 0.14) / 0.25, 0.25, 1);

        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.translate(fr.eyeMid.x, fr.eyeMid.y);
        ctx.rotate(fr.eyeAngle);

        if (eyewear === 'shades') {
            ctx.fillStyle = '#121317';
            for (const sx of [-d * 0.5, d * 0.5]) {
                ctx.beginPath();
                ctx.roundRect(sx - er * 1.02, -er * 0.56, er * 2.04, er * 1.12, 3.0);
                ctx.fill();
                ctx.strokeStyle = 'rgba(255,255,255,0.28)'; ctx.lineWidth = 0.9; ctx.stroke();
                ctx.strokeStyle = 'rgba(255,255,255,0.52)'; ctx.lineWidth = 1.4;
                ctx.beginPath(); ctx.moveTo(sx - er * 0.52, -er * 0.3); ctx.lineTo(sx - er * 0.14, er * 0.2); ctx.stroke();
            }
            ctx.strokeStyle = '#121317'; ctx.lineWidth = 2.2;
            ctx.beginPath();
            ctx.moveTo(-d * 0.5 + er * 0.85, -er * 0.2);
            ctx.lineTo(d * 0.5 - er * 0.85, -er * 0.2);
            ctx.stroke();
        } else if (eyewear === 'round') {
            ctx.strokeStyle = color === '#E04F5F' ? '#D9A73A' : color;
            ctx.lineWidth = 2.0; ctx.fillStyle = 'rgba(255,255,255,0.14)';
            for (const sx of [-d * 0.5, d * 0.5]) {
                ctx.beginPath(); ctx.arc(sx, 0, er * 0.94, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
            }
            ctx.beginPath(); ctx.moveTo(-d * 0.5 + er * 0.9, -0.5); ctx.lineTo(d * 0.5 - er * 0.9, -0.5); ctx.stroke();
        } else if (eyewear === 'heart') {
            const col = color || '#FF5B8A';
            for (const sx of [-d * 0.5, d * 0.5]) {
                ctx.save(); ctx.translate(sx, 0);
                ctx.fillStyle = col; ctx.strokeStyle = '#FFFFFF'; ctx.lineWidth = 1.5;
                const s = er * 1.08;
                ctx.beginPath();
                ctx.moveTo(0, s * 0.5);
                ctx.bezierCurveTo(-s, -s * 0.1, -s * 0.6, -s * 0.92, 0, -s * 0.3);
                ctx.bezierCurveTo(s * 0.6, -s * 0.92, s, -s * 0.1, 0, s * 0.5);
                ctx.closePath(); ctx.fill(); ctx.stroke(); ctx.restore();
            }
        } else if (eyewear === 'blush') {
            ctx.fillStyle = 'rgba(255, 118, 148, 0.55)';
            for (const sx of [-d * 0.66, d * 0.66]) {
                ctx.beginPath(); ctx.ellipse(sx, er * 0.85, er * 0.66, er * 0.36, 0, 0, Math.PI * 2); ctx.fill();
            }
        }
        ctx.restore();
    }

    function drawHatPass(ctx, fr, hat, color, now, pass) {
        switch (hat) {
            case 'cap':        drawCap3D(ctx, fr, color, pass); break;
            case 'bucket':     drawBucket3D(ctx, fr, color, pass); break;
            case 'beanie':     drawBeanie3D(ctx, fr, color, pass); break;
            case 'santa':      drawSanta3D(ctx, fr, now, pass); break;
            case 'crown':      drawCrown3D(ctx, fr, pass); break;
            case 'wizard':     drawWizard3D(ctx, fr, color, pass); break;
            case 'beret':      drawBeret3D(ctx, fr, color, pass); break;
            case 'headphones': drawHeadphones3D(ctx, fr, color, pass); break;
            case 'halo':       drawHalo3D(ctx, fr, now, pass); break;
            case 'sprout':     drawSprout3D(ctx, fr, now, pass); break;
            default: break;
        }
    }

    function drawBack(ctx, sk, pose, cfg, now) {
        if (!sk || !cfg) return;
        const fr = getFrame(sk);
        if (!fr) return;
        drawHatPass(ctx, fr, cfg.hat, cfg.accessoryColor || '#E04F5F', now, 'back');
    }

    function drawFront(ctx, sk, pose, cfg, now) {
        if (!sk || !cfg) return;
        const fr = getFrame(sk);
        if (!fr) return;
        const color = cfg.accessoryColor || '#E04F5F';
        drawEyewear(ctx, fr, cfg.eyewear, color);
        drawHatPass(ctx, fr, cfg.hat, color, now, 'front');
    }

    global.PetOutfit = { applyProportions, applyPose, drawBack, drawFront };
})(window);
