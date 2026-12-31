/* Close-mic procedural foley. Synthesized locally, with no network requests. */
(() => {
  'use strict';
  const R = Math.random;
  const rand = (a,b) => a + R() * (b-a);
  const unit = x => Math.max(0, Math.min(1, Number(x) || 0));
  const rate = 44100, ms = rate / 1000;
  // Relative shell brightness, fracture density, filling viscosity.
  const textures = [[1.04, 1, 1], [0.79, 0.76, 1.24], [1.13, 1.25, 0.83],
                    [0.96, 1.12, 1.07], [0.70, 0.90, 1.15], [1.19, 1.32, 1.29]];
  let texture = textures[0], ctx, bus, muted = false;
  const last = Object.create(null);
  const nav = window.navigator || {};
  const appleTouch = /iPhone|iPad|iPod/.test(nav.userAgent + ' ' + nav.platform) ||
    (nav.platform === 'MacIntel' && nav.maxTouchPoints > 1);
  let session, priorType, bridge, idleTimer, unlockTimer, attempt = 0;

  // Only take the media route from a user gesture, before creating Web Audio.
  // iOS otherwise defaults game effects to the ringer's ambient session.
  function mediaRoute() {
    if (!appleTouch) return;
    try {
      const audio = nav.audioSession;
      if (audio && 'type' in audio) {
        if (audio.type === 'playback') return;
        const old = audio.type;
        audio.type = 'playback';
        if (audio.type === 'playback') {
          session = audio;
          priorType = old;
          return;
        }
      }
    } catch (_) { /* Some embedded views expose a read-only AudioSession. */ }

    // Older iOS: keep the media channel open only while sounds are active.
    // Inline 250 ms mono PCM silence (8 kHz, 16-bit). The actual effects
    // still go through the low-latency Web Audio mixer.
    if (!bridge) {
      const wav = 'UklGRsQPAABXQVZFZm10IBAAAAABAAEAQB8AAIA+AAACABAAZGF0YaAPAAAA' +
        'A'.repeat(5332);
      bridge = new window.Audio('data:audio/wav;base64,' + wav);
      bridge.loop = true;
      bridge.playsInline = true;
    }
    keepBridge();
    return bridge.play();
  }
  function keepBridge() {
    clearTimeout(idleTimer);
    idleTimer = setTimeout(() => bridge?.pause(), 1200);
  }

  // Closing also discards any voices queued while Safari was suspended.
  function stop() {
    ++attempt;
    clearTimeout(unlockTimer);
    clearTimeout(idleTimer);
    if (bridge) { bridge.pause(); bridge = null; }
    if (ctx) {
      try { bus?.disconnect?.(); ctx.close?.()?.catch(() => {}); } catch (_) {}
      ctx = bus = null;
    }
    if (session) {
      try { if (session.type === 'playback') session.type = priorType; } catch (_) {}
      session = null;
    }
  }

  function unlock(pointerDown = false) {
    if (muted || window.document?.hidden) return;
    const id = ++attempt;
    clearTimeout(unlockTimer);
    function blocked() {
      if (id !== attempt || muted) return;
      // Touch down can precede user activation. Retry in pointerup before
      // asking the player to tap the speaker. Do not persist a failed start.
      if (pointerDown) return;
      mute(true);
      window.foley.onBlocked?.();
    }
    try {
      const Context = window.AudioContext || window.webkitAudioContext;
      if (!Context) return blocked();
      const media = mediaRoute()?.catch(blocked);
      if (!ctx || ctx.state === 'closed') {
        try { ctx = new Context({ latencyHint: 'interactive' }); }
        catch (_) { ctx = new Context(); }
        bus = ctx.createGain();
        const limit = ctx.createDynamicsCompressor();
        limit.threshold.value = -11;
        limit.knee.value = 8;
        limit.ratio.value = 6;
        limit.attack.value = 0.002;
        limit.release.value = 0.085;
        bus.connect(limit);
        limit.connect(ctx.destination);
        for (const k in last) delete last[k];
        const prime = ctx.createBufferSource();
        prime.buffer = ctx.createBuffer(1, 1, ctx.sampleRate);
        prime.connect(bus);
        prime.start();
      }
      if (ctx.state === 'running' && !media) return;
      const resume = ctx.state === 'running' ? null : ctx.resume();
      // A denied resume can remain pending indefinitely on mobile browsers.
      if (!pointerDown) unlockTimer = setTimeout(blocked, 2000);
      Promise.all([media, resume]).then(() => {
        if (id !== attempt) return;
        if (ctx.state === 'running') clearTimeout(unlockTimer);
      }, blocked);
    } catch (_) {
      if (pointerDown) stop();
      else blocked();
    }
  }

  function mute(value) {
    muted = !!value;
    if (muted) stop();
    else unlock();
  }

  // A short, damped band of noise. An abrupt attack models a fracture;
  // longer, overlapping attacks simulate soft contact and sliding friction.
  function grain(dst, at, hz, q, decay, level, attack = 0) {
    const start = Math.round(ms * at);
    const count = Math.min(dst.length-start, Math.ceil(ms*decay*4.8));
    const w = Math.min(2.42, 2*Math.PI*hz/rate);
    const alpha = Math.sin(w)/(2*q), k = 1/(1+alpha);
    const b = Math.sqrt(k*alpha), c = 2*Math.cos(w)*k, d = (alpha-1)*k;
    const fade = Math.exp(-1/(ms*decay)), rise = attack ? Math.exp(-1/(ms*attack)) : 0;
    let x1 = 0, x2 = 0, y1 = 0, y2 = 0, ramp = attack ? 1 : 0;
    for (let i=0; i<count; ++i) {
      const x = R()*2-1;
      const y = b*(x-x2) + c*y1 + d*y2;
      dst[start+i] += y * level * (1-ramp);
      x2=x1; x1=x; y2=y1; y1=y;
      level *= fade;
      ramp *= rise;
    }
  }

  // Minute air pockets venting through the sticky filling.
  function bubble(dst, at, frequency, decay, volume) {
    const start = Math.round(at*ms);
    const count = Math.min(dst.length-start, Math.ceil(ms*decay*4.8));
    const drop = Math.exp(-1/(ms*decay)), bend = rand(0.32,0.9);
    const speed = 2*Math.PI*frequency/rate;
    let phase=0, env=1;
    for (let i=0; i<count; i++) {
      phase += speed*(1-bend*(env-0.5));
      dst[start+i] += volume*env*(Math.sin(phase)+0.17*Math.sin(phase*2.36));
      env *= drop;
    }
    grain(dst, at, frequency*2.2, 1.6, decay*1.3, volume*0.42);
  }

  function splinter(dst, t, pitch, volume) {
    grain(dst, t, rand(2300,4400)*pitch, rand(1.3,3.2), rand(1.1,3.4)/pitch, volume);
    grain(dst, t+0.2, rand(4900,8100)*pitch, 1.2, rand(0.8,2.5), volume*0.53);
    grain(dst, t+0.45, rand(720,1600)*pitch, 2.5, rand(2.5,6), volume*0.54);
  }

  function shell(x, strength, primary) {
    const [brightness, density] = texture;
    const pitch = brightness * rand(0.91,1.1);
    const spread = primary ? 1 : 0.58;
    if (primary) {
      // Initial break, then two uneven fault lines and a deeper cavity thud.
      grain(x, 0, 690*pitch, 1.6, 8, 0.94);
      grain(x, 0, 1980*pitch, 1.8, 4.6, 1.14);
      grain(x, 0, 4100*pitch, 2.6, 3.8, 0.76);
      grain(x, 0.7, 242*pitch, 1.8, 15, 0.66, 0.9);
      grain(x, 4, 146, 1.4, 23, 0.50, 4);
      splinter(x, rand(1,4), pitch, 1.1);
      splinter(x, rand(7,15), pitch*0.86, 0.92);
      splinter(x, rand(20,32), pitch, 0.68);
    } else {
      splinter(x, 0, pitch*1.15, 0.97);
    }
    const pieces = Math.round((primary ? 14 : 6)*density*(0.6+0.65*strength));
    for (let i=0; i<pieces; i++) {
      const f = (i + R()) / pieces;
      const t = spread*(4 + f*f*rand(115,190));
      splinter(x, t, pitch*rand(0.84,1.36), rand(0.37,0.87)*(1-0.73*f));
    }
    grain(x, 2, pitch*3910, 0.91, 38*spread, 0.14, 6);
    grain(x, 8, pitch*1240, 0.8, 32*spread, 0.12, 10);
  }

  function gel(x, strength, lift) {
    const v = texture[2], p = rand(0.86,1.13)/v;
    const t = lift ? 6 : 0;
    grain(x,t, (lift ? 290 : 178)*p, 1.28, 27*v, 0.79, 3.5);
    grain(x,t, 470*p, 1.64, 22*v, 0.37, 5);
    grain(x,t+8, 1170*p, 1.17, 29*v, 0.18, 12);
    grain(x,t+7, 2570*p, 1.2, 26*v, 0.08, 13);
    for (let i=0; i<3+Math.round(strength*6); i++) {
      const f = R();
      const hz = rand(340,1380)*p;
      bubble(x, f*99*v, hz, rand(1.9,3.7), (1-f*0.67)*rand(0.08,0.31));
    }
    if (lift) {
      bubble(x, 0, 480*p, 4.7, 0.49);
      bubble(x, rand(9,19), 310*p, 6.2, 0.37);
      for (let i=0; i<13; i++) {
        grain(x, R()*66, rand(1570,3700), 1.8, rand(0.9,2.7), rand(0.02,0.075));
      }
    }
  }

  function slide(x, speed) {
    const p = rand(0.75,1.32)/texture[2];
    grain(x, 0, (260+speed*130)*p, 1.57, 31, 0.6, 12);
    grain(x, 7, (720+speed*410)*p, 1.18, 26, 0.28, 14);
    grain(x, 5, rand(1400,3000), 0.85, 34, 0.11, 17);
    for (let i=0; i<5; i++) {
      bubble(x, rand(8,74), rand(390,1250)*p, rand(2,3.7), rand(0.04,0.17));
    }
  }

  // The yolk first breaches the membrane, then a viscous stream pushes
  // smaller pockets of air through the opening in two uneven bursts.
  function ooze(x, s) {
    const p = rand(0.87,1.16) * (1.07-0.19*s);
    const t = rand(22,44), duration = 65+54*s;
    grain(x, 0, 194*p, 1.31, 21, 0.69, 2.8);
    grain(x, 1, 600*p, 1.15, 15, 0.44, 1.7);
    bubble(x, 3, 315*p, 9, 0.82);
    bubble(x, rand(8,16), 490*p, 4.2, 0.37);
    grain(x, t, 340*p, 1.55, 45, 0.46, 10);
    grain(x, t+3, 870*p, 1.26, 39, 0.26, 12);
    grain(x, t+6, 2170*p, 0.9, 42, 0.093, 13);
    const count = 10 + Math.round(10*s);
    for (let i=0; i<count; i++) {
      const f = (i+R())/count;
      bubble(x, t+duration*f, p*(1+0.5*f)*rand(302,904),
             rand(2.2,5), rand(0.09,0.34)*(1-0.52*f));
    }
    bubble(x, t+duration*0.76, rand(225,380)*p, 8, 0.28);
  }

  // A heavy drop makes a muffled contact followed by a short cavity closure.
  function plop(x, s) {
    const p = rand(0.91,1.12) * (1.22-0.41*s);
    const close = rand(9,18)+4*s;
    grain(x, 0, 169*p, 1.35, 18, 0.66, 1.4);
    grain(x, 0, 581*p, 1.12, 9, 0.34, 0.72);
    grain(x, 1, 1770*p, 1.17, 7, 0.17, 1.8);
    bubble(x, 1.1, 245*p, 8.2, 0.52);
    bubble(x, close, 408*p, 9.7, 0.86);
    grain(x, close+2, 335*p, 1.8, 19, 0.31, 4);
    for (let i=0; i<4; ++i) {
      bubble(x, close+rand(5,48), rand(605,1180)*p,
             rand(1.7,3.4), rand(0.045,0.13));
    }
  }

  // A taut pouch rustles as adjacent creases buckle in small linked groups.
  // Soft friction fills the spaces between these tiny, uneven ticks.
  function crinkle(x, s) {
    const p=rand(.84,1.11), offset=rand(0,7);
    grain(x,0,940*p,1.06,24,.22,5);
    grain(x,2,2270*p,.98,28,.15,7);
    grain(x,10,4280*p,1.14,21,.072,9);
    const groups=2+Math.round(2*s);
    for (let g=0; g<groups; ++g) {
      const t=offset+(g ? rand(14,68) : 0);
      const amp=rand(.6,.95)*(g ? .73 : 1);
      const n=2+Math.floor(R()*3);
      for (let j=0; j<n; ++j) {
        const at=t+j*rand(1.2,5.7);
        const q=rand(1.05,2), h=p*rand(2000,4420);
        const a=amp*rand(.54,1)/(1+j*.44);
        grain(x,at,h,q,rand(.74,2.1),a,.07);
        grain(x,at+.26,h*.49,q,rand(1.4,3),a*.56,.13);
        grain(x,at+.54,h*1.67,1.29,1.04,a*.36,.09);
      }
    }
    // Gentle treble rolloff keeps clustered ticks soft on phone speakers.
    let prev=0;
    for (let i=0; i<x.length; ++i) x[i]=prev+=.57*(x[i]-prev);
  }

  // A slow pressure swell carries air through the viscous egg white.
  // A short, muffled suction sound trails off as pressure releases.
  function fold(x,s) {
    const pitch=rand(.84,1.12)*(1.09-.24*s);
    const peak=rand(14,40), span=rand(52,91);
    grain(x,0,248*pitch,1.38,39,.66,8);
    grain(x,3,511*pitch,1.3,31,.43,10);
    grain(x,peak,970*pitch,1.35,29,.28,6);
    grain(x,peak+6,1790*pitch,1.16,24,.12,7);
    bubble(x,peak,rand(291,413)*pitch,rand(5,8),.43);
    const count=6+Math.round(s*6);
    for (let i=0; i<count; ++i) {
      const u=(i+R())/count;
      bubble(x,peak+span*u,rand(368,1150)*pitch*(1.14-.32*u),
             rand(1.94,4.65),rand(.09,.31)*(1-.43*u));
    }
    const release=peak+span*.83;
    grain(x,release,354*pitch,1.42,22,.36,4);
    bubble(x,release+3,rand(240,470)*pitch,rand(4.5,7.8),.28);
  }

  function play(kind, amount, pan, gap, length, peak, render) {
    if (muted || !ctx || !bus || ctx.state === 'closed') return;
    const t = ctx.currentTime;
    if ((t-last[kind])*1000 < gap) return;
    last[kind] = t;
    if (bridge && !bridge.paused) keepBridge();
    const s = unit(amount);
    try {
      const buffer = ctx.createBuffer(1, Math.ceil(length*ms), rate);
      const x = buffer.getChannelData(0);
      render(x,s);
      let m = 0;
      for (let i=0; i<x.length; i++) m = Math.max(m,Math.abs(x[i]));
      const gain = 1.49 / Math.max(0.01,m);
      // Gently round out each transient without losing the soft tail.
      const vol = peak * (0.32+0.68*s);
      for (let i=0; i<x.length; i++) {
        const y = x[i]*gain;
        x[i] = y/(1+0.24*y*y) * vol * Math.min(1,(x.length-1-i)/200);
      }
      const voice = ctx.createBufferSource();
      voice.buffer = buffer;
      if (ctx.createStereoPanner) {
        const stereo = ctx.createStereoPanner();
        stereo.pan.value = Math.max(-1,Math.min(1,Number(pan)||0))*0.44;
        voice.connect(stereo);
        stereo.connect(bus);
      } else voice.connect(bus);
      voice.start();
    } catch (_) { /* A lost audio device must not interrupt touch input. */ }
  }

  window.foley = {
    unlock, mute, stop,
    flavor(index) { texture = textures[index] || textures[0]; },
    crack(strength=1,pan=0) {
      play('crack',strength,pan,39,252,0.96,(x,s) => shell(x,s,true));
    },
    crumble(strength=0.5,pan=0) {
      if (ctx && (ctx.currentTime-last.crack) < 0.026) return;
      play('crumble',strength,pan,36,144,0.48,(x,s) => shell(x,s,false));
    },
    press(strength=0.56,pan=0) {
      play('press',strength,pan,35,216,0.46,(x,s) => gel(x,s,false));
    },
    rub(speed=0.5,pan=0) {
      if (speed>0.025) play('rub',speed,pan,54,172,0.27,slide);
    },
    release(strength=0.62,pan=0) {
      play('release',strength,pan,42,225,0.42,(x,s) => gel(x,s,true));
    },
    yolk(strength=0.78,pan=0) {
      if (strength>0.02) play('yolk',strength,pan,151,294,0.57,ooze);
    },
    drip(strength=0.65,pan=0) {
      if (strength>0.02) play('drip',strength,pan,105,147,0.45,plop);
    },
    film(strength=.48,pan=0) {
      if (strength>.024) play('film',strength,pan,68,148,.24,crinkle);
    },
    knead(strength=.56,pan=0) {
      if (strength>.035) play('knead',strength,pan,117,226,.29,fold);
    },
    fresh() {
      play('fresh',1,0,90,236,0.48,x => {
        grain(x, 0, 168, 1.5, 28, 0.83, 2);
        grain(x, 0, 420, 1.8, 22, 0.33, 1);
        grain(x, 2, 1520, 0.9, 13, 0.13, 3);
        bubble(x, 7, rand(310,390), 8, 0.72);
        bubble(x, rand(64,80), rand(420,520), 5, 0.32);
      });
    }
  };
})();
