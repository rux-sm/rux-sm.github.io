/* ==========================================================================
   files.js — opening a PNG or an SVG, the formats, and writing the checkout
   --------------------------------------------------------------------------
   A drawing is { w, h, px }: px holds one number a pixel, row by row, the
   colour as 0xRRGGBB or -1 where it is clear. No pixel is half clear.

   THE FORMATS. PNG at 1×, or scaled by a whole number, each art pixel a
   square of that many pixels; and SVG, one rect for each run of a colour on
   a row, with crispEdges so it never blurs. A Display P3 drawing's PNG is
   drawn on a P3 canvas, which writes the profile into the file; its SVG
   paints each rect in P3 over an sRGB fill for an app that has no P3. The 1× PNG is 8-bit RGBA, not
   interlaced, with every pixel opaque or clear, which is the picture
   Emu's Library reads a console from, and the file the library keeps.
   download() hands any of them to the browser to save.

   THE CHECKOUT is written from the library, in Chrome, whose File System
   Access API writes straight into rux's clone. checkout() asks for the
   folder with the directory picker, checks AGENTS.md and switcher.json
   stand at its root, and keeps the handle in IndexedDB, so later visits ask
   only for permission again; allowed() says whether it can be used with
   nothing asked. Chrome can keep a stored folder that never answers, even
   across a restart, so one that gives no answer in a few seconds is
   forgotten and the folder is asked for afresh. differences() compares the
   checkout with the library: sprites/art/ is the library's copy, so git
   keeps every version of a drawing, and each element's file is the 1× PNG
   of the drawing assigned to it, or no file where none is. writeAll() makes
   those changes.

   OPENING. browse() is the file picker. A PNG is read pixel by pixel. An
   SVG is read only as the writer here writes one, rect by rect, so it comes
   back as the drawing it was saved from; any other SVG is turned away,
   since a picture of curves has no pixels to read.
   ========================================================================== */
