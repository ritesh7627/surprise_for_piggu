(() => {
  "use strict";

  const WORDS = [
    ["English", "I love you"], ["Hindi", "मुझे तुमसे प्यार है"], ["Bengali", "আমি তোমাকে ভালোবাসি"],
    ["Tamil", "நான் உன்னை காதலிக்கிறேன்"], ["Telugu", "నేను నిన్ను ప్రేమిస్తున్నాను"], ["Marathi", "माझं तुझ्यावर प्रेम आहे"],
    ["Gujarati", "હું તને પ્રેમ કરું છું"], ["Kannada", "ನಾನು ನಿನ್ನನ್ನು ಪ್ರೀತಿಸುತ್ತೇನೆ"], ["Malayalam", "ഞാൻ നിന്നെ സ്നേഹിക്കുന്നു"],
    ["Punjabi", "ਮੈਨੂੰ ਤੇਰੇ ਨਾਲ ਪਿਆਰ ਹੈ"], ["Odia", "ମୁଁ ତୁମକୁ ଭଲପାଏ"], ["Urdu", "مجھے تم سے محبت ہے"],
    ["Assamese", "মই তোমাক ভাল পাওঁ"], ["Nepali", "म तिमीलाई माया गर्छु"], ["Sinhala", "මම ඔයාට ආදරෙයි"],
    ["Spanish", "Te amo"], ["French", "Je t’aime"], ["Italian", "Ti amo"], ["Portuguese", "Eu te amo"],
    ["German", "Ich liebe dich"], ["Dutch", "Ik hou van jou"], ["Swedish", "Jag älskar dig"],
    ["Danish", "Jeg elsker dig"], ["Norwegian", "Jeg elsker deg"], ["Finnish", "Rakastan sinua"],
    ["Icelandic", "Ég elska þig"], ["Polish", "Kocham cię"], ["Czech", "Miluji tě"],
    ["Slovak", "Ľúbim ťa"], ["Hungarian", "Szeretlek"], ["Romanian", "Te iubesc"],
    ["Turkish", "Seni seviyorum"], ["Greek", "Σ’ αγαπώ"], ["Russian", "Я тебя люблю"],
    ["Ukrainian", "Я тебе кохаю"], ["Croatian", "Volim te"], ["Estonian", "Ma armastan sind"],
    ["Latvian", "Es tevi mīlu"], ["Lithuanian", "Aš tave myliu"], ["Albanian", "Të dua"],
    ["Irish", "Is breá liom thú"], ["Welsh", "Rwy’n dy garu di"], ["Catalan", "T’estimo"],
    ["Basque", "Maite zaitut"], ["Arabic", "أحبك"], ["Persian", "دوستت دارم"],
    ["Kurdish", "Ez ji te hez dikim"], ["Georgian", "მიყვარხარ"], ["Armenian", "Ես քեզ սիրում եմ"],
    ["Japanese", "愛してる"], ["Korean", "사랑해"], ["Chinese", "我爱你"],
    ["Thai", "ฉันรักเธอ"], ["Indonesian", "Aku cinta kamu"], ["Filipino", "Mahal kita"],
    ["Swahili", "Nakupenda"], ["Zulu", "Ngiyakuthanda"], ["Afrikaans", "Ek is lief vir jou"],
    ["Hawaiian", "Aloha au iā ʻoe"], ["Esperanto", "Mi amas vin"]
  ];

  const FONT_FAMILY = 'Georgia, "Noto Serif", "Times New Roman", serif';
  const PHOTO_W = 960;
  const PHOTO_H = 1200;
  const TYPING_STOPS = [0.9, 1.2, 1.5, 1.74, 1.96, 2.2, 2.42, 3.05, 3.3, 3.54];

  const clamp = (v, min, max) => Math.min(max, Math.max(min, v));
  const smoothstep = (e0, e1, x) => {
    const t = clamp((x - e0) / (e1 - e0), 0, 1);
    return t * t * (3 - 2 * t);
  };
  const smootherstep = (e0, e1, x) => {
    const t = clamp((x - e0) / (e1 - e0), 0, 1);
    return t * t * t * (t * (6 * t - 15) + 10);
  };
  const lerp = (a, b, t) => a + (b - a) * t;

  let cachedAtlas = null;

  function extractAlpha(canvas) {
    const data = canvas.getContext("2d").getImageData(0, 0, canvas.width, canvas.height).data;
    const alpha = new Uint8Array(canvas.width * canvas.height);
    for (let i = 0; i < alpha.length; i++) alpha[i] = data[4 * i + 3];
    return alpha;
  }

  function hasGlyph(ctx, text) {
    const sample = (ch) => {
      ctx.clearRect(0, 0, 60, 60);
      ctx.fillText(ch, 8, 42);
      return ctx.getImageData(0, 0, 60, 60).data;
    };
    const nonLatin = [...text].find((ch) => ch.trim() && ch.charCodeAt(0) > 591);
    if (!nonLatin) return true;
    const a = sample(nonLatin);
    const b = sample("");
    let sum = 0;
    let diff = 0;
    for (let i = 3; i < a.length; i += 4) {
      sum += a[i];
      diff += Math.abs(a[i] - b[i]);
    }
    return sum > 0 && diff > 0.12 * sum;
  }

  function buildAtlas() {
    if (cachedAtlas) return cachedAtlas;

    const probe = document.createElement("canvas");
    probe.width = probe.height = 60;
    const pCtx = probe.getContext("2d", { willReadFrequently: true });
    pCtx.font = `700 32px ${FONT_FAMILY}`;
    const supported = WORDS.filter(([, text]) => hasGlyph(pCtx, text));

    const sharp = document.createElement("canvas");
    sharp.width = 2048;
    sharp.height = 4096;
    const sCtx = sharp.getContext("2d", { willReadFrequently: true });
    sCtx.font = `700 74px ${FONT_FAMILY}`;
    sCtx.textBaseline = "alphabetic";
    sCtx.fillStyle = "#fff";

    const glow = document.createElement("canvas");
    glow.width = 512;
    glow.height = 1024;
    const gCtx = glow.getContext("2d", { willReadFrequently: true });
    gCtx.font = `700 18.5px ${FONT_FAMILY}`;
    gCtx.shadowColor = "#fff";
    gCtx.shadowOffsetX = 4000;

    const placedWords = [];
    let x = 0;
    let y = 0;

    for (const [lang, text] of supported) {
      const mWidth = sCtx.measureText(text).width;
      const scale = Math.min(1, 944 / mWidth);
      const boxW = Math.ceil(mWidth * scale + 80);
      if (x + boxW > 2048) {
        x = 0;
        y += 128;
      }
      if (y + 128 > 4096) break;

      const baselineY = y + 83.2;
      sCtx.save();
      sCtx.translate(x + 40, baselineY);
      sCtx.scale(scale, scale);
      sCtx.fillText(text, 0, 0);
      sCtx.restore();

      for (const blur of [5, 14]) {
        gCtx.save();
        gCtx.shadowBlur = blur;
        gCtx.translate((x + 40) / 4 - 4000, baselineY / 4);
        gCtx.scale(scale, scale);
        gCtx.fillText(text, 0, 0);
        gCtx.restore();
      }

      placedWords.push({
        lang,
        text,
        u: [x / 2048, y / 4096, (x + boxW) / 2048, (y + 128) / 4096],
        w: boxW
      });
      x += boxW;
    }

    const totalW = 80 + sCtx.measureText("I love you").width;
    const edges = [...Array(11).keys()].map(
      (i) => (40 + sCtx.measureText("I love you".slice(0, i)).width) / totalW
    );

    cachedAtlas = {
      sharp: extractAlpha(sharp),
      glow: extractAlpha(glow),
      w: 2048,
      h: 4096,
      gw: glow.width,
      gh: glow.height,
      edges,
      words: placedWords
    };
    return cachedAtlas;
  }

  function timeline(t, spots, start) {
    const zoomOut = smootherstep(4.1, 15, t);
    let typed = 0;
    for (const s of TYPING_STOPS) typed += smoothstep(s, s + 0.16, t);

    const tour = smootherstep(18, 21.4, t) * (1 - smootherstep(27.6, 31, t));
    const seg = clamp((t - 19.6) / 4.1, 0, 2);
    const idx = Math.min(1, Math.floor(seg));
    const f = smootherstep(0, 1, seg - idx);
    const [p0, p1] = [spots[idx], spots[idx + 1]];
    const spotX = lerp(p0[0], p1[0], f) + 0.01 * Math.sin(0.9 * t);
    const spotY = lerp(p0[1], p1[1], f) + 0.008 * Math.cos(0.75 * t);
    const tourZoom = Math.exp(Math.log(2.7) * tour);
    const camScale = (1 - 1 / tourZoom) * 1.1;

    return {
      zoom: Math.exp(Math.log(start.zoom * (1 + 0.03 * Math.max(0, 1 - t / 4))) * (1 - zoomOut)) * tourZoom,
      x: spotX * camScale,
      y: lerp(start.y, 0, zoomOut) + spotY * camScale,
      photo: smoothstep(9.6, 15.2, t),
      reveal: smoothstep(4.3, 9.5, t),
      spotX,
      spotY,
      spot: smoothstep(0.15, 0.9, tour),
      typed,
      caret: t < 4.6 ? (t < 0.8 || t > 3.7 ? +(Math.sin(7.4 * t) > -0.2) : 1) * (1 - smoothstep(4.2, 4.6, t)) : 0,
      line1: smoothstep(6.6, 7.8, t) * (1 - smoothstep(10.4, 11.6, t)),
      line2: Math.max(smoothstep(14.6, 15.8, t) * (1 - smoothstep(18, 19.2, t)), smoothstep(30, 31.4, t))
    };
  }

  const VERT_SRC = `#version 300 es
precision highp float;
layout(location=0) in vec2 corner;
layout(location=1) in vec4 place;
layout(location=2) in vec4 uvs;
layout(location=3) in vec4 rnd;
uniform vec2 uCam;
uniform float uZoom;
uniform vec2 uView;
uniform float uReveal, uPhoto, uTime, uSpot, uSpotR, uSway;
uniform vec2 uSpotAt;
out vec2 vUv;
out vec2 vHome;
out vec2 vIn;
out float vNear;
out float vShow;
out float vTurn;
flat out vec3 vRnd;
flat out float vFirst;

void main() {
  vec2 d = (place.xy - uSpotAt) / vec2(uSpotR * 1.25, uSpotR);
  float near = uSpot * exp(-dot(d, d) * 1.4);
  vec2 at = place.xy + corner * place.zw * (1.0 + near * 0.75);
  if (rnd.w <= 0.0) {
    at += uSway * (
      vec2(sin(uTime * 0.75 + place.y * 11.0 + place.x * 3.0) * 0.0036,
           sin(uTime * 0.95 + place.x * 8.0 - place.y * 5.0) * 0.0028)
      + place.w * 0.08 * vec2(1.2 * sin(uTime * (0.7 + rnd.x * 0.6) + rnd.x * 6.28),
                              cos(uTime * (0.8 + rnd.y * 0.6) + rnd.y * 6.28))
    );
  }
  at += near * place.w * 0.5 * vec2(sin(uTime * 0.9 + rnd.x * 6.28), cos(uTime * 1.1 + rnd.y * 6.28));
  gl_Position = vec4((at - uCam) * uZoom / uView, 0.0, 1.0);
  vUv = mix(uvs.xy, uvs.zw, vec2(corner.x + 0.5, 0.5 - corner.y));
  vHome = place.xy + corner * place.zw;
  vIn = vec2(corner.x + 0.5, corner.y);
  vNear = near;
  vRnd = rnd.xyz;
  vFirst = rnd.w;
  float far = min(1.0, length(place.xy * vec2(1.0, 1.4)) * 9.0);
  vShow = rnd.w > 0.0 ? 1.0 : smoothstep(0.0, 1.0, uReveal * 2.4 - far * 0.55 - rnd.z * 0.85);
  vTurn = smoothstep(0.0, 1.0, uPhoto * 2.0 - rnd.z * 0.55 - min(0.45, length(place.xy) * 0.7));
  if (vShow <= 0.0) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
}`;

  const FRAG_SRC = `#version 300 es
precision highp float;
in vec2 vUv;
in vec2 vHome;
in vec2 vIn;
in float vNear;
in float vShow;
in float vTurn;
flat in vec3 vRnd;
flat in float vFirst;
uniform sampler2D uSharp, uGlow, uPhotoTex;
uniform float uTime, uColour, uGain, uSoft, uEdge, uCaret;
out vec4 o;

void main() {
  float ink = texture(uSharp, vUv, uSoft).r;
  float halo = texture(uGlow, vUv).r
    * smoothstep(0.5, 0.3, abs(vIn.y))
    * smoothstep(0.0, 0.07, vIn.x)
    * smoothstep(1.0, 0.93, vIn.x);
  vec4 ph = texture(uPhotoTex, vec2(vHome.x / 0.80 + 0.5, 0.5 - vHome.y));
  float l = ph.a;
  vec3 neon = mix(vec3(1.0, 0.80, 0.54), vec3(1.0, 0.66, 0.58), smoothstep(0.35, 0.75, vRnd.y)) * (0.78 + 0.42 * vRnd.x);
  vec3 shine = vec3(1.0, 0.60, 0.34) * (0.75 + 0.5 * vRnd.x);
  float caret = 0.0;
  if (vFirst > 0.0) {
    neon = vec3(1.0, 0.90, 0.74);
    shine = vec3(1.0, 0.62, 0.34) * 1.35;
    float upto = 1.0 - step(uEdge, vIn.x);
    float lit = 1.0 - smoothstep(uEdge - 0.015, uEdge + 0.05, vIn.x);
    ink *= upto;
    halo *= lit;
    float cx = abs(vIn.x - uEdge - 0.012);
    caret = uCaret * step(cx, 0.0042) * step(abs(vIn.y + 0.05), 0.30);
    halo += uCaret * 0.5 * exp(-cx * cx * 2600.0) * smoothstep(0.5, 0.2, abs(vIn.y + 0.05));
  }
  float beat = 0.92 + 0.08 * sin(uTime * 1.2 + vRnd.z * 6.28);
  vec3 a = (neon * (ink * 0.95 + caret) + shine * halo * 0.5) * beat;
  float bold = ink * (0.62 + 1.15 * l) + halo * l * l * 0.22;
  vec3 grey = vec3(1.0, 0.90, 0.79) * l;
  vec3 full = ph.rgb * (0.25 + l * 1.15) / max(0.35, max(ph.r, max(ph.g, ph.b)));
  vec3 b = (mix(grey, full, uColour) * bold + vec3(0.075, 0.050, 0.037) * ink) * uGain;
  float top = max(ph.r, max(ph.g, ph.b));
  vec3 warm = mix(vec3(dot(ph.rgb, vec3(0.333))), ph.rgb, 1.55) / max(0.3, top);
  vec3 c = clamp(warm, 0.0, 1.4) * (ink * (0.30 + 0.75 * l) + halo * (0.05 + 0.26 * l));
  vec3 col = mix(mix(a, b, vTurn), c, smoothstep(0.0, 0.85, vNear) * vTurn);
  o = vec4(col * vShow, 1.0);
}`;

  function layoutWords(atlas, halfW, halfH) {
    let seed = 7;
    const rand = () => {
      seed = (seed + 0x6d2b79f5) | 0;
      let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 0x100000000;
    };

    const unit = 0.004 / 72.52;
    const rowH = unit * 128;
    const gap = unit * 23.68;
    const verts = [];
    const rows = [];
    let deck = [];

    const nextWord = () => {
      if (!deck.length) {
        deck = atlas.words.map((_, i) => i);
        for (let i = deck.length - 1; i > 0; i--) {
          const j = Math.floor(rand() * (i + 1));
          [deck[i], deck[j]] = [deck[j], deck[i]];
        }
      }
      return deck.pop();
    };

    const extra = Math.ceil(Math.max(0, halfH - 0.5) / 0.004);
    const totalRows = 250 + 2 * extra;
    const top = 0.5 + 0.004 * extra;
    const centerRow = extra + 125;

    for (let r = 0; r < totalRows; r++) {
      const y = top - (r + 0.5) * 0.004;
      const rowItems = [];

      const pushWord = (wordIdx, xStart, isFirst = false) => {
        const w = atlas.words[wordIdx];
        const width = (w.w - 80) * unit;
        const cx = xStart + width / 2;
        verts.push(cx, y, w.w * unit, rowH, ...w.u, rand(), rand(), rand(), isFirst ? atlas.edges[7] : 0);
        rowItems.push({ x: xStart, end: xStart + width, word: wordIdx });
        return width;
      };

      const firstW = (atlas.words[0].w - 80) * unit;
      let rx = r === centerRow ? firstW / 2 + gap : 0.04 * rand();
      let lx = r === centerRow ? -firstW / 2 - gap : rx - gap;

      if (r === centerRow) pushWord(0, -firstW / 2, true);
      while (rx < halfW) rx += pushWord(nextWord(), rx) + gap;
      while (lx > -halfW) {
        const idx = nextWord();
        lx -= (atlas.words[idx].w - 80) * unit;
        pushWord(idx, lx);
        lx -= gap;
      }

      rows.push(rowItems.sort((a, b) => a.x - b.x));
    }

    const firstW = (atlas.words[0].w - 80) * unit;
    return {
      n: verts.length / 12,
      data: new Float32Array(verts),
      rows,
      top,
      pitch: 0.004,
      start: { zoom: 0.6 / firstW, y: top - (centerRow + 0.5) * 0.004 }
    };
  }

  class LoveStage {
    constructor(canvas) {
      this.canvas = canvas;
      this.spots = [[-0.1, 0.12], [0.1, 0.05], [0, -0.1]];
      this.uniforms = {};
      this.sway = +!matchMedia("(prefers-reduced-motion: reduce)").matches;

      const gl = canvas.getContext("webgl2", {
        alpha: false,
        antialias: false,
        preserveDrawingBuffer: true,
        powerPreference: "high-performance"
      });
      if (!gl) throw new Error("WebGL2 not supported");
      this.gl = gl;

      const atlas = buildAtlas();
      const [vw, vh] = this.view();
      this.placed = layoutWords(atlas, clamp(1.06 * vw, 0.4, 1.5), clamp(1.06 * vh, 0.5, 1.2));
      this.edges = atlas.edges;
      this.start = this.placed.start;

      const compile = (type, src) => {
        const sh = gl.createShader(type);
        gl.shaderSource(sh, src);
        gl.compileShader(sh);
        if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
          throw new Error(gl.getShaderInfoLog(sh) || "Shader compile error");
        }
        return sh;
      };

      const prog = gl.createProgram();
      gl.attachShader(prog, compile(gl.VERTEX_SHADER, VERT_SRC));
      gl.attachShader(prog, compile(gl.FRAGMENT_SHADER, FRAG_SRC));
      gl.linkProgram(prog);
      if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
        throw new Error(gl.getProgramInfoLog(prog) || "Program link error");
      }
      gl.useProgram(prog);

      for (const name of [
        "uCam", "uZoom", "uView", "uReveal", "uTime", "uSoft", "uEdge", "uCaret",
        "uSpot", "uSpotR", "uSpotAt", "uSharp", "uGlow", "uPhotoTex", "uPhoto",
        "uColour", "uGain", "uSway"
      ]) {
        this.uniforms[name] = gl.getUniformLocation(prog, name);
      }

      const quad = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, quad);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-0.5, -0.5, 0.5, -0.5, -0.5, 0.5, 0.5, 0.5]), gl.STATIC_DRAW);
      gl.enableVertexAttribArray(0);
      gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);

      const inst = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, inst);
      gl.bufferData(gl.ARRAY_BUFFER, this.placed.data, gl.STATIC_DRAW);
      for (let i = 0; i < 3; i++) {
        gl.enableVertexAttribArray(i + 1);
        gl.vertexAttribPointer(i + 1, 4, gl.FLOAT, false, 48, 16 * i);
        gl.vertexAttribDivisor(i + 1, 1);
      }

      const uploadR8 = (unit, w, h, pixels) => {
        gl.activeTexture(gl.TEXTURE0 + unit);
        gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
        gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, w, h, 0, gl.RED, gl.UNSIGNED_BYTE, pixels);
        gl.generateMipmap(gl.TEXTURE_2D);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      };

      uploadR8(0, atlas.w, atlas.h, atlas.sharp);
      uploadR8(1, atlas.gw, atlas.gh, atlas.glow);

      gl.activeTexture(gl.TEXTURE2);
      this.photoTex = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, this.photoTex);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([120, 60, 90, 60]));
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);

      gl.uniform1i(this.uniforms.uSharp, 0);
      gl.uniform1i(this.uniforms.uGlow, 1);
      gl.uniform1i(this.uniforms.uPhotoTex, 2);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE);
      gl.clearColor(18 / 255, 11 / 255, 9 / 255, 1);
    }

    setPhoto(photoData, w = PHOTO_W, h = PHOTO_H) {
      const { gl } = this;
      gl.activeTexture(gl.TEXTURE2);
      gl.bindTexture(gl.TEXTURE_2D, this.photoTex);
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
      gl.texImage2D(
        gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE,
        new Uint8Array(photoData.pixels.buffer, photoData.pixels.byteOffset, photoData.pixels.length)
      );
      this.spots = photoData.spots;
    }

    view() {
      const aspect = this.canvas.width / this.canvas.height;
      const halfH = Math.max(1, 0.8 / aspect) / 2;
      return [halfH * aspect, halfH];
    }

    draw(state, timeSec, colour = 0) {
      const { gl, uniforms: u } = this;
      const [vw, vh] = this.view();
      gl.viewport(0, 0, this.canvas.width, this.canvas.height);
      gl.clear(gl.COLOR_BUFFER_BIT);

      const swayAmt = this.sway * state.photo;
      gl.uniform1f(u.uSway, this.sway);
      gl.uniform2f(u.uCam, state.x + 0.011 * swayAmt * Math.sin(0.47 * timeSec) / state.zoom, state.y + 0.009 * swayAmt * Math.sin(0.38 * timeSec + 1.2) / state.zoom);
      gl.uniform1f(u.uZoom, state.zoom * (1 + 0.012 * swayAmt * (1 + Math.sin(0.42 * timeSec))));
      gl.uniform2f(u.uView, vw, vh);
      gl.uniform1f(u.uReveal, state.reveal);

      const typed = clamp(state.typed, 0, 10);
      const idx = Math.min(9, Math.floor(typed));
      gl.uniform1f(u.uEdge, typed >= 10 ? 2 : lerp(this.edges[idx], this.edges[idx + 1], typed - idx));
      gl.uniform1f(u.uCaret, state.caret);
      gl.uniform1f(u.uSoft, lerp(0.35, 0, smoothstep(1, 2.2, state.zoom)));
      gl.uniform1f(u.uTime, timeSec);
      gl.uniform1f(u.uSpot, state.spot);
      gl.uniform1f(u.uSpotR, 0.085);
      gl.uniform2f(u.uSpotAt, state.spotX, state.spotY);
      gl.uniform1f(u.uPhoto, state.photo);
      gl.uniform1f(u.uColour, colour);
      gl.uniform1f(u.uGain, lerp(1.6, 1, smoothstep(1, 2.3, state.zoom)));
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, this.placed.n);
    }

    wordAt(x, y) {
      const row = this.placed.rows[Math.floor((this.placed.top - y) / this.placed.pitch)];
      const hit = row?.reduce((best, cur) =>
        Math.abs((cur.x + cur.end) / 2 - x) < Math.abs((best.x + best.end) / 2 - x) ? cur : best
      );
      return hit ? buildAtlas().words[hit.word] : null;
    }

    dispose() {
      this.gl.getExtension("WEBGL_lose_context")?.loseContext();
    }
  }

  function processPhoto(canvas) {
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    const w = canvas.width;
    const h = canvas.height;
    const img = ctx.getImageData(0, 0, w, h).data;
    const n = w * h;
    const hist = new Uint32Array(256);
    const luma = new Float32Array(n);

    for (let i = 0, p = 0; i < n; i++, p += 4) {
      const y = 0.299 * img[p] + 0.587 * img[p + 1] + 0.114 * img[p + 2];
      luma[i] = y;
      hist[y | 0]++;
    }

    let lo = 0;
    let hi = 255;
    for (let acc = 0; lo < 254 && (acc += hist[lo]) < 0.015 * n;) lo++;
    for (let acc = 0; hi > 1 && (acc += hist[hi]) < 0.01 * n;) hi--;
    if (hi - lo < 50) {
      lo = Math.max(0, lo - 25);
      hi = Math.min(255, lo + 100);
    }

    let mean = 0;
    for (let i = 0; i < 256; i++) mean += hist[i] * clamp((i - lo) / (hi - lo), 0, 1);
    mean = clamp(mean / n, 0.04, 0.96);
    const gamma = clamp(Math.log(0.4) / Math.log(mean), 0.6, 2.1);

    for (let i = 0, p = 0; i < n; i++, p += 4) {
      const nx = (i % w) / w - 0.5;
      const ny = ((i / w) | 0) / h - 0.47;
      let v = Math.pow(clamp((luma[i] - lo) / (hi - lo), 0, 1), gamma);
      v = lerp(v, v * v * (3 - 2 * v), 0.25);
      const rad = Math.hypot(1.12 * nx, ny);
      const edge = Math.min(0.5 - Math.abs(nx), 0.5 - Math.abs(((i / w) | 0) / h - 0.5));
      v *= (1 - 0.55 * smoothstep(0.4, 0.74, rad)) * smoothstep(0, 0.075, edge);
      img[p + 3] = 255 * v;
    }

    const candidates = [];
    const step = Math.round(w / 40);
    for (let y = 4 * step; y < h - 4 * step; y += step) {
      for (let x = 4 * step; x < w - 4 * step; x += step) {
        let sum = 0;
        let sumSq = 0;
        for (let k = 0; k < 25; k++) {
          const val = img[((y + ((k / 5) | 0) * step - 2 * step) * w + x + (k % 5 - 2) * step) * 4 + 3] / 255;
          sum += val;
          sumSq += val * val;
        }
        sum /= 25;
        const cx = x / w - 0.5;
        const cy = y / h - 0.42;
        candidates.push({
          x: 0.8 * cx,
          y: 0.5 - y / h,
          s: Math.sqrt(Math.max(0, sumSq / 25 - sum * sum)) * (0.35 + sum) * Math.exp(-(cx * cx * 7 + cy * cy * 9))
        });
      }
    }

    candidates.sort((a, b) => b.s - a.s);
    const spots = [];
    for (const c of candidates) {
      if (spots.length < 3 && spots.every(([sx, sy]) => Math.hypot(sx - c.x, sy - c.y) > 0.2)) {
        spots.push([c.x, c.y]);
      }
    }
    while (spots.length < 3) spots.push([(spots.length - 1) * 0.16, 0.05]);

    return { pixels: img, spots: spots.sort((a, b) => b[1] - a[1]) };
  }

  function drawFallbackPhotoCanvas() {
    const c = document.createElement("canvas");
    c.width = PHOTO_W;
    c.height = PHOTO_H;
    const ctx = c.getContext("2d", { willReadFrequently: true });
    ctx.fillStyle = "#100a0a";
    ctx.fillRect(0, 0, PHOTO_W, PHOTO_H);
    const grad = ctx.createRadialGradient(PHOTO_W / 2, PHOTO_H * 0.45, 20, PHOTO_W / 2, PHOTO_H * 0.45, 420);
    grad.addColorStop(0, "#ffe8cf");
    grad.addColorStop(0.45, "#f0a978");
    grad.addColorStop(1, "#120b09");
    ctx.fillStyle = grad;
    ctx.beginPath();
    for (let i = 0; i <= 360; i++) {
      const a = (i * Math.PI) / 180;
      const x = PHOTO_W / 2 + 17 * 16 * Math.pow(Math.sin(a), 3);
      const y = PHOTO_H * 0.46 - 17 * (13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a));
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.closePath();
    ctx.fill();
    return c;
  }

  function spring(pos, vel, target, omega, dt) {
    const decay = Math.exp(-omega * dt);
    const diff = pos - target;
    const temp = (vel + omega * diff) * dt;
    return [target + (diff + temp) * decay, (vel - omega * temp) * decay];
  }

  // --- Boot ---
  const stageEl = document.getElementById("stage");
  const line1El = document.getElementById("line1");
  const line2El = document.getElementById("line2");
  const tagEl = document.getElementById("tag");
  const hintEl = document.getElementById("hint");
  const controlsEl = document.getElementById("controls");
  const failedEl = document.getElementById("failed");
  const replayBtn = document.getElementById("replayBtn");

  let stage = null;
  let currentPhoto = null;
  const colourMode = false;
  line2El.textContent = "until it became you";

  const anim = { t: 0, free: false, idle: 0, on: false, x: 0, y: 0, px: 0, py: 0 };
  let wholeReached = false;
  let interacted = false;

  function resetAnimation() {
    anim.t = matchMedia("(prefers-reduced-motion: reduce)").matches ? 32 : 0;
    anim.free = false;
    anim.on = false;
    anim.idle = 0;
  }

  function loadImageSource(src, allowFallback) {
    const img = new Image();
    img.onload = () => {
      const c = document.createElement("canvas");
      c.width = PHOTO_W;
      c.height = PHOTO_H;
      const ctx = c.getContext("2d", { willReadFrequently: true });
      // Cover-fit image into 960x1200
      const scale = Math.max(PHOTO_W / img.width, PHOTO_H / img.height);
      const dw = img.width * scale;
      const dh = img.height * scale;
      ctx.drawImage(img, (PHOTO_W - dw) / 2, (PHOTO_H - dh) / 2, dw, dh);
      try {
        currentPhoto = processPhoto(c);
      } catch {
        currentPhoto = processPhoto(drawFallbackPhotoCanvas());
      }
      stage?.setPhoto(currentPhoto);
    };
    img.onerror = () => {
      if (allowFallback) {
        currentPhoto = processPhoto(drawFallbackPhotoCanvas());
        stage?.setPhoto(currentPhoto);
      }
    };
    img.src = src;
  }

  function initWebGL() {
    const canvas = document.createElement("canvas");
    canvas.setAttribute("aria-hidden", "true");
    stageEl.prepend(canvas);

    let dpr = Math.min(devicePixelRatio || 1, 2);
    const resize = () => {
      canvas.width = Math.max(2, Math.round(stageEl.clientWidth * dpr));
      canvas.height = Math.max(2, Math.round(stageEl.clientHeight * dpr));
    };
    resize();

    try {
      stage = new LoveStage(canvas);
    } catch {
      canvas.remove();
      failedEl.hidden = false;
      return;
    }

    if (currentPhoto) stage.setPhoto(currentPhoto);

    const ro = new ResizeObserver(resize);
    ro.observe(stageEl);

    let lastTime = performance.now();
    let slowFrames = 0;
    let prevState = null;
    let vel = { zoom: 0, spot: 0, line2: 0, x: 0, y: 0 };
    let freePos = { x: 0, y: 0 };

    function frame(now) {
      requestAnimationFrame(frame);
      const dtRaw = (now - lastTime) / 1000;
      lastTime = now;
      if (document.hidden) return;

      const dt = Math.min(dtRaw, 0.05);
      slowFrames = dtRaw > 0.034 && dtRaw < 0.5 ? slowFrames + 1 : Math.max(0, slowFrames - 0.5);
      if (slowFrames > 20 && dpr > 1) {
        dpr = Math.max(1, dpr - 0.34);
        slowFrames = 0;
        resize();
      }

      anim.t += dt;
      if (!currentPhoto && anim.t > 9) anim.t = 9;
      const t = anim.t;

      if (anim.on && t > 15 && !anim.free) {
        anim.free = true;
        const st = prevState ?? timeline(t, stage.spots, stage.start);
        const factor = 1 - 1 / st.zoom;
        freePos = st.zoom > 1.05 ? { x: st.x / factor, y: st.y / factor } : { x: anim.x, y: anim.y };
        vel = { ...vel, x: 0, y: 0, spot: 0, line2: 0 };
      }

      let state;
      if (anim.free && prevState) {
        if (!anim.on) anim.idle += dt;
        const active = anim.on || anim.idle < 0.8;
        const [lz, vz] = spring(Math.log(prevState.zoom), vel.zoom, active ? Math.log(2.8) : 0, 2.9, dt);
        const [fx, vx] = spring(freePos.x, vel.x, anim.x, 6.5, dt);
        const [fy, vy] = spring(freePos.y, vel.y, anim.y, 6.5, dt);
        const [sp, vsp] = spring(prevState.spot, vel.spot, +!!active, 3.6, dt);
        const [l2, vl2] = spring(prevState.line2, vel.line2, +!active, 3, dt);
        vel = { zoom: vz, x: vx, y: vy, spot: vsp, line2: vl2 };
        freePos = { x: fx, y: fy };
        const zoom = Math.exp(lz);
        state = {
          ...prevState,
          zoom,
          x: fx * (1 - 1 / zoom),
          y: fy * (1 - 1 / zoom),
          spotX: fx,
          spotY: fy,
          spot: sp,
          line2: clamp(l2, 0, 1),
          photo: 1,
          reveal: 1,
          typed: 10,
          caret: 0,
          line1: 0
        };
      } else {
        state = timeline(Math.min(t, 32), stage.spots, stage.start);
        if (prevState && dt > 0) {
          vel.zoom = (Math.log(state.zoom) - Math.log(prevState.zoom)) / dt;
        }
      }

      prevState = state;
      stage.draw(state, now / 1000, +colourMode);

      const isWhole = anim.free || anim.t > 15;
      if (isWhole !== wholeReached) {
        wholeReached = isWhole;
        hintEl.dataset.on = String(wholeReached && !interacted);
        controlsEl.dataset.on = String(wholeReached);
      }

      line1El.style.opacity = String(state.line1);
      line2El.style.opacity = String(state.line2);

      const hit = anim.free && anim.on && state.spot > 0.6 ? stage.wordAt(state.spotX, state.spotY) : null;
      tagEl.style.opacity = hit ? "1" : "0";
      if (hit) {
        tagEl.textContent = hit.lang;
        tagEl.style.transform = `translate(${clamp(anim.px, 60, stageEl.clientWidth - 60)}px, ${Math.max(8, anim.py - 92)}px) translateX(-50%)`;
      }
    }

    requestAnimationFrame(frame);
  }

  function updatePointer(e) {
    if (!stage) return;
    const rect = stageEl.getBoundingClientRect();
    const [vw, vh] = stage.view();
    anim.px = e.clientX - rect.left;
    anim.py = e.clientY - rect.top;
    anim.x = clamp(clamp((anim.px / rect.width) * 2 - 1, -1, 1) * vw, -0.4, 0.4);
    anim.y = clamp(clamp(1 - (anim.py / rect.height) * 2, -1, 1) * vh, -0.5, 0.5);
    anim.idle = 0;
  }

  stageEl.addEventListener("pointerdown", (e) => {
    updatePointer(e);
    anim.on = true;
    if (wholeReached && !interacted) {
      interacted = true;
      hintEl.dataset.on = "false";
    }
    stageEl.setPointerCapture(e.pointerId);
  });
  stageEl.addEventListener("pointermove", (e) => {
    if (anim.on) updatePointer(e);
  });
  stageEl.addEventListener("pointerup", () => { anim.on = false; });
  stageEl.addEventListener("pointercancel", () => { anim.on = false; });

  replayBtn.addEventListener("click", resetAnimation);

  loadImageSource("sample-photo.jpg", true);
  initWebGL();
})();
