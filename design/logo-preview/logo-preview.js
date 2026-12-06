/* logo-preview.js -- shows one SVG drawing in every place logo-preview.html
   draws the logo. The file is read here, in the page, and goes nowhere else.

   A PLACE is 'tab', the browser tab and the phone icon, which the site draws
   from brand/favicon.svg, or 'header', which it draws from brand/logo.svg.
   Until a drawing is chosen each place shows the site's own file; a chosen
   drawing goes in both.

   THE DRAWING IS AN IMAGE, never markup: it reaches the page as a blob URL
   in a CSS mask and in a canvas, where a script inside the file cannot run. */
(() => {
  const name = document.getElementById('lgp-name');
  const warn = document.getElementById('lgp-warn');
  const input = document.getElementById('lgp-file');
  const pick = document.getElementById('lgp-pick');
  const urls = {};

  // Draw one file in one place. Answers what to tell the person about it, or
  // nothing.
  async function place(where, text) {
    const svg = new DOMParser().parseFromString(text, 'image/svg+xml').documentElement;
    if (svg.nodeName !== 'svg') return 'That file is not an SVG drawing.';
    // A file with a size and no viewBox is cropped, not scaled, when it is
    // drawn smaller, so the size becomes the viewBox.
    const w = parseFloat(svg.getAttribute('width')), h = parseFloat(svg.getAttribute('height'));
    if (!svg.hasAttribute('viewBox') && w && h) svg.setAttribute('viewBox', `0 0 ${w} ${h}`);
    const box = (svg.getAttribute('viewBox') || '').trim().split(/[\s,]+/).map(Number);
    const url = URL.createObjectURL(new Blob([new XMLSerializer().serializeToString(svg)], { type: 'image/svg+xml' }));
    const img = new Image();
    img.src = url;
    try { await img.decode(); } catch { URL.revokeObjectURL(url); return 'That file could not be drawn.'; }
    if (urls[where]) URL.revokeObjectURL(urls[where]);
    urls[where] = url;
    document.body.style.setProperty(`--lgp-logo-${where}`, `url("${url}")`);
    // Each canvas has as many pixels as a plain screen gives the logo there.
    // The drawing's alpha is kept and its colour replaced with the canvas's
    // own, the colour the panel paints the logo in.
    let filled = false, soft = 0;
    for (const c of document.querySelectorAll(`canvas[data-place="${where}"]`)) {
      const g = c.getContext('2d'), n = c.width;
      g.globalCompositeOperation = 'source-over';
      g.clearRect(0, 0, n, n);
      g.drawImage(img, 0, 0, n, n);
      const a = g.getImageData(0, 0, n, n).data;
      let on = 0;
      soft = 0;
      for (let i = 3; i < a.length; i += 4) { if (a[i] > 250) on++; else if (a[i] > 4) soft++; }
      filled = on === n * n;
      g.globalCompositeOperation = 'source-in';
      g.fillStyle = getComputedStyle(c).color;
      g.fillRect(0, 0, n, n);
    }
    if (filled) return 'The whole square is filled. In Curve, delete the board, guides and shapes layers, then export again.';
    if (box.length === 4 && box[2] !== box[3]) return `The drawing is ${box[2]} wide and ${box[3]} tall, not a square, so it is stretched here.`;
    if (where === 'tab' && soft) return `In a browser tab, ${soft} of the 256 pixels are soft. A curve or a slant always has some; a straight edge has none on a thick line.`;
    return '';
  }

  function say(message) { warn.textContent = message; warn.hidden = !message; }

  // One chosen drawing, in every place.
  async function show(file) {
    if (!file) return;
    const text = await file.text();
    const said = [await place('tab', text), await place('header', text)];
    name.textContent = file.name;
    say(said[0] || said[1]);
  }

  pick.addEventListener('click', () => input.click());
  input.addEventListener('change', () => show(input.files[0]));
  pick.addEventListener('dragover', e => e.preventDefault());
  pick.addEventListener('drop', e => { e.preventDefault(); show(e.dataTransfer.files[0]); });

  for (const [where, file] of [['tab', 'favicon.svg'], ['header', 'logo.svg']])
    fetch(`brand/${file}`).then(r => r.text()).then(text => place(where, text));
})();
