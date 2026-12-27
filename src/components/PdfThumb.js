import { useEffect, useRef, useState } from 'react';
import { signedUrl } from './fileAccess';

const cache = new Map();
let pdfjsPromise = null;
let chain = Promise.resolve();

function loadPdfJs() {
  if (typeof window === 'undefined') return Promise.reject(new Error('no window'));
  if (window.pdfjsLib) return Promise.resolve(window.pdfjsLib);
  if (!pdfjsPromise) {
    pdfjsPromise = new Promise(function (resolve, reject) {
      const s = document.createElement('script');
      s.src = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js';
      s.onload = function () {
        window.pdfjsLib.GlobalWorkerOptions.workerSrc = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';
        resolve(window.pdfjsLib);
      };
      s.onerror = function () { pdfjsPromise = null; reject(new Error('pdfjs')); };
      document.head.appendChild(s);
    });
  }
  return pdfjsPromise;
}

function enqueue(task) {
  const run = chain.then(task);
  chain = run.catch(function () {});
  return run;
}

function render(src) {
  return enqueue(function () {
    return Promise.all([loadPdfJs(), signedUrl(src)])
      .then(function (r) {
        return fetch(r[1])
          .then(function (res) { if (!res.ok) throw new Error('fetch'); return res.arrayBuffer(); })
          .then(function (buf) { return r[0].getDocument({ data: buf }).promise; });
      })
      .then(function (pdf) { return pdf.getPage(1); })
      .then(function (page) {
        const base = page.getViewport({ scale: 1 });
        const vp = page.getViewport({ scale: 420 / base.width });
        const canvas = document.createElement('canvas');
        canvas.width = Math.floor(vp.width);
        canvas.height = Math.floor(vp.height);
        const ctx = canvas.getContext('2d');
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        return page.render({ canvasContext: ctx, viewport: vp }).promise.then(function () {
          return canvas.toDataURL('image/jpeg', 0.82);
        });
      });
  });
}

function Placeholder() {
  return (
    <div style={{ width: 48, height: 56, background: '#fee2e2', border: '1px solid #fecaca', borderRadius: 6, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
      <span style={{ fontSize: 11, fontWeight: 700, color: '#991b1b' }}>PDF</span>
    </div>
  );
}

export default function PdfThumb({ src }) {
  const ref = useRef(null);
  const [img, setImg] = useState(cache.get(src) || null);

  useEffect(function () {
    if (!src || cache.has(src)) { setImg(cache.get(src) || null); return undefined; }
    let alive = true;
    const start = function () {
      render(src).then(function (url) {
        cache.set(src, url);
        if (alive) setImg(url);
      }).catch(function () {});
    };
    const el = ref.current;
    if (typeof IntersectionObserver === 'undefined' || !el) {
      start();
      return function () { alive = false; };
    }
    const io = new IntersectionObserver(function (entries) {
      if (entries[0].isIntersecting) { io.disconnect(); start(); }
    }, { rootMargin: '200px' });
    io.observe(el);
    return function () { alive = false; io.disconnect(); };
  }, [src]);

  return (
    <div ref={ref} style={{ width: '100%', height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', background: '#fff' }}>
      {img ? <img src={img} alt="" style={{ width: '100%', height: '100%', objectFit: 'contain' }} /> : <Placeholder />}
    </div>
  );
}
