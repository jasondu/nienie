// The shell is a sheet of polygons in undeformed material coordinates.
// Store each seam once, then traverse it in opposite directions in the two faces.
(() => {
  'use strict';
  window.makeFractures = function makeFractures(seed, count = 110) {
    let state = seed | 0;
    function random() {
      state = (state + 0x6D2B79F5) | 0;
      let t = Math.imul(state ^ state >>> 15, 1 | state);
      t ^= t + Math.imul(t ^ t >>> 7, 61 | t);
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    }
    count = Math.max(1, Math.round(count) || 110);
    const spacing = 2 / Math.sqrt(count);
    const sites = [];
    for (let i = 0; i < count; i++) {
      // Allow thin flakes near larger pieces, without arbitrarily close seeds.
      const gap = spacing * (.32 + .17 * random());
      const inset = 1 - Math.min(.15, .065 * spacing);
      let x, y, attempt = 0;
      do {
        x = (random() * 2 - 1) * inset;
        y = (random() * 2 - 1) * inset;
      } while (++attempt < 60 && sites.some(p => (p.x-x)**2 + (p.y-y)**2 < gap * gap));
      sites.push({x,y});
    }

    // Intersect the domain with the half-planes around a seed (CCW winding).
    function polygon(p) {
      let loop = [{x:-1,y:-1},{x:1,y:-1},{x:1,y:1},{x:-1,y:1}];
      for (const q of sites) {
        if (q === p) continue;
        const dx = q.x - p.x, dy = q.y - p.y;
        const c = ((q.x + p.x) * dx + (q.y + p.y) * dy) * .5;
        let a = loop[loop.length-1], da = a.x * dx + a.y * dy - c;
        const output = [];
        for (const b of loop) {
          const db = b.x * dx + b.y * dy - c;
          if ((da <= 0) !== (db <= 0)) {
            const t = da / (da-db);
            output.push({x:a.x+(b.x-a.x)*t, y:a.y+(b.y-a.y)*t});
          }
          if (db <= 0) output.push(b);
          a = b;
          da = db;
        }
        loop = output;
      }
      return loop;
    }

    // Weld independently computed intersections, including hash-bin boundaries.
    const points = [], bins = new Map(), scale = 1e7;
    function id(p) {
      const x = Math.round((p.x+1)*scale), y = Math.round((p.y+1)*scale);
      const stride = 2*scale+4, key = y*stride+x;
      for (let j=-1; j<=1; j++) for (let i=-1; i<=1; i++) {
        const k = bins.get(key+j*stride+i);
        if (k !== undefined) return k;
      }
      const k = points.push(p)-1;
      bins.set(key,k);
      return k;
    }
    const edges = new Map();
    const faces = sites.map(p => {
      const ring = [...new Set(polygon(p).map(id))];
      const face = {x:0, y:0, pts:[]};
      let area = 0;
      const path = [];
      for (let i=0; i<ring.length; i++) {
        const m = ring[i], n = ring[(i+1)%ring.length], a = points[m], b = points[n];
        const det = a.x*b.y - a.y*b.x;
        area += det;
        face.x += (a.x+b.x)*det;
        face.y += (a.y+b.y)*det;
        const key = Math.min(m,n)*1000000 + Math.max(m,n);
        let edge = edges.get(key);
        if (!edge) {
          edge = {a, b, faces:[], knots:[]};
          edges.set(key,edge);
        }
        edge.faces.push(face);
        path.push({edge, from:a});
      }
      face.x /= 3*area;
      face.y /= 3*area;
      return {face,path};
    });

    // One jagged fracture line per seam. Clamp its sideways bends using the
    // signed area of every fan triangle on BOTH sides of the seam.
    for (const {a,b,faces:owners,knots} of edges.values()) {
      const dx=b.x-a.x, dy=b.y-a.y, length=Math.hypot(dx,dy);
      const parts=Math.ceil(length/.066);
      if (parts < 2) continue;
      const ux=dx/length, uy=dy/length;
      const offsets = [0];
      const amp = owners.length===2 ? Math.min(.021, length*.108) : 0;
      const drift = random()*2-1;
      for (let j=1; j<parts; j++) {
        offsets.push(amp * (.47*drift*Math.sin(Math.PI*j/parts) + .74*(2*random()-1)));
      }
      offsets.push(0);
      let gain = 1;
      const step = length/parts;
      for (let j=0; j<parts; j++) {
        const d0=offsets[j], d1=offsets[j+1];
        gain = Math.min(gain, Math.sqrt(.07**2-step**2)/(Math.abs(d1-d0)||1e-10));
        for (const f of owners) {
          const cx=f.x-a.x, cy=f.y-a.y;
          const u=j*step-(cx*ux+cy*uy);
          const signedHeight=cy*ux-cx*uy;
          const bend=(u*d1-(u+step)*d0)/(signedHeight*step);
          if (bend < -.74) gain = Math.min(gain,-.74/bend);
        }
      }
      for (let j=1; j<parts; j++) {
        const d=offsets[j]*gain;
        knots.push({x:a.x+dx*j/parts-uy*d, y:a.y+dy*j/parts+ux*d});
      }
    }
    return faces.map(({face,path}) => {
      for (const {edge,from} of path) {
        face.pts.push(from);
        if (from===edge.a) face.pts.push(...edge.knots);
        else for (let k=edge.knots.length-1; k>=0; k--) face.pts.push(edge.knots[k]);
      }
      return face;
    });
  };
})();