(() => {
  'use strict';

  const S = window.Sprites;
  const canWrite = typeof window.showDirectoryPicker === 'function';

  // The checkout's handle, kept in IndexedDB, the one store a handle survives in.
  const store = (mode, act) => new Promise((resolve, reject) => {
    const req = indexedDB.open('sprites', 1);
    req.onupgradeneeded = () => req.result.createObjectStore('handles');
    req.onerror = () => reject(req.error);
    req.onsuccess = () => {
      const db = req.result;
      const tx = db.transaction('handles', mode);
      const asked = act(tx.objectStore('handles'));
      tx.oncomplete = () => { db.close(); resolve(asked.result); };
      tx.onerror = () => { db.close(); reject(tx.error); };
    };
  });

  const NOT_CHECKOUT = 'That folder is not the checkout: pick the rux-sm.github.io folder, where AGENTS.md and switcher.json stand.';
  const ANSWER = 3000;

  // Whether the stored folder may be written, asking for it where `ask`
  // allows; one that does not answer is forgotten and counts as not allowed.
  async function permitted(root, ask) {
    const mode = { mode: 'readwrite' };
    const late = new Promise(resolve => { setTimeout(() => resolve('late'), ANSWER); });
    let state = await Promise.race([root.queryPermission(mode), late]);
    if (state === 'late') {
      await store('readwrite', s => s.delete('checkout')).catch(() => {});
      return false;
    }
    if (state !== 'granted' && ask) state = await root.requestPermission(mode);
    return state === 'granted';
  }

  async function checkout() {
    let root = await store('readonly', s => s.get('checkout')).catch(() => null);
    if (root && !await permitted(root, true)) root = null;
    if (!root) {
      root = await window.showDirectoryPicker({ id: 'sprites-checkout', mode: 'readwrite' });
      for (const name of ['AGENTS.md', 'switcher.json']) {
        try { await root.getFileHandle(name); } catch { throw new Error(NOT_CHECKOUT); }
      }
      await store('readwrite', s => s.put(root, 'checkout'));
    }
    return root;
  }

  // Whether the checkout can be used now, with nothing asked of anyone.
  async function allowed() {
    if (!canWrite) return false;
    const root = await store('readonly', s => s.get('checkout')).catch(() => null);
    return !!root && permitted(root, false);
  }

  // A folder of the checkout by its path, made where `make` says, or null where there is none.
  async function folder(root, path, make = false) {
    let dir = root;
    try {
      for (const part of path.split('/').filter(Boolean)) dir = await dir.getDirectoryHandle(part, { create: make });
      return dir;
    } catch (err) {
      if (err.name === 'NotFoundError') return null;
      throw err;
    }
  }
  const parts = path => ({ dir: path.replace(/[^/]*$/, ''), name: path.split('/').at(-1) });

  async function write(root, path, blob) {
    const { dir, name } = parts(path);
    const file = await (await folder(root, dir, true)).getFileHandle(name, { create: true });
    const out = await file.createWritable();
    await out.write(blob);
    await out.close();
  }
  // A file taken out of the checkout; one that is not there is already out.
  async function remove(root, path) {
    const { dir, name } = parts(path);
    try { await (await folder(root, dir))?.removeEntry(name); } catch (err) { if (err.name !== 'NotFoundError') throw err; }
  }
  // A file of the checkout, or null where there is none.
  async function read(root, path) {
    const { dir, name } = parts(path);
    try { return await (await (await folder(root, dir))?.getFileHandle(name))?.getFile() ?? null; } catch (err) {
      if (err.name === 'NotFoundError') return null;
      throw err;
    }
  }

  function download(name, blob) {
    const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(blob), download: name });
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }

  const sameBytes = async (a, b) => {
    if (a.size !== b.size) return false;
    const [x, y] = await Promise.all([a.arrayBuffer(), b.arrayBuffer()]).then(all => all.map(buf => new Uint8Array(buf)));
    return x.every((v, i) => v === y[i]);
  };

  // What writing the library into the checkout would change, as { path, blob },
  // a null blob taking the file away. `drawings` is the library's { name,
  // file } list, `map` its assignments, and `elements` every element.
  const ART = 'sprites/art/';
  const PICTURE = /\.(png|svg)$/i;
  async function differences(drawings, map, elements) {
    const root = await checkout();
    const byName = new Map(drawings.map(d => [d.name, d.file]));
    const want = new Map(drawings.map(d => [`${ART}${d.name}`, d.file]));
    const art = await folder(root, ART);
    if (art) {
      for await (const [name, handle] of art.entries()) {
        if (handle.kind === 'file' && PICTURE.test(name) && !want.has(`${ART}${name}`)) want.set(`${ART}${name}`, null);
      }
    }
    for (const e of elements) want.set(e.path, byName.get(map[e.path]) ?? null);
    const changes = [];
    for (const [path, blob] of want) {
      const have = await read(root, path);
      if (blob ? !have || !await sameBytes(have, blob) : have) changes.push({ path, blob });
    }
    return changes;
  }
  async function writeAll(changes) {
    const root = await checkout();
    for (const { path, blob } of changes) {
      if (blob) await write(root, path, blob); else await remove(root, path);
    }
  }

  // A PNG or an SVG from the file picker.
  function browse() {
    return new Promise(resolve => {
      const input = Object.assign(document.createElement('input'), { type: 'file', accept: 'image/png,image/svg+xml' });
      input.addEventListener('change', () => resolve(input.files[0] ? { file: input.files[0], name: null } : null));
      input.click();
    });
  }

  // A picture's pixels as stored, or carried into a colour space by its profile.
  async function pixels(file, space) {
    const bitmap = await createImageBitmap(file, { premultiplyAlpha: 'none', colorSpaceConversion: space ? 'default' : 'none' });
    const { width: w, height: h } = bitmap;
    if (w > 256 || h > 256) throw new Error(`${file.name} is ${w} × ${h}; Sprites draws up to 256 a side.`);
    const ctx = new OffscreenCanvas(w, h).getContext('2d', { willReadFrequently: true, colorSpace: space || 'srgb' });
    ctx.drawImage(bitmap, 0, 0);
    return { w, h, data: ctx.getImageData(0, 0, w, h, { colorSpace: space || 'srgb' }).data };
  }
  const same = (a, b) => a.length === b.length && a.every((v, i) => v === b[i]);

  // A picture as a drawing: a pixel under half opaque is clear, any other is
  // its colour, opaque. `soft` counts the pixels that were neither. Its
  // space is the one its profile names: the stored pixels read the same
  // carried into sRGB for an sRGB file or one with no profile, and the same
  // carried into P3 for a P3 one; a file with any other profile is carried
  // into sRGB, and says so.
  async function open(file) {
    if (file.type === 'image/svg+xml' || /\.svg$/i.test(file.name)) return readSvg(file);
    const raw = await pixels(file, null);
    const srgb = await pixels(file, 'srgb');
    let { w, h, data } = raw, space = 'srgb', converted = false;
    if (!same(raw.data, srgb.data)) {
      if (same(raw.data, (await pixels(file, 'display-p3')).data)) space = 'display-p3';
      else { data = srgb.data; converted = true; }
    }
    const px = new Int32Array(w * h);
    let soft = 0;
    for (let i = 0; i < px.length; i++) {
      const a = data[i * 4 + 3];
      if (a !== 0 && a !== 255) soft++;
      px[i] = a < 128 ? -1 : (data[i * 4] << 16) | (data[i * 4 + 1] << 8) | data[i * 4 + 2];
    }
    return { w, h, px, soft, space, converted };
  }

  // An SVG as svg() below writes it: whole-number rects one pixel high, each
  // a hex fill, and in a Display P3 drawing a P3 fill in its style as well,
  // which is then the colour read.
  const WHOLE = /^\d+$/, HEX = /^#[0-9a-f]{6}$/i;
  const P3 = /^fill:\s*color\(display-p3 ([\d.]+) ([\d.]+) ([\d.]+)\)$/;
  async function readSvg(file) {
    const not = () => new Error(`${file.name} is not an SVG that Sprites saved.`);
    const root = new DOMParser().parseFromString(await file.text(), 'image/svg+xml').documentElement;
    const box = (root.getAttribute('viewBox') ?? '').split(' ');
    if (root.localName !== 'svg' || box.length !== 4 || box[0] !== '0' || box[1] !== '0' || !WHOLE.test(box[2]) || !WHOLE.test(box[3])) throw not();
    const w = Number(box[2]), h = Number(box[3]);
    if (!w || !h) throw not();
    if (w > 256 || h > 256) throw new Error(`${file.name} is ${w} × ${h}; Sprites draws up to 256 a side.`);
    const px = new Int32Array(w * h).fill(-1);
    let vivid = 0;
    for (const rect of root.children) {
      const [x, y, width, height, fill] = ['x', 'y', 'width', 'height', 'fill'].map(a => rect.getAttribute(a) ?? '');
      if (rect.localName !== 'rect' || ![x, y, width].every(v => WHOLE.test(v)) || height !== '1' || !HEX.test(fill)) throw not();
      if (Number(y) >= h || Number(x) + Number(width) > w) throw not();
      const p3 = P3.exec(rect.getAttribute('style') ?? '');
      if (rect.hasAttribute('style') && !p3) throw not();
      if (p3) vivid++;
      const n = p3 ? p3.slice(1).reduce((all, v) => (all << 8) | Math.round(Number(v) * 255), 0) : S.numOf(fill);
      px.fill(n, Number(y) * w + Number(x), Number(y) * w + Number(x) + Number(width));
    }
    if (vivid && vivid !== root.children.length) throw not();
    return { w, h, px, soft: 0, space: vivid ? 'display-p3' : 'srgb', converted: false };
  }

  function png({ w, h, px }, scale = 1, space = 'srgb') {
    const canvas = Object.assign(document.createElement('canvas'), { width: w * scale, height: h * scale });
    const ctx = canvas.getContext('2d', { colorSpace: space });
    const css = S.cssOf(space);
    if (scale === 1) {
      const image = ctx.createImageData(w, h, { colorSpace: space });
      px.forEach((v, i) => {
        if (v === -1) return;
        image.data.set([(v >> 16) & 255, (v >> 8) & 255, v & 255, 255], i * 4);
      });
      ctx.putImageData(image, 0, 0);
    } else {
      px.forEach((v, i) => {
        if (v === -1) return;
        ctx.fillStyle = css(v);
        ctx.fillRect((i % w) * scale, Math.floor(i / w) * scale, scale, scale);
      });
    }
    return new Promise((resolve, reject) => canvas.toBlob(b => (b ? resolve(b) : reject(new Error('The browser could not write the PNG.'))), 'image/png'));
  }

  function svg({ w, h, px }, space = 'srgb') {
    const p3 = space === 'display-p3' ? S.cssOf(space) : null;
    const rects = [];
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w;) {
        const v = px[y * w + x];
        let end = x + 1;
        while (end < w && px[y * w + end] === v) end++;
        if (v !== -1) {
          const fill = S.hexOf(S.convert(v, space, 'srgb'));
          rects.push(`  <rect x="${x}" y="${y}" width="${end - x}" height="1" fill="${fill}"${p3 ? ` style="fill: ${p3(v)}"` : ''}/>`);
        }
        x = end;
      }
    }
    const text = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" shape-rendering="crispEdges">\n${rects.join('\n')}\n</svg>\n`;
    return new Blob([text], { type: 'image/svg+xml' });
  }

  S.files = { canWrite, allowed, checkout, differences, writeAll, download, browse, open, png, svg };
})();
