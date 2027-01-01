// Filmprobe 3 (Wegwerf): Bauplan in der neuen Palette, gebauter Einflug, Licht aus/an, letztes Bild = echte App. node film3.mjs <teil> <teile> | bild <sek,…>
import { mitApp, oeffneApp } from "../../../scripts/audit/lib.mjs";
const AUS = process.env.AUS ?? "./", FPS = 30, DAUER = 6.4;
const [a, b] = process.argv.slice(2);
const alle = a === "bild" ? b.split(",").map((s) => Math.round(+s * FPS)) : Array.from({ length: Math.round(DAUER * FPS) }, (_, i) => i).filter((i) => i % +b === +a && i >= +(process.env.AB ?? 0));
await mitApp(async ({ browser, server }) => {
  const { seite, kontext } = await oeffneApp(browser, server.url, { breite: 393, hoehe: 852, skala: 2, willkommen: true, antwortart: null, kontext: { isMobile: true, hasTouch: true, reducedMotion: "reduce" } });
  await seite.addStyleTag({ content: ":root{--sicher-oben:59px!important;--sicher-unten:18px!important}" });
  await seite.evaluate(() => window.__atlas.bereit.then(() => true)); await seite.waitForTimeout(900);
  const lies = () => seite.evaluate(() => { const v = window.__atlas.viewer, k = v.kamera; k.updateMatrixWorld(true); return { p: k.position.toArray(), q: k.quaternion.toArray(), m: k.projectionMatrix.toArray() }; });
  const start = await lies(); await seite.locator("#startseite-modell").tap(); await seite.waitForTimeout(1500); const ziel = await lies();
  await seite.addStyleTag({ content: `
    body>*:not(.buehne):not(#bp),.buehne>:not(.ansicht):not(.poster){opacity:var(--ui-da,0)!important} .hinweis,.gesten,.quiz-schalter{display:none!important}
    #bp{position:fixed;inset:0;z-index:999;pointer-events:none;--tinte:#213791;--papier:#fbfaf6;--tief:#060a18;color:var(--tinte);font-family:Inter,sans-serif}
    #bp>*{position:absolute} #bp canvas,#bp svg.l{inset:0;width:100%;height:100%} #bp .blatt{inset:0;background:var(--papier)} #bp .dunkel{inset:0;background:var(--tief);opacity:0}
    #bp .wort{left:28px;top:76px;font:700 25px/1.1 Inter;letter-spacing:-.02em} #bp .unter{left:28px;top:107px;font:500 13px/1.3 Inter}
    #bp .info{right:26px;top:74px;width:44px;height:44px;border-radius:50%;border:1.5px solid color-mix(in oklab,var(--tinte) 70%,var(--papier));display:grid;place-items:center;font:600 17px/1 Inter}
    #bp .z{clip-path:inset(0 0 128.5px 0)} #bp .feld{left:15.5px;right:15.5px;top:724px;height:87px;display:grid;grid-template-columns:1.45fr 1fr;gap:10px;padding:14px}
    #bp .k{height:60px;border-radius:30px;display:grid;place-content:center;text-align:center;font:600 18px/1.15 Inter} #bp .k small{display:block;font:500 13px/1.3 Inter}
    #bp .v{background:var(--tinte);color:var(--papier)} #bp .o{box-shadow:inset 0 0 0 1.5px var(--tinte)}
    #bp .neon{opacity:0;filter:drop-shadow(0 0 2px #8daffe) drop-shadow(0 0 13px #3d63e8)}
    #bp .ring{left:196px;top:400px;width:88px;height:88px;margin:-44px 0 0 -44px;border-radius:50%;border:3px solid var(--tinte);background:rgb(33 55 145 / .16);opacity:0}
    #bp .status{left:0;right:0;top:0;height:59px;font:600 16px/1 Inter} #bp .status i{position:absolute;left:133px;top:11px;width:127px;height:37px;border-radius:19px;background:#000} #bp .status b{position:absolute;left:52px;top:22px;font-weight:600} #bp .status u{position:absolute;right:34px;top:23px;width:25px;height:12px;border-radius:4px;background:currentColor;opacity:.9} #bp .status s{position:absolute;left:127px;top:839px;width:139px;height:5px;border-radius:3px;background:currentColor}` });
  await seite.evaluate(async ([start, ziel]) => {
    const T = await import("three"), v = window.__atlas.viewer, r = v.renderer, knochen = v.ebenen.get("knochen");
    const W = 1179, H = 2556, ziel1 = new T.WebGLRenderTarget(W, H, { type: T.HalfFloatType, minFilter: T.NearestFilter, magFilter: T.NearestFilter }); ziel1.depthTexture = new T.DepthTexture(W, H, T.FloatType); const ziel2 = new T.WebGLRenderTarget(W, H);
    const mat = new T.ShaderMaterial({ uniforms: { n: { value: ziel1.texture }, d: { value: ziel1.depthTexture }, px: { value: new T.Vector2(1 / W, 1 / H) }, nah: { value: .1 }, fern: { value: 20 }, kopf: { value: new T.Vector4() }, neon: { value: 0 } },
      vertexShader: "varying vec2 u; void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}",
      fragmentShader: `varying vec2 u; uniform sampler2D n,d; uniform vec2 px; uniform float nah,fern,neon; uniform vec4 kopf;
        float z(vec2 p){float t=texture2D(d,p).x; return t>=1.?fern: nah*fern/(fern-t*(fern-nah));} vec3 N(vec2 p){return texture2D(n,p).xyz*2.-1.;}
        float kante(float w,float gz,float gn){ vec2 o=px*w; float c=z(u); float l=z(u-vec2(o.x,0.)),r=z(u+vec2(o.x,0.)),a=z(u+vec2(0.,o.y)),b=z(u-vec2(0.,o.y)); float m=min(c,min(min(l,r),min(a,b)));
          float dz=abs(l+r-2.*c)+abs(a+b-2.*c); vec3 q=N(u+vec2(o.x,0.))-N(u-vec2(o.x,0.)), s=N(u+vec2(0.,o.y))-N(u-vec2(0.,o.y)); return max(smoothstep(gz,gz*2.2,dz/m), c>=fern*.99?0.:smoothstep(gn,gn*1.7,length(q)+length(s))); }
        void main(){ vec2 p=u/px; float c=z(u); bool voll=c<fern*.99; float t=max(kante(2.5,.05,9.),max(kante(1.7,.012,9.)*.9,kante(1.,.0035,1.25)*.62));
          if(voll){ vec3 m=normalize(N(u)); float l=clamp(dot(m,normalize(vec3(.55,.62,.62))),0.,1.); float rand=1.-clamp(m.z,0.,1.); float hohl=0.;
            for(int i=0;i<12;i++){ float a=float(i)*.5236; float q=(mod(float(i),2.)<.5)?17.:39.; hohl+=clamp((c-z(u+vec2(cos(a),sin(a))*px*q)-.006)/.05,0.,1.); } hohl/=12.;
            float imKopf=step(kopf.x,u.x)*step(u.x,kopf.z)*step(kopf.y,u.y)*step(u.y,kopf.w);
            float k=clamp((.60-l)*1.25+rand*.24+hohl*1.2,0.,1.); float w=abs(fract((p.x*.42+p.y*.9)*.098+(m.x*5.+m.y*3.)*.15)-.5)*2.; t=max(t,smoothstep(.95-k*.5,1.12-k*.5,w)*smoothstep(.14,.24,k)*.66);
            float tief=clamp((k-.80)*3.4,0.,1.); float w2=abs(fract((p.x*.9-p.y*.42)*.098+(m.x*3.-m.y*5.)*.15)-.5)*2.; t=max(t,smoothstep(.95-tief*.42,1.12-tief*.42,w2)*step(.05,tief)*.6);
            t=max(t,smoothstep(.20,.46,hohl)*.82*imKopf); }
          vec3 tinte=vec3(.129,.216,.569), papier=vec3(.984,.980,.965), glut=vec3(.655,.765,1.);
          gl_FragColor = neon>.5 ? vec4(glut,t) : voll ? vec4(mix(papier,tinte,t),1.) : vec4(tinte,t); }`, transparent: true, blending: T.NoBlending, depthTest: false, depthWrite: false, toneMapped: false });
    const buehne = new T.Scene(); buehne.add(new T.Mesh(new T.PlaneGeometry(2, 2), mat)); const flach = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1), normal = new T.MeshNormalMaterial({ side: T.DoubleSide });
    // Kameras: Papier = Startkamera auf 92 %, Scheitel bei 142 pt; am Ende die echte Modellansicht, 12° weiter nach vorn gedreht.
    const mach = (z) => { const k = new T.PerspectiveCamera(); k.matrixAutoUpdate = true; k.position.fromArray(z.p); k.quaternion.fromArray(z.q); k.projectionMatrix.fromArray(z.m); return k; };
    const klar = (x) => Math.min(1, Math.max(0, x)), glatt = (x) => { x = klar(x); return x * x * (3 - 2 * x); }, auslauf = (x, p = 2.7) => 1 - Math.pow(1 - klar(x), p);
    const kamera = (() => { const A = mach(start), B = mach(ziel); const scheitel = new T.Vector3(0, 1.705, 0); A.updateMatrixWorld(true); const oben = scheitel.clone().applyMatrix4(A.matrixWorldInverse).applyMatrix4(A.projectionMatrix); const S = .868; const sollY = 1 - 2 * 140 / 852;
      const papier = new T.Matrix4().set(S, 0, 0, 0, 0, S, 0, sollY - oben.y * S, 0, 0, 1, 0, 0, 0, 0, 1).multiply(A.projectionMatrix);
      // im Clipraum verschoben: Versatz gilt je w, daher als Zeile auf w
      papier.copy(A.projectionMatrix); const e = papier.elements; for (const s of [0, 4, 8, 12]) { const w = e[s + 3]; e[s] = e[s] * S; e[s + 1] = e[s + 1] * S + (sollY - oben.y * S) * w; }
      const dreh = (k, grad, um) => { const q = new T.Quaternion().setFromAxisAngle(new T.Vector3(0, 1, 0), grad * Math.PI / 180); k.position.sub(um).applyQuaternion(q).add(um); k.quaternion.premultiply(q); };
      { const e = B.projectionMatrix.elements; for (const s of [0, 4, 8, 12]) { e[s] *= .955; e[s + 1] *= .955; } } return (e, wink, tief) => { const k = new T.PerspectiveCamera(); k.position.copy(A.position).lerp(B.position, e); k.quaternion.copy(A.quaternion).slerp(B.quaternion, e); const m = k.projectionMatrix.elements; for (let i = 0; i < 16; i++) m[i] = papier.elements[i] * (1 - e) + B.projectionMatrix.elements[i] * e; for (const s of [0, 4, 8, 12]) m[s + 1] -= tief / 426 * m[s + 3]; dreh(k, wink, new T.Vector3()); k.updateMatrixWorld(true); k.projectionMatrixInverse.copy(k.projectionMatrix).invert(); return k; }; })();
    const kp = kamera(0, 0, 0); const re = new T.Vector3().setFromMatrixColumn(kp.matrixWorld, 0), vorn = new T.Vector3().setFromMatrixColumn(kp.matrixWorld, 2), hoch = new T.Vector3(0, 1, 0);
    const nah = -kp.projectionMatrix.elements[14] / (1 - kp.projectionMatrix.elements[10]), fern = kp.projectionMatrix.elements[14] / (kp.projectionMatrix.elements[10] + 1); mat.uniforms.nah.value = Math.abs(nah); mat.uniforms.fern.value = Math.abs(fern);
    // Einflug: jede Einheit hat Start, Dauer, Weg (rechts, hoch, nach vorn in m), Drehung (höchstens 35°) und gemeinsamen Drehpunkt.
    knochen.updateMatrixWorld(true); const wirbel = ["os-coccygis", "os-sacrum", ...[5, 4, 3, 2, 1].map((i) => "vertebra-l" + i), ...Array.from({ length: 12 }, (_, i) => "vertebra-th" + (12 - i)), ...Array.from({ length: 7 }, (_, i) => "vertebra-c" + (7 - i))];
    const teile = []; knochen.traverse((o) => { if (!o.isMesh) return; const id = o.userData?.id ?? "", k = new T.Box3().setFromObject(o).getCenter(new T.Vector3()); const li = /-r$/.test(id) ? -1 : /-l$/.test(id) ? 1 : 0; let e;
      const wi = wirbel.indexOf(id);
      if (wi >= 0 && wi < 2) e = { s: .06, f: .5, x: 0, y: -.72, z: 0, g: 0, um: k };
      else if (wi >= 0) e = { s: .05 + wi * .0175, f: .5, x: (wi % 2 ? 1 : -1) * .62, y: 0, z: .1, g: 28 * (wi % 2 ? 1 : -1), um: k };
      else if (/^os-coxae/.test(id)) e = { s: 0, f: .52, x: li * .62, y: -.06, z: .15, g: li * 30, um: k };
      else if (/^(costa|cartilago)/.test(id)) { const i = +id.match(/-(\d+)-/)[1]; e = { s: .54 + i * .011, f: .54, x: li * .62, y: 0, z: .05, g: li * 24, um: new T.Vector3(li * .08, k.y, 0) }; }
      else if (/sterni|xiphoideus/.test(id)) e = { s: .60, f: .54, x: .62, y: 0, z: .05, g: 24, um: new T.Vector3(.08, k.y, 0) };
      else if (/^(clavicula|scapula)/.test(id)) e = { s: .80, f: .46, x: li * .5, y: .02, z: .1, g: li * 25, um: k };
      else if (/^humerus/.test(id)) e = { s: .90, f: .46, x: li * .48, y: -.04, z: .1, g: li * 22, a: "z", um: k };
      else if (/^(radius|ulna)/.test(id)) e = { s: 1.0, f: .46, x: li * .42, y: -.12, z: .1, g: li * 22, a: "z", um: new T.Vector3(li * .245, .975, 0) };
      else if (/^femur/.test(id)) e = { s: .82, f: .5, x: li * .2, y: -.85, z: .1, g: li * 14, a: "z", um: k };
      else if (/^(tibia|fibula|patella)/.test(id)) e = { s: .96, f: .5, x: li * .12, y: -.6, z: .1, g: li * 10, a: "z", um: new T.Vector3(li * .09, .25, 0) };
      else if (/hyoideum/.test(id)) e = { s: .47, f: .5, x: .6, y: 0, z: .1, g: 20, um: k };
      else if (/mandibula/.test(id)) e = { s: 1.72, f: .46, x: .52, y: -.01, z: .25, g: 30, um: new T.Vector3(0, 1.6, 0), kiefer: true };
      else if (k.y > 1.5) { const gesicht = /frontale|maxilla|zygom|nasal|lacrim|palatin|vomer|ethmoid|sphenoid|concha/.test(id); e = gesicht ? { s: 1.72, f: .46, x: .52, y: -.01, z: .25, g: 30, um: new T.Vector3(0, 1.6, 0) } : { s: 1.66, f: .46, x: -.52, y: -.01, z: .1, g: -30, um: new T.Vector3(0, 1.6, 0) }; }
      else if (k.y > .6) { const w = new T.Vector3(li * .275, .85, .03); e = { s: 1.10, f: .5, x: li * .3, y: -.2, z: .1, g: li * 20, a: "z", um: w, auf: k.clone().sub(w).multiplyScalar(.55) }; }
      else e = { s: 1.06, f: .5, x: 0, y: -.5, z: 0, g: 0, um: k };
      const achse = e.a === "z" ? vorn : hoch; teile.push({ o, id, k, e, achse, basis: o.matrixWorld.clone(), sicht: o.visible }); });
    // Mund fast schließen (dem Modell fehlen die Zähne): Unterkiefer um die Kiefergelenke
    { const u = teile.find((x) => x.id === "mandibula"), box = new T.Box3().setFromObject(u.o); const um = new T.Vector3(0, box.max.y - .008, box.min.z + .012); const q = new T.Matrix4().makeTranslation(um.x, um.y, um.z).multiply(new T.Matrix4().makeRotationX(-(window.__mund ?? 9) * Math.PI / 180)).multiply(new T.Matrix4().makeTranslation(-um.x, -um.y, -um.z)); u.basis.premultiply(q); u.gelenk = um; }
    const FLUG0 = .20, E = FLUG0 + 2.24, T0 = E + 1.95; window.__zeiten = { E, T0 };
    const bp = document.createElement("div"); bp.id = "bp"; bp.innerHTML = `<div class="blatt"></div><svg class="l" viewBox="0 0 393 852" fill="none" stroke="#213791" stroke-width="1"><path class="r" d="M196.5 63.5H16.5a2 2 0 0 0-2 2V809.5a2 2 0 0 0 2 2H196.5" pathLength="1"/><path class="r" d="M196.5 63.5H376.5a2 2 0 0 1 2 2V809.5a2 2 0 0 1-2 2H196.5" pathLength="1"/></svg><canvas class="z" width="786" height="1704"></canvas><div class="feld"><div class="k v">Weiterlernen<small>12 fällig</small></div><div class="k o">Erklärungen</div></div><svg class="l" viewBox="0 0 393 852" fill="none" stroke="#213791" stroke-width="1"><path class="r" d="M196.5 723.5H14.5" pathLength="1"/><path class="r" d="M196.5 723.5H378.5" pathLength="1"/></svg><div class="wort">Lernatlas</div><div class="unter">Bewegungsapparat</div><div class="info">i</div><div class="ring"></div><div class="dunkel"></div><canvas class="neon" width="786" height="1704"></canvas><div class="status"><b>9:41</b><i></i><u></u><s></s></div>`;
    document.body.append(bp); const q = (s) => bp.querySelector(s), cz = q(".z"), cn = q(".neon"); const zw = document.createElement("canvas"); zw.width = W; zw.height = H; const zx = zw.getContext("2d");
    const lichter = []; v.szene.traverse((o) => o.isLight && lichter.push(o)); const dl = lichter.filter((x) => x.isDirectionalLight), he = lichter.find((x) => x.isHemisphereLight);
    he.intensity = .42; dl[0].color.set("#ffe9cf"); dl[0].intensity = 3.5; dl[0].position.set(1.9, 1.5, .85); dl[1].color.set("#5f7fd6"); dl[1].intensity = .5; dl[2].color.set("#9db8ff"); dl[2].intensity = 4.2; v.szene.environmentIntensity = .15;
    const M = new T.Matrix4(), R = new T.Matrix4(), V = new T.Vector3();
    const setze = (flug) => { for (const x of teile) { const e = x.e, l = (flug - e.s) / e.f, rest = 1 - auslauf(l); x.da = x.sicht && l > 0; V.set(0, 0, 0).addScaledVector(re, e.x * rest).addScaledVector(hoch, e.y * rest).addScaledVector(vorn, e.z * rest); if (e.auf) V.addScaledVector(e.auf, rest * 1.6); R.makeRotationAxis(x.achse, e.g * Math.PI / 180 * rest); M.makeTranslation(e.um.x + V.x, e.um.y + V.y, e.um.z + V.z).multiply(R).multiply(new T.Matrix4().makeTranslation(-e.um.x, -e.um.y, -e.um.z)); if (e.kiefer) { const auf = 11 * (1 - glatt((flug - 2.0) / .2)), g = x.gelenk; M.multiply(new T.Matrix4().makeTranslation(g.x, g.y, g.z)).multiply(new T.Matrix4().makeRotationX(auf * Math.PI / 180)).multiply(new T.Matrix4().makeTranslation(-g.x, -g.y, -g.z)); } M.multiply(x.basis); x.o.matrixWorld.copy(M); x.o.matrixWorldAutoUpdate = false; x.o.frustumCulled = false; } };
    const linien = (cv, kam, neon) => { const weg = []; v.szene.traverse((o) => { if ((o.isMesh || o.isPoints || o.isLine || o.isSprite) && o.visible && !teile.some((x) => x.o === o)) { weg.push(o); o.visible = false; } }); for (const x of teile) x.o.visible = x.da;
      const kb = new T.Box3(); for (const x of teile) if (x.k.y > 1.5 && !/vertebra|hyoid/.test(x.id)) kb.expandByPoint(x.k); kb.expandByScalar(.075); const ecken = [0, 1, 2, 3, 4, 5, 6, 7].map((i) => new T.Vector3(i & 1 ? kb.min.x : kb.max.x, i & 2 ? 1.525 : kb.max.y, i & 4 ? kb.min.z : kb.max.z).applyMatrix4(kam.matrixWorldInverse).applyMatrix4(kam.projectionMatrix)); mat.uniforms.kopf.value.set(...[Math.min(...ecken.map((p) => p.x)), Math.min(...ecken.map((p) => p.y)), Math.max(...ecken.map((p) => p.x)), Math.max(...ecken.map((p) => p.y))].map((w) => w / 2 + .5)); mat.uniforms.neon.value = neon ? 1 : 0;
      const sa = v.szene.matrixWorldAutoUpdate, hg = v.szene.background, tm = r.toneMapping; v.szene.matrixWorldAutoUpdate = false; v.szene.background = null; v.szene.overrideMaterial = normal; r.toneMapping = T.NoToneMapping; r.setRenderTarget(ziel1); r.setClearColor(0x8080ff, 1); r.clear(); r.render(v.szene, kam); v.szene.overrideMaterial = null; v.szene.background = hg; v.szene.matrixWorldAutoUpdate = sa;
      r.setRenderTarget(ziel2); r.setClearColor(0x000000, 0); r.clear(); r.render(buehne, flach); const roh = new Uint8Array(W * H * 4); r.readRenderTargetPixels(ziel2, 0, 0, W, H, roh); r.setRenderTarget(null); r.toneMapping = tm; for (const o of weg) o.visible = true; for (const x of teile) x.o.visible = x.sicht;
      const bd = zx.createImageData(W, H), a = new Uint32Array(bd.data.buffer), c = new Uint32Array(roh.buffer); for (let y = 0; y < H; y++) a.set(c.subarray((H - 1 - y) * W, (H - y) * W), y * W); zx.putImageData(bd, 0, 0); const cx = cv.getContext("2d"); cx.clearRect(0, 0, 786, 1704); cx.imageSmoothingQuality = "high"; cx.drawImage(zw, 0, 0, 786, 1704); };
    let merk = ""; const wurzel = document.documentElement;
    window.__bild = (s) => { const n = s - T0, nach = s - E, dunkel = n >= 0;
      bp.querySelectorAll(".r").forEach((p, i) => { const e = glatt((s - (i > 1 ? .08 : 0)) / (i > 1 ? .16 : .26)); p.style.strokeDasharray = e >= 1 ? "none" : `${e} 2`; p.style.opacity = e > .002 ? 1 : 0; });
      const da = 1; for (const k of [".wort", ".unter", ".info"]) q(k).style.opacity = da; q(".feld").style.opacity = 1; q(".feld").querySelectorAll(".k").forEach((k) => (k.style.opacity = da));
      const nick = nach > 0 && nach < .26 ? 3 * Math.sin(Math.PI * nach / .26) : 0, wd = (nach - .4) / 1.35, wende = wd > 0 && wd < 1 ? 9 * Math.sin(Math.PI * wd) * Math.sin(Math.PI * Math.min(1, wd * 1)) : 0;
      if (!dunkel) { const sig = JSON.stringify([s < E ? s : E, nick, wende]); if (sig !== merk) { setze(s - FLUG0); linien(cz, kamera(0, wende, nick), false); merk = sig; } }
      const rg = (s - (T0 - .27)) / .27; q(".ring").style.cssText = `opacity:${rg > 0 && rg < 1 ? Math.min(1, 1.5 * (1 - rg)) : 0};transform:scale(${.35 + .65 * auslauf(rg)})`;
      q(".status").style.color = dunkel ? "#fbfaf6" : "#10162b";
      for (const k of [".blatt", ".z", ".feld", ".wort", ".unter", ".info"]) if (dunkel) q(k).style.opacity = 0; if (dunkel) bp.querySelectorAll("svg.l").forEach((e) => (e.style.opacity = 0));
      if (dunkel) { setze(99); const e = glatt((n - .40) / .62), kam = kamera(e, 12 * e, 0); q(".dunkel").style.opacity = 1;
        const st = [[0, .28], [.24, .28], [.27, 1], [.31, .6], [.36, 1], [9, 1]]; let gl = 1; for (let i = 1; i < st.length; i++) if (n >= st[i - 1][0] && n < st[i][0]) gl = st[i - 1][1] + (st[i][1] - st[i - 1][1]) * (n - st[i - 1][0]) / (st[i][0] - st[i - 1][0]);
        const p = glatt((n - .45) / .47) * 150 - 25, maske = p >= 124 ? "linear-gradient(transparent,transparent)" : `linear-gradient(205deg,transparent ${p - 17}%,#000 ${p}%)`; for (const k of [".dunkel", ".neon"]) { q(k).style.webkitMaskImage = maske; q(k).style.maskImage = maske; }
        if (p < 124) linien(cn, kam, true); q(".neon").style.opacity = p < 124 ? gl : 0; r.render(v.szene, kam); wurzel.style.setProperty("--ui-da", glatt((n - .90) / .26)); } };
  }, [start, ziel]);
  if (a === "0" || a === "bild") console.log(JSON.stringify(await seite.evaluate(() => window.__zeiten)));
  const t0 = Date.now(); for (const i of alle) { await seite.evaluate((s) => window.__bild(s), i / FPS); await seite.screenshot({ path: `${AUS}${a === "bild" ? "probe-" : "b-"}${String(i).padStart(4, "0")}.jpg`, type: "jpeg", quality: 92 }); }
  console.log(a, alle.length, "Bilder in", ((Date.now() - t0) / 1000).toFixed(1), "s"); await kontext.close();
});
