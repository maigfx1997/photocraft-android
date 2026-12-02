(function () {
  const DB_NAME = 'photocraft_custom_fonts_db';
  const STORE = 'fonts';
  function openDB() {
    return new Promise((res, rej) => {
      const req = indexedDB.open(DB_NAME, 1);
      req.onupgradeneeded = () => req.result.createObjectStore(STORE, { keyPath: 'path' });
      req.onsuccess = () => res(req.result);
      req.onerror = () => rej(req.error);
    });
  }
  async function getAllFonts() {
    const db = await openDB();
    return new Promise((res, rej) => {
      const tx = db.transaction(STORE, 'readonly');
      const req = tx.objectStore(STORE).getAll();
      req.onsuccess = () => res(req.result || []);
      req.onerror = () => rej(req.error);
    });
  }
  async function saveFont(entry) {
    const db = await openDB();
    return new Promise((res, rej) => {
      const tx = db.transaction(STORE, 'readwrite');
      tx.objectStore(STORE).put(entry);
      tx.oncomplete = () => res();
      tx.onerror = () => rej(tx.error);
    });
  }
  const origFetch = window.fetch.bind(window);
  window.fetch = async function (input, init) {
    const url = typeof input === 'string' ? input : (input && input.url) || '';
    if (url.endsWith('fonts/manifest.txt') || url.includes('fonts/manifest.txt?')) {
      let baseText = '';
      try {
        const origRes = await origFetch(input, init);
        if (origRes.ok) baseText = await origRes.text();
      } catch (_) {}
      const custom = await getAllFonts();
      const lines = custom.map(f => `${f.family} | ${f.style} | ${f.path}`);
      const merged = [baseText.trim(), ...lines].filter(Boolean).join('\n') + '\n';
      return new Response(merged, { status: 200, headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
    }
    const idx = url.indexOf('fonts/user/');
    if (idx !== -1) {
      const relPath = decodeURIComponent(url.slice(idx));
      const custom = await getAllFonts();
      const match = custom.find(f => f.path === relPath);
      if (match) {
        const mime = relPath.toLowerCase().endsWith('.otf') ? 'font/otf' : 'font/ttf';
        return new Response(match.bytes, { status: 200, headers: { 'Content-Type': mime } });
      }
    }
    return origFetch(input, init);
  };
  window.addEventListener('DOMContentLoaded', () => {
    const btn = document.createElement('button');
    btn.textContent = '+ خط (TTF/OTF)';
    Object.assign(btn.style, {
      position: 'fixed', bottom: '12px', right: '12px', zIndex: '999999',
      padding: '8px 12px', background: '#1e1e2e', color: '#fff',
      border: '1px solid #444', borderRadius: '8px', fontSize: '13px', cursor: 'pointer'
    });
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = '.ttf,.otf';
    input.multiple = true;
    input.style.display = 'none';
    btn.onclick = () => input.click();
    input.onchange = async () => {
      if (!input.files || !input.files.length) return;
      for (const file of input.files) {
        const family = file.name.replace(/\.(ttf|otf)$/i, '').replace(/[_-]+/g, ' ').trim();
        const bytes = await file.arrayBuffer();
        await saveFont({ family, style: 'Regular', path: 'fonts/user/' + file.name, bytes });
      }
      if (confirm('تم حفظ الخطوط بنجاح! هل تريد إعادة تحميل التطبيق لتفعيلها الآن؟')) {
        location.reload();
      }
    };
    document.body.appendChild(input);
    document.body.appendChild(btn);
  });
})();
