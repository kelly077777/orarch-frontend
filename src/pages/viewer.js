import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/router';
import { Maximize2, Expand, ScanSearch, RotateCcw, RotateCw, Maximize, Minimize, Ruler, SlidersHorizontal, Circle, CircleDot, Spline, LassoSelect, Eraser, Magnet, Type, ArrowUpRight, Square, Pencil, Undo2, Redo2, PenTool, MapPin, X } from 'lucide-react';

export default function PDFViewer() {
  const router = useRouter();
  const { url, title, docId, projectId } = router.query;
  const canvasRef = useRef();
  const containerRef = useRef();
  const pageRootRef = useRef();
  const scrollTargetRef = useRef(null); // {x,y} in scale-1 coords to re-center after next render
  const [openMenu, setOpenMenu] = useState(null); // null | 'view' | 'measure'
  const viewMenuRef = useRef();
  const measureMenuRef = useRef();
  const markupMenuRef = useRef();
  const renderTaskRef = useRef(null); // in-progress PDF.js render task, so we can cancel stale renders
  const miniMapRef = useRef();
  const [pdf, setPdf] = useState(null);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(0);
  const [scale, setScale] = useState(1.5);
  const [rotation, setRotation] = useState(0);
  const [scaleHistory, setScaleHistory] = useState([]);
  const [dragRect, setDragRect] = useState(null); // {startX,startY,curX,curY} in scale-1 coords, while drag-zooming
  const [markups, setMarkups] = useState([]); // {type, ...geometry, color}
  const [observations, setObservations] = useState([]);
  const [obsPanel, setObsPanel] = useState(null); // {x,y, ...form fields} when creating/editing
  const [activeObsId, setActiveObsId] = useState(null);
  const [markupRedoStack, setMarkupRedoStack] = useState([]);
  const [freehandPath, setFreehandPath] = useState(null); // array of points while drawing freehand
  const MARKUP_COLOR = '#DC2626';
  const [viewportRect, setViewportRect] = useState({ left: 0, top: 0, width: 0, height: 0 }); // mini-map indicator box, in mini-map px
  const [loading, setLoading] = useState(true);
  const [isFullscreen, setIsFullscreen] = useState(false);
  // --- measurement state ---
  const overlayRef = useRef();
  const [mode, setMode] = useState(null);            // null | 'calibrate' | 'measure'
  const [unitsPerPx, setUnitsPerPx] = useState(null); // real units per CSS pixel at scale=1
  const [unit, setUnit] = useState('m');
  const [pending, setPending] = useState([]);         // points clicked in current action
  const [measurements, setMeasurements] = useState([]); // [{x1,y1,x2,y2,label}] in scale-1 coords
  const [calibPrompt, setCalibPrompt] = useState(null); // {px, p1, p2} when awaiting input
  const [calibInput, setCalibInput] = useState('');
  const [snapHover, setSnapHover] = useState(null); // nearest snap-eligible point while hovering
  const [cursorPos, setCursorPos] = useState(null); // {x,y} in scale-1 coords, for coordinate readout

  // Load saved calibration for this document, if any
  useEffect(() => {
    if (!docId) return;
    const BASE_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8080/api';
    const token = typeof window !== 'undefined' ? localStorage.getItem('orarch_token') : null;
    fetch(`${BASE_URL}/documents/${docId}`, { headers: { Authorization: `Bearer ${token}` } })
      .then(r => r.ok ? r.json() : null)
      .then(doc => {
        if (doc && doc.unitsPerPx) {
          setUnitsPerPx(doc.unitsPerPx);
          if (doc.calibrationUnit) setUnit(doc.calibrationUnit);
        }
      })
      .catch(e => console.error('Failed to load calibration:', e));
  }, [docId]);

  // Load existing observations for this document
  useEffect(() => {
    if (!docId) return;
    const BASE_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8080/api';
    const token = typeof window !== 'undefined' ? localStorage.getItem('orarch_token') : null;
    fetch(`${BASE_URL}/observations?documentId=${docId}`, { headers: { Authorization: `Bearer ${token}` } })
      .then(r => r.ok ? r.json() : [])
      .then(list => setObservations(list || []))
      .catch(e => console.error('Failed to load observations:', e));
  }, [docId]);

  useEffect(() => {
    if (!url) return;
    const BASE_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8080/api';
    const token = typeof window !== 'undefined' ? localStorage.getItem('orarch_token') : null;
    const script = document.createElement('script');
    script.src = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js';
    script.onload = async () => {
      window.pdfjsLib.GlobalWorkerOptions.workerSrc =
        'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';
      try {
        // Fetch the PDF bytes through the authenticated proxy (avoids CORS + signature issues)
        const proxyUrl = `${BASE_URL}/files/proxy?url=` + encodeURIComponent(url);
        const resp = await fetch(proxyUrl, { headers: { Authorization: `Bearer ${token}` } });
        if (!resp.ok) throw new Error('HTTP ' + resp.status);
        const buf = await resp.arrayBuffer();
        const pdfDoc = await window.pdfjsLib.getDocument({ data: buf }).promise;
        setPdf(pdfDoc);
        setTotalPages(pdfDoc.numPages);
        setLoading(false);
      } catch (e) {
        console.error('PDF load failed:', e);
        setLoading(false);
      }
    };
    document.body.appendChild(script);
  }, [url]);

  useEffect(() => {
    if (!pdf || !canvasRef.current) return;
    pdf.getPage(page).then(p => {
      if (renderTaskRef.current) {
        renderTaskRef.current.cancel();
      }
      const viewport = p.getViewport({ scale, rotation });
      const canvas = canvasRef.current;
      canvas.height = viewport.height;
      canvas.width = viewport.width;
      const task = p.render({ canvasContext: canvas.getContext('2d'), viewport });
      renderTaskRef.current = task;
      task.promise.catch(err => { if (err?.name !== 'RenderingCancelledException') console.error(err); });
      if (scrollTargetRef.current && containerRef.current && canvasRef.current) {
        const { x, y, offsetX, offsetY } = scrollTargetRef.current;
        const c = containerRef.current;
        const canvasEl = canvasRef.current;
        // Use actual rendered positions (robust to the container's flex centering)
        const containerRect = c.getBoundingClientRect();
        const canvasRect = canvasEl.getBoundingClientRect();
        const canvasLeftInScroll = (canvasRect.left - containerRect.left) + c.scrollLeft;
        const canvasTopInScroll = (canvasRect.top - containerRect.top) + c.scrollTop;
        const targetOffsetX = offsetX !== undefined ? offsetX : c.clientWidth / 2;
        const targetOffsetY = offsetY !== undefined ? offsetY : c.clientHeight / 2;
        c.scrollLeft = canvasLeftInScroll + (x * scale) - targetOffsetX;
        c.scrollTop = canvasTopInScroll + (y * scale) - targetOffsetY;
        scrollTargetRef.current = null;
      }
      setTimeout(updateMiniMapViewport, 0);
    });
  }, [pdf, page, scale, rotation]);

  // Render the mini-map thumbnail whenever the page or rotation changes
  useEffect(() => {
    if (!pdf || !miniMapRef.current) return;
    pdf.getPage(page).then(p => {
      const native = p.getViewport({ scale: 1, rotation });
      const thumbScale = Math.min(150 / native.width, 110 / native.height);
      const viewport = p.getViewport({ scale: thumbScale, rotation });
      const canvas = miniMapRef.current;
      canvas.width = viewport.width;
      canvas.height = viewport.height;
      p.render({ canvasContext: canvas.getContext('2d'), viewport }).promise.then(() => {
        setTimeout(updateMiniMapViewport, 0);
      });
    });
  }, [pdf, page, rotation]);

  const updateMiniMapViewport = () => {
    if (!containerRef.current || !canvasRef.current || !miniMapRef.current) return;
    const c = containerRef.current;
    const canvasEl = canvasRef.current;
    const mm = miniMapRef.current;
    if (canvasEl.width === 0 || mm.width === 0) return;
    const containerRect = c.getBoundingClientRect();
    const canvasRect = canvasEl.getBoundingClientRect();
    const canvasLeftInScroll = (canvasRect.left - containerRect.left) + c.scrollLeft;
    const canvasTopInScroll = (canvasRect.top - containerRect.top) + c.scrollTop;
    const visLeft = c.scrollLeft - canvasLeftInScroll;
    const visTop = c.scrollTop - canvasTopInScroll;
    const ratio = mm.width / canvasEl.width;
    setViewportRect({
      left: Math.max(0, visLeft) * ratio,
      top: Math.max(0, visTop) * ratio,
      width: Math.min(c.clientWidth, canvasEl.width) * ratio,
      height: Math.min(c.clientHeight, canvasEl.height) * ratio,
    });
  };

  const handleMiniMapClick = (e) => {
    if (!miniMapRef.current || !containerRef.current || !canvasRef.current) return;
    const mm = miniMapRef.current;
    const rect = mm.getBoundingClientRect();
    const clickX = (e.clientX - rect.left) * (mm.width / rect.width);
    const clickY = (e.clientY - rect.top) * (mm.height / rect.height);
    const ratio = mm.width / canvasRef.current.width;
    const canvasX = clickX / ratio;
    const canvasY = clickY / ratio;
    const c = containerRef.current;
    const canvasEl = canvasRef.current;
    const containerRect = c.getBoundingClientRect();
    const canvasRect = canvasEl.getBoundingClientRect();
    const canvasLeftInScroll = (canvasRect.left - containerRect.left) + c.scrollLeft;
    const canvasTopInScroll = (canvasRect.top - containerRect.top) + c.scrollTop;
    c.scrollLeft = canvasLeftInScroll + canvasX - c.clientWidth / 2;
    c.scrollTop = canvasTopInScroll + canvasY - c.clientHeight / 2;
    updateMiniMapViewport();
  };

  // --- measurement: keep overlay canvas sized to the PDF canvas, then redraw ---
  useEffect(() => {
    const c = canvasRef.current, o = overlayRef.current;
    if (!c || !o) return;
    o.width = c.width; o.height = c.height;
    drawOverlay();
  }, [pdf, page, scale, measurements, pending, snapHover, dragRect]);

  const drawOverlay = () => {
    const o = overlayRef.current;
    if (!o) return;
    const ctx = o.getContext('2d');
    ctx.clearRect(0, 0, o.width, o.height);

    const drawSeg = (p1, p2, label, color) => {
      ctx.strokeStyle = color; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(p1.x*scale, p1.y*scale); ctx.lineTo(p2.x*scale, p2.y*scale); ctx.stroke();
      // end ticks
      [p1, p2].forEach(pt => { ctx.beginPath(); ctx.arc(pt.x*scale, pt.y*scale, 4, 0, Math.PI*2); ctx.fillStyle = color; ctx.fill(); });
      if (label) {
        const mx = (p1.x+p2.x)/2*scale, my = (p1.y+p2.y)/2*scale;
        ctx.font = 'bold 13px Arial';
        const w = ctx.measureText(label).width + 10;
        ctx.fillStyle = 'rgba(255,255,255,0.95)';
        ctx.fillRect(mx - w/2, my - 22, w, 20);
        ctx.strokeStyle = color; ctx.lineWidth = 1;
        ctx.strokeRect(mx - w/2, my - 22, w, 20);
        ctx.fillStyle = '#111';
        ctx.textAlign = 'center';
        ctx.fillText(label, mx, my - 8);
      }
    };

    const drawPolyline = (points, label, color) => {
      ctx.strokeStyle = color; ctx.lineWidth = 2;
      ctx.beginPath();
      points.forEach((pt, i) => { if (i === 0) ctx.moveTo(pt.x*scale, pt.y*scale); else ctx.lineTo(pt.x*scale, pt.y*scale); });
      ctx.stroke();
      points.forEach(pt => { ctx.beginPath(); ctx.arc(pt.x*scale, pt.y*scale, 4, 0, Math.PI*2); ctx.fillStyle = color; ctx.fill(); });
      if (label && points.length > 0) {
        const last = points[points.length - 1];
        const mx = last.x*scale, my = last.y*scale;
        ctx.font = 'bold 13px Arial';
        const w = ctx.measureText(label).width + 10;
        ctx.fillStyle = 'rgba(255,255,255,0.95)';
        ctx.fillRect(mx + 8, my - 10, w, 20);
        ctx.strokeStyle = color; ctx.lineWidth = 1;
        ctx.strokeRect(mx + 8, my - 10, w, 20);
        ctx.fillStyle = '#111';
        ctx.textAlign = 'center';
        ctx.fillText(label, mx + 8 + w/2, my + 4);
      }
    };

    const drawPolygon = (points, label, color, filled) => {
      ctx.strokeStyle = color; ctx.lineWidth = 2;
      ctx.beginPath();
      points.forEach((pt, i) => { if (i === 0) ctx.moveTo(pt.x*scale, pt.y*scale); else ctx.lineTo(pt.x*scale, pt.y*scale); });
      if (filled) ctx.closePath();
      if (filled) { ctx.fillStyle = 'rgba(37,99,235,0.15)'; ctx.fill(); }
      ctx.stroke();
      points.forEach(pt => { ctx.beginPath(); ctx.arc(pt.x*scale, pt.y*scale, 4, 0, Math.PI*2); ctx.fillStyle = color; ctx.fill(); });
      if (label && points.length > 0) {
        const cx = points.reduce((s,p) => s+p.x, 0) / points.length * scale;
        const cy = points.reduce((s,p) => s+p.y, 0) / points.length * scale;
        ctx.font = 'bold 13px Arial';
        const w = ctx.measureText(label).width + 10;
        ctx.fillStyle = 'rgba(255,255,255,0.95)';
        ctx.fillRect(cx - w/2, cy - 10, w, 20);
        ctx.strokeStyle = color; ctx.lineWidth = 1;
        ctx.strokeRect(cx - w/2, cy - 10, w, 20);
        ctx.fillStyle = '#111';
        ctx.textAlign = 'center';
        ctx.fillText(label, cx, cy + 4);
      }
    };

    const drawCircle = (center, edge, label, color) => {
      const r = dist(center, edge) * scale;
      ctx.strokeStyle = color; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(center.x*scale, center.y*scale, r, 0, Math.PI*2); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(center.x*scale, center.y*scale); ctx.lineTo(edge.x*scale, edge.y*scale); ctx.stroke();
      [center, edge].forEach(pt => { ctx.beginPath(); ctx.arc(pt.x*scale, pt.y*scale, 4, 0, Math.PI*2); ctx.fillStyle = color; ctx.fill(); });
      if (label) {
        const mx = (center.x+edge.x)/2*scale, my = (center.y+edge.y)/2*scale;
        ctx.font = 'bold 13px Arial';
        const w = ctx.measureText(label).width + 10;
        ctx.fillStyle = 'rgba(255,255,255,0.95)';
        ctx.fillRect(mx - w/2, my - 22, w, 20);
        ctx.strokeStyle = color; ctx.lineWidth = 1;
        ctx.strokeRect(mx - w/2, my - 22, w, 20);
        ctx.fillStyle = '#111';
        ctx.textAlign = 'center';
        ctx.fillText(label, mx, my - 8);
      }
    };

    const drawAngle = (pts, label, color) => {
      const [a, v, b] = pts;
      ctx.strokeStyle = color; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(v.x*scale, v.y*scale); ctx.lineTo(a.x*scale, a.y*scale); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(v.x*scale, v.y*scale); ctx.lineTo(b.x*scale, b.y*scale); ctx.stroke();
      [a, v, b].forEach(pt => { ctx.beginPath(); ctx.arc(pt.x*scale, pt.y*scale, 4, 0, Math.PI*2); ctx.fillStyle = color; ctx.fill(); });
      if (label) {
        const angA = Math.atan2(a.y - v.y, a.x - v.x);
        const angB = Math.atan2(b.y - v.y, b.x - v.x);
        const midAng = (angA + angB) / 2;
        const r = 30;
        const mx = v.x*scale + Math.cos(midAng) * r;
        const my = v.y*scale + Math.sin(midAng) * r;
        ctx.font = 'bold 13px Arial';
        const w = ctx.measureText(label).width + 10;
        ctx.fillStyle = 'rgba(255,255,255,0.95)';
        ctx.fillRect(mx - w/2, my - 10, w, 20);
        ctx.strokeStyle = color; ctx.lineWidth = 1;
        ctx.strokeRect(mx - w/2, my - 10, w, 20);
        ctx.fillStyle = '#111';
        ctx.textAlign = 'center';
        ctx.fillText(label, mx, my + 4);
      }
    };

    measurements.forEach(m => {
      if (m.isArea) drawPolygon(m.points, m.label, '#EF4444', true);
      else if (m.isRadius || m.isDiameter) drawCircle({x:m.x1,y:m.y1}, {x:m.x2,y:m.y2}, m.label, '#EF4444');
      else if (m.isAngle) drawAngle(m.points, m.label, '#EF4444');
      else if (m.points) drawPolyline(m.points, m.label, '#EF4444');
      else drawSeg({x:m.x1,y:m.y1}, {x:m.x2,y:m.y2}, m.label, '#EF4444');
    });
    if (mode === 'polyline' && pending.length > 0) {
      drawPolyline(pending, null, '#2563EB');
    }
    if (mode === 'area' && pending.length > 0) {
      drawPolygon(pending, null, '#2563EB', pending.length > 2);
    }
    if (mode === 'angle' && pending.length === 2) {
      drawAngle([pending[0], pending[1], pending[1]], null, '#2563EB');
    }
    if ((mode === 'radius' || mode === 'diameter') && pending.length === 1) {
      // live preview handled by the generic single-point marker below
    }
    if (pending.length === 1) {
      const p1 = pending[0];
      ctx.fillStyle = '#2563EB';
      ctx.beginPath(); ctx.arc(p1.x*scale, p1.y*scale, 4, 0, Math.PI*2); ctx.fill();
    }
    if (snapHover) {
      ctx.strokeStyle = '#10B981';
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(snapHover.x*scale, snapHover.y*scale, 8, 0, Math.PI*2); ctx.stroke();
    }
    if (dragRect && mode === 'zoomwindow') {
      const x = Math.min(dragRect.startX, dragRect.curX) * scale;
      const y = Math.min(dragRect.startY, dragRect.curY) * scale;
      const w = Math.abs(dragRect.curX - dragRect.startX) * scale;
      const h = Math.abs(dragRect.curY - dragRect.startY) * scale;
      ctx.strokeStyle = '#2563EB';
      ctx.lineWidth = 1.5;
      ctx.setLineDash([5, 3]);
      ctx.strokeRect(x, y, w, h);
      ctx.setLineDash([]);
      ctx.fillStyle = 'rgba(37,99,235,0.1)';
      ctx.fillRect(x, y, w, h);
    }

    const drawArrow = (x1, y1, x2, y2, color) => {
      ctx.strokeStyle = color; ctx.fillStyle = color; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
      const ang = Math.atan2(y2 - y1, x2 - x1);
      const headLen = 12;
      ctx.beginPath();
      ctx.moveTo(x2, y2);
      ctx.lineTo(x2 - headLen * Math.cos(ang - Math.PI / 6), y2 - headLen * Math.sin(ang - Math.PI / 6));
      ctx.lineTo(x2 - headLen * Math.cos(ang + Math.PI / 6), y2 - headLen * Math.sin(ang + Math.PI / 6));
      ctx.closePath();
      ctx.fill();
    };

    markups.forEach(m => {
      if (m.type === 'rect') {
        ctx.strokeStyle = m.color; ctx.lineWidth = 2;
        ctx.strokeRect(Math.min(m.x1,m.x2)*scale, Math.min(m.y1,m.y2)*scale, Math.abs(m.x2-m.x1)*scale, Math.abs(m.y2-m.y1)*scale);
      } else if (m.type === 'circle') {
        const cx = (m.x1+m.x2)/2*scale, cy = (m.y1+m.y2)/2*scale;
        const rx = Math.abs(m.x2-m.x1)/2*scale, ry = Math.abs(m.y2-m.y1)/2*scale;
        ctx.strokeStyle = m.color; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI*2); ctx.stroke();
      } else if (m.type === 'arrow') {
        drawArrow(m.x1*scale, m.y1*scale, m.x2*scale, m.y2*scale, m.color);
      } else if (m.type === 'freehand') {
        ctx.strokeStyle = m.color; ctx.lineWidth = 2; ctx.lineJoin = 'round'; ctx.lineCap = 'round';
        ctx.beginPath();
        m.points.forEach((p, i) => { if (i === 0) ctx.moveTo(p.x*scale, p.y*scale); else ctx.lineTo(p.x*scale, p.y*scale); });
        ctx.stroke();
      } else if (m.type === 'text') {
        ctx.font = 'bold 14px Arial';
        ctx.fillStyle = m.color;
        ctx.textAlign = 'left';
        ctx.fillText(m.text, m.x*scale, m.y*scale);
      }
    });

    observations.forEach(o => {
      const px = o.x*scale, py = o.y*scale;
      const color = PRIORITY_COLORS[o.priority] || '#2563EB';
      ctx.beginPath();
      ctx.arc(px, py - 10, 10, 0, Math.PI*2);
      ctx.fillStyle = color;
      ctx.fill();
      ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(px - 6, py - 2);
      ctx.lineTo(px, py + 8);
      ctx.lineTo(px + 6, py - 2);
      ctx.closePath();
      ctx.fillStyle = color;
      ctx.fill();
      ctx.fillStyle = '#fff';
      ctx.font = 'bold 11px Arial';
      ctx.textAlign = 'center';
      ctx.fillText('!', px, py - 6);
    });
    if (obsPanel) {
      const px = obsPanel.x*scale, py = obsPanel.y*scale;
      ctx.beginPath();
      ctx.arc(px, py - 10, 10, 0, Math.PI*2);
      ctx.fillStyle = '#2563EB';
      ctx.fill();
      ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; ctx.stroke();
    }

    if (dragRect && mode === 'markup-rect') {
      ctx.strokeStyle = MARKUP_COLOR; ctx.lineWidth = 2;
      ctx.strokeRect(Math.min(dragRect.startX,dragRect.curX)*scale, Math.min(dragRect.startY,dragRect.curY)*scale, Math.abs(dragRect.curX-dragRect.startX)*scale, Math.abs(dragRect.curY-dragRect.startY)*scale);
    }
    if (dragRect && mode === 'markup-circle') {
      const cx = (dragRect.startX+dragRect.curX)/2*scale, cy = (dragRect.startY+dragRect.curY)/2*scale;
      const rx = Math.abs(dragRect.curX-dragRect.startX)/2*scale, ry = Math.abs(dragRect.curY-dragRect.startY)/2*scale;
      ctx.strokeStyle = MARKUP_COLOR; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI*2); ctx.stroke();
    }
    if (dragRect && mode === 'markup-arrow') {
      drawArrow(dragRect.startX*scale, dragRect.startY*scale, dragRect.curX*scale, dragRect.curY*scale, MARKUP_COLOR);
    }
    if (freehandPath && freehandPath.length > 0) {
      ctx.strokeStyle = MARKUP_COLOR; ctx.lineWidth = 2; ctx.lineJoin = 'round'; ctx.lineCap = 'round';
      ctx.beginPath();
      freehandPath.forEach((p, i) => { if (i === 0) ctx.moveTo(p.x*scale, p.y*scale); else ctx.lineTo(p.x*scale, p.y*scale); });
      ctx.stroke();
    }
  };

  const dist = (a, b) => Math.hypot(b.x - a.x, b.y - a.y);

  const changeScale = (newScale) => {
    setScaleHistory(h => [...h, scale]);
    setScale(+Math.max(0.25, Math.min(4, newScale)).toFixed(2));
  };

  const wheelThrottleRef = useRef(0);

  useEffect(() => {
    const handleClickOutside = (e) => {
      if (openMenu === 'view' && viewMenuRef.current && !viewMenuRef.current.contains(e.target)) setOpenMenu(null);
      if (openMenu === 'measure' && measureMenuRef.current && !measureMenuRef.current.contains(e.target)) setOpenMenu(null);
      if (openMenu === 'markup' && markupMenuRef.current && !markupMenuRef.current.contains(e.target)) setOpenMenu(null);
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [openMenu]);

  const handleWheel = (e) => {
    if (!e.ctrlKey) return;
    e.preventDefault();
    const now = Date.now();
    if (now - wheelThrottleRef.current < 40) return; // throttle rapid wheel events
    wheelThrottleRef.current = now;
    const step = e.deltaY < 0 ? 0.15 : -0.15;
    if (containerRef.current) {
      const rawPt = pointFromEvent(e);
      const containerRect = containerRef.current.getBoundingClientRect();
      scrollTargetRef.current = {
        x: rawPt.x,
        y: rawPt.y,
        offsetX: e.clientX - containerRect.left,
        offsetY: e.clientY - containerRect.top,
      };
    }
    setScale(s => +Math.max(0.25, Math.min(4, s + step)).toFixed(2));
  };

  // React's onWheel prop registers as a passive listener, so preventDefault() inside it
  // gets silently ignored by the browser (native page scroll still happens alongside our
  // zoom). Attaching manually with { passive: false } lets us actually block native scroll.
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    el.addEventListener('wheel', handleWheel, { passive: false });
    return () => el.removeEventListener('wheel', handleWheel, { passive: false });
  });

  const zoomPrevious = () => {
    setScaleHistory(h => {
      if (h.length === 0) return h;
      const prev = h[h.length - 1];
      setScale(prev);
      return h.slice(0, -1);
    });
  };

  const rotateDrawing = () => {
    setRotation(r => (r + 90) % 360);
  };

  useEffect(() => {
    const handleFsChange = () => setIsFullscreen(!!document.fullscreenElement);
    document.addEventListener('fullscreenchange', handleFsChange);
    return () => document.removeEventListener('fullscreenchange', handleFsChange);
  }, []);

  const toggleFullscreen = () => {
    if (!document.fullscreenElement) {
      pageRootRef.current?.requestFullscreen?.();
    } else {
      document.exitFullscreen?.();
    }
  };

  const fitToScreen = () => {
    if (!pdf || !containerRef.current) return;
    pdf.getPage(page).then(p => {
      const nativeViewport = p.getViewport({ scale: 1, rotation });
      const padding = 48; // matches the 24px container padding on each side
      const availWidth = containerRef.current.clientWidth - padding;
      const availHeight = containerRef.current.clientHeight - padding;
      const fitScale = Math.min(availWidth / nativeViewport.width, availHeight / nativeViewport.height);
      changeScale(fitScale);
    });
  };

  const applyCalibration = async () => {
    const real = parseFloat(calibInput);
    if (isNaN(real) || real <= 0 || !calibPrompt || calibPrompt.px <= 0) {
      window.notify('Please enter a valid number.');
      return;
    }
    const perPx = real / calibPrompt.px;
    setUnitsPerPx(perPx);
    setCalibPrompt(null);
    setMode('measure');   // jump straight into measuring

    // Save calibration to the document so it persists across sessions
    try {
      const BASE_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8080/api';
      const token = localStorage.getItem('orarch_token');
      await fetch(`${BASE_URL}/documents/${docId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ unitsPerPx: perPx, calibrationUnit: unit })
      });
    } catch (e) {
      console.error('Failed to save calibration:', e);
    }
  };

  const SNAP_RADIUS_PX = 10; // canvas pixels at current zoom
  const [snapEnabled, setSnapEnabled] = useState(true);

  const lineIntersection = (a1, a2, b1, b2) => {
    const d1x = a2.x - a1.x, d1y = a2.y - a1.y;
    const d2x = b2.x - b1.x, d2y = b2.y - b1.y;
    const denom = d1x * d2y - d1y * d2x;
    if (Math.abs(denom) < 1e-9) return null; // parallel
    const t = ((b1.x - a1.x) * d2y - (b1.y - a1.y) * d2x) / denom;
    const u = ((b1.x - a1.x) * d1y - (b1.y - a1.y) * d1x) / denom;
    if (t < 0 || t > 1 || u < 0 || u > 1) return null; // outside segment bounds
    return { x: a1.x + t * d1x, y: a1.y + t * d1y };
  };

  const getAllSegments = () => {
    const segs = [];
    measurements.forEach(m => {
      if (m.points) {
        for (let i = 1; i < m.points.length; i++) segs.push([m.points[i - 1], m.points[i]]);
      } else if (m.x1 !== undefined && !m.isRadius && !m.isDiameter) {
        segs.push([{ x: m.x1, y: m.y1 }, { x: m.x2, y: m.y2 }]);
      }
    });
    return segs;
  };

  const findNearestCandidate = (pt) => {
    if (!snapEnabled) return null;
    const candidates = [];
    measurements.forEach(m => {
      if (m.points) {
        m.points.forEach((p, i) => {
          candidates.push(p);
          if (i > 0) {
            const prev = m.points[i - 1];
            candidates.push({ x: (prev.x + p.x) / 2, y: (prev.y + p.y) / 2 });
          }
        });
      } else if (m.x1 !== undefined) {
        candidates.push({ x: m.x1, y: m.y1 });
        candidates.push({ x: m.x2, y: m.y2 });
        candidates.push({ x: (m.x1 + m.x2) / 2, y: (m.y1 + m.y2) / 2 });
      }
    });
    const segs = getAllSegments();
    for (let i = 0; i < segs.length; i++) {
      for (let j = i + 1; j < segs.length; j++) {
        const ix = lineIntersection(segs[i][0], segs[i][1], segs[j][0], segs[j][1]);
        if (ix) candidates.push(ix);
      }
    }
    let nearest = null;
    let nearestDist = Infinity;
    candidates.forEach(c => {
      const d = dist(pt, c) * scale; // convert to screen pixels for threshold check
      if (d < SNAP_RADIUS_PX && d < nearestDist) {
        nearest = c;
        nearestDist = d;
      }
    });
    if (nearest) return nearest;
    // Grid snap fallback: snap to nearest 0.5-unit grid intersection when calibrated
    if (unitsPerPx) {
      const gridStepPx = 0.5 / unitsPerPx; // 0.5 real-world units, in scale-1 px
      const gx = Math.round(pt.x / gridStepPx) * gridStepPx;
      const gy = Math.round(pt.y / gridStepPx) * gridStepPx;
      const gridPt = { x: gx, y: gy };
      const gd = dist(pt, gridPt) * scale;
      if (gd < SNAP_RADIUS_PX) return gridPt;
    }
    return null;
  };

  const snapToNearbyPoint = (pt) => findNearestCandidate(pt) || pt;

  const pointFromEvent = (e) => {
    const o = overlayRef.current;
    const rect = o.getBoundingClientRect();
    const ratioX = o.width / rect.width;
    const ratioY = o.height / rect.height;
    const canvasX = (e.clientX - rect.left) * ratioX;
    const canvasY = (e.clientY - rect.top) * ratioY;
    return { x: canvasX / scale, y: canvasY / scale };
  };

  const panStateRef = useRef(null); // {startClientX, startClientY, startScrollLeft, startScrollTop} while panning
  const [isPanning, setIsPanning] = useState(false);

  const handleOverlayMouseMove = (e) => {
    if (panStateRef.current && containerRef.current) {
      const { startClientX, startClientY, startScrollLeft, startScrollTop } = panStateRef.current;
      containerRef.current.scrollLeft = startScrollLeft - (e.clientX - startClientX);
      containerRef.current.scrollTop = startScrollTop - (e.clientY - startClientY);
      return;
    }
    const rawPt = pointFromEvent(e);
    setCursorPos(rawPt);
    if ((mode === 'zoomwindow' || MARKUP_MODES.includes(mode)) && dragRect) {
      setDragRect(r => ({ ...r, curX: rawPt.x, curY: rawPt.y }));
      return;
    }
    if (mode === 'markup-freehand' && freehandPath) {
      setFreehandPath(p => [...p, rawPt]);
      return;
    }
    if (!mode) { if (snapHover) setSnapHover(null); return; }
    const nearest = findNearestCandidate(rawPt);
    setSnapHover(nearest);
  };

  const handleOverlayMouseLeave = () => {
    setCursorPos(null);
    setSnapHover(null);
  };

  const MARKUP_MODES = ['markup-rect', 'markup-circle', 'markup-arrow', 'markup-freehand'];

  const addMarkup = (m) => {
    setMarkups(ms => [...ms, m]);
    setMarkupRedoStack([]);
  };

  const undoMarkup = () => {
    setMarkups(ms => {
      if (ms.length === 0) return ms;
      setMarkupRedoStack(r => [...r, ms[ms.length - 1]]);
      return ms.slice(0, -1);
    });
  };

  const redoMarkup = () => {
    setMarkupRedoStack(r => {
      if (r.length === 0) return r;
      setMarkups(ms => [...ms, r[r.length - 1]]);
      return r.slice(0, -1);
    });
  };

  const saveObservation = async () => {
    if (!obsPanel || !obsPanel.title) { window.notify('Title is required.'); return; }
    const BASE_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8080/api';
    const token = localStorage.getItem('orarch_token');
    const isEdit = !!obsPanel.id;
    const body = {
      documentId: docId,
      projectId: projectId || null,
      x: obsPanel.x,
      y: obsPanel.y,
      title: obsPanel.title,
      description: obsPanel.description,
      priority: obsPanel.priority,
      trade: obsPanel.trade,
      status: obsPanel.status,
      deadline: obsPanel.deadline || null,
      responsibleCompany: obsPanel.responsibleCompany,
      apartment: obsPanel.apartment,
      floor: obsPanel.floor,
      category: obsPanel.category,
    };
    try {
      const resp = await fetch(`${BASE_URL}/observations${isEdit ? '/' + obsPanel.id : ''}`, {
        method: isEdit ? 'PUT' : 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify(body),
      });
      if (resp.ok) {
        const saved = await resp.json();
        setObservations(list => isEdit ? list.map(o => o.id === saved.id ? saved : o) : [...list, saved]);
        setObsPanel(null);
        setActiveObsId(null);
      } else {
        window.notify('Failed to save observation.');
      }
    } catch (e) {
      console.error('Failed to save observation:', e);
      window.notify('Failed to save observation.');
    }
  };

  const deleteObservation = async () => {
    if (!obsPanel || !obsPanel.id) return;
    if (!(await window.askConfirm('Delete this observation?'))) return;
    const BASE_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8080/api';
    const token = localStorage.getItem('orarch_token');
    try {
      const resp = await fetch(`${BASE_URL}/observations/${obsPanel.id}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      });
      if (resp.ok) {
        setObservations(list => list.filter(o => o.id !== obsPanel.id));
        setObsPanel(null);
        setActiveObsId(null);
      } else {
        window.notify('Failed to delete observation.');
      }
    } catch (e) {
      console.error('Failed to delete observation:', e);
      window.notify('Failed to delete observation.');
    }
  };

  const PRIORITY_COLORS = { LOW: '#10B981', MEDIUM: '#F59E0B', HIGH: '#EF4444', CRITICAL: '#991B1B' };

  const handleOverlayMouseDown = (e) => {
    if (mode === 'zoomwindow') {
      const rawPt = pointFromEvent(e);
      setDragRect({ startX: rawPt.x, startY: rawPt.y, curX: rawPt.x, curY: rawPt.y });
      return;
    }
    if (mode === 'markup-text') {
      const rawPt = pointFromEvent(e);
      const text = window.prompt('Enter text:');
      if (text) addMarkup({ type: 'text', x: rawPt.x, y: rawPt.y, text, color: MARKUP_COLOR });
      return;
    }
    if (mode === 'markup-freehand') {
      const rawPt = pointFromEvent(e);
      setFreehandPath([rawPt]);
      return;
    }
    if (mode === 'observation') {
      const rawPt = pointFromEvent(e);
      setObsPanel({ x: rawPt.x, y: rawPt.y, title: '', description: '', priority: 'MEDIUM', trade: '', status: 'OPEN', deadline: '', responsibleCompany: '', apartment: '', floor: '', category: '' });
      setMode(null);
      return;
    }
    if (MARKUP_MODES.includes(mode)) {
      const rawPt = pointFromEvent(e);
      setDragRect({ startX: rawPt.x, startY: rawPt.y, curX: rawPt.x, curY: rawPt.y });
      return;
    }
    if (!mode && containerRef.current) {
      panStateRef.current = {
        startClientX: e.clientX,
        startClientY: e.clientY,
        startScrollLeft: containerRef.current.scrollLeft,
        startScrollTop: containerRef.current.scrollTop,
      };
      setIsPanning(true);
    }
  };

  const handleOverlayMouseUp = () => {
    if (panStateRef.current) {
      panStateRef.current = null;
      setIsPanning(false);
      return;
    }
    if (mode === 'markup-freehand' && freehandPath) {
      if (freehandPath.length > 1) addMarkup({ type: 'freehand', points: freehandPath, color: MARKUP_COLOR });
      setFreehandPath(null);
      return;
    }
    if (MARKUP_MODES.includes(mode) && dragRect) {
      const { startX, startY, curX, curY } = dragRect;
      setDragRect(null);
      if (Math.abs(curX - startX) < 3 && Math.abs(curY - startY) < 3) return;
      if (mode === 'markup-rect') addMarkup({ type: 'rect', x1: startX, y1: startY, x2: curX, y2: curY, color: MARKUP_COLOR });
      if (mode === 'markup-circle') addMarkup({ type: 'circle', x1: startX, y1: startY, x2: curX, y2: curY, color: MARKUP_COLOR });
      if (mode === 'markup-arrow') addMarkup({ type: 'arrow', x1: startX, y1: startY, x2: curX, y2: curY, color: MARKUP_COLOR });
      return;
    }
    if (mode !== 'zoomwindow' || !dragRect || !containerRef.current) { setDragRect(null); return; }
    const { startX, startY, curX, curY } = dragRect;
    const rectW = Math.abs(curX - startX);
    const rectH = Math.abs(curY - startY);
    setDragRect(null);
    if (rectW < 5 || rectH < 5) return;
    const padding = 48;
    const availWidth = containerRef.current.clientWidth - padding;
    const availHeight = containerRef.current.clientHeight - padding;
    const newScale = Math.min(availWidth / rectW, availHeight / rectH);
    scrollTargetRef.current = { x: (startX + curX) / 2, y: (startY + curY) / 2 };
    changeScale(newScale);
    setMode(null);
  };

  const finishPolyline = () => {
    if (mode !== 'polyline') return;
    if (pending.length < 2) { setPending([]); return; }
    if (!unitsPerPx) { window.notify('Please calibrate first (click Calibrate, then click a line of known length).'); setPending([]); setMode(null); return; }
    let totalPx = 0;
    for (let i = 1; i < pending.length; i++) totalPx += dist(pending[i - 1], pending[i]);
    const real = totalPx * unitsPerPx;
    const label = `${real.toFixed(2)} ${unit}`;
    setMeasurements(ms => [...ms, { points: [...pending], label }]);
    setPending([]);
  };

  const finishArea = () => {
    if (mode !== 'area') return;
    if (pending.length < 3) { setPending([]); return; }
    if (!unitsPerPx) { window.notify('Please calibrate first (click Calibrate, then click a line of known length).'); setPending([]); setMode(null); return; }
    // Shoelace formula for polygon area, in px^2
    let areaPx = 0;
    for (let i = 0; i < pending.length; i++) {
      const p1 = pending[i];
      const p2 = pending[(i + 1) % pending.length];
      areaPx += p1.x * p2.y - p2.x * p1.y;
    }
    areaPx = Math.abs(areaPx) / 2;
    const realArea = areaPx * unitsPerPx * unitsPerPx;
    const label = `${realArea.toFixed(2)} ${unit}²`;
    setMeasurements(ms => [...ms, { points: [...pending], label, isArea: true }]);
    setPending([]);
  };

  const handleOverlayClick = (e) => {
    if (mode === 'zoomwindow') return;
    if (!mode) {
      const rawPt = pointFromEvent(e);
      let hit = null;
      let hitDist = Infinity;
      observations.forEach(o => {
        const d = dist(rawPt, { x: o.x, y: o.y }) * scale;
        if (d < 14 && d < hitDist) { hit = o; hitDist = d; }
      });
      if (hit) {
        setActiveObsId(hit.id);
        setObsPanel({ ...hit, deadline: hit.deadline || '' });
      }
      return;
    }
    const rawPt = pointFromEvent(e);
    const pt = snapToNearbyPoint(rawPt);
    if (mode === 'polyline' || mode === 'area') {
      setPending(p => [...p, pt]);
      return;
    }
    if (mode === 'angle') {
      if (pending.length === 2) {
        const pts = [...pending, pt]; // [pointA, vertex, pointB]
        const [a, v, b] = pts;
        const v1 = { x: a.x - v.x, y: a.y - v.y };
        const v2 = { x: b.x - v.x, y: b.y - v.y };
        const dot = v1.x * v2.x + v1.y * v2.y;
        const mag1 = Math.hypot(v1.x, v1.y);
        const mag2 = Math.hypot(v2.x, v2.y);
        const angleDeg = Math.acos(Math.max(-1, Math.min(1, dot / (mag1 * mag2)))) * 180 / Math.PI;
        const label = `${angleDeg.toFixed(1)}°`;
        setMeasurements(ms => [...ms, { points: pts, label, isAngle: true }]);
        setPending([]);
        return;
      }
      setPending(p => [...p, pt]);
      return;
    }
    const next = [...pending, pt];

    if (next.length < 2) { setPending(next); return; }

    const [p1, p2] = next;
    const px = dist(p1, p2);

    if (mode === 'calibrate') {
      setCalibPrompt({ px, p1, p2 });
      setCalibInput('');
      setPending([]);
      return;
    }

    if (mode === 'measure') {
      if (!unitsPerPx) { window.notify('Please calibrate first (click Calibrate, then click a line of known length).'); setPending([]); setMode(null); return; }
      const real = px * unitsPerPx;
      const label = `${real.toFixed(2)} ${unit}`;
      setMeasurements(ms => [...ms, { x1:p1.x, y1:p1.y, x2:p2.x, y2:p2.y, label }]);
      setPending([]);
      // stay in measure mode so they can take several measurements
      return;
    }
    if (mode === 'radius') {
      if (!unitsPerPx) { window.notify('Please calibrate first (click Calibrate, then click a line of known length).'); setPending([]); setMode(null); return; }
      const realRadius = px * unitsPerPx;
      const label = `R ${realRadius.toFixed(2)} ${unit}`;
      setMeasurements(ms => [...ms, { x1:p1.x, y1:p1.y, x2:p2.x, y2:p2.y, label, isRadius: true }]);
      setPending([]);
      return;
    }
    if (mode === 'diameter') {
      if (!unitsPerPx) { window.notify('Please calibrate first (click Calibrate, then click a line of known length).'); setPending([]); setMode(null); return; }
      const realDiameter = px * unitsPerPx;
      const label = `⌀ ${realDiameter.toFixed(2)} ${unit}`;
      setMeasurements(ms => [...ms, { x1:p1.x, y1:p1.y, x2:p2.x, y2:p2.y, label, isDiameter: true }]);
      setPending([]);
      return;
    }
  };

  return (
    <div ref={pageRootRef} style={{ height: '100vh', display: 'flex', flexDirection: 'column', background: '#525659', fontFamily: 'Arial, sans-serif' }}>
      
      {/* Toolbar */}
      <style jsx global>{`
        .viewer-toolbar button:not(:disabled):hover { background-color: rgba(255,255,255,0.3) !important; }
      `}</style>
      <div className="viewer-toolbar" style={{ background: '#3c3f41', padding: '8px 16px', display: 'flex', alignItems: 'center', gap: '12px', flexShrink: 0, borderBottom: '1px solid #222', position: 'relative' }}>
        <button onClick={() => { if (window.history.length > 1) router.back(); else if (projectId) router.push('/projects/' + projectId); else router.push('/projects'); }}
          style={{ background: 'none', border: 'none', color: '#ccc', cursor: 'pointer', fontSize: '20px', padding: '0 4px' }}>
          ←
        </button>
        <span style={{ color: '#fff', fontSize: '14px', fontWeight: 600, flex: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
          {title || 'Document Viewer'}
        </span>

        {/* Page controls */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <button onClick={() => setPage(p => Math.max(1, p - 1))} disabled={page <= 1}
            style={{ background: 'rgba(255,255,255,0.1)', border: 'none', color: '#fff', borderRadius: '4px', padding: '4px 10px', cursor: 'pointer', fontSize: '14px' }}>‹</button>
          <span style={{ color: '#ccc', fontSize: '13px', minWidth: '80px', textAlign: 'center' }}>
            {page} / {totalPages}
          </span>
          <button onClick={() => setPage(p => Math.min(totalPages, p + 1))} disabled={page >= totalPages}
            style={{ background: 'rgba(255,255,255,0.1)', border: 'none', color: '#fff', borderRadius: '4px', padding: '4px 10px', cursor: 'pointer', fontSize: '14px' }}>›</button>
        </div>

        {/* Zoom controls */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
          <button onClick={() => changeScale(scale - 0.25)}
            style={{ background: 'rgba(255,255,255,0.1)', border: 'none', color: '#fff', borderRadius: '4px', padding: '4px 10px', cursor: 'pointer', fontSize: '16px' }}>−</button>
          <span style={{ color: '#ccc', fontSize: '13px', minWidth: '48px', textAlign: 'center' }}>{Math.round(scale * 100)}%</span>
          <button onClick={() => changeScale(scale + 0.25)}
            style={{ background: 'rgba(255,255,255,0.1)', border: 'none', color: '#fff', borderRadius: '4px', padding: '4px 10px', cursor: 'pointer', fontSize: '16px' }}>+</button>
          <div ref={viewMenuRef} style={{ position: 'relative' }}>
            <button onClick={() => setOpenMenu(m => m === 'view' ? null : 'view')}
              style={{ background: openMenu === 'view' ? '#2563EB' : 'rgba(255,255,255,0.1)', border: 'none', color: '#fff', borderRadius: '4px', padding: '6px 10px', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '6px', fontSize: '12px' }}>
              <Expand size={16} /> View <span style={{ fontSize: '9px' }}>▾</span>
            </button>
            {openMenu === 'view' && (
              <div style={{ position: 'absolute', top: '110%', left: 0, background: '#2d2f31', border: '1px solid #555', borderRadius: '8px', boxShadow: '0 4px 16px rgba(0,0,0,0.5)', padding: '6px', zIndex: 20, minWidth: '190px' }}>
                {[
                  { icon: <Maximize2 size={16} />, label: 'Fit to Screen', onClick: fitToScreen },
                  { icon: <Expand size={16} />, label: 'Zoom Extents', onClick: fitToScreen },
                  { icon: <ScanSearch size={16} />, label: 'Zoom Window', onClick: () => { setMode(mode === 'zoomwindow' ? null : 'zoomwindow'); setPending([]); }, active: mode === 'zoomwindow' },
                  { icon: <RotateCcw size={16} />, label: 'Zoom Previous', onClick: zoomPrevious, disabled: scaleHistory.length === 0 },
                  { icon: <RotateCw size={16} />, label: 'Rotate Drawing', onClick: rotateDrawing },
                  { icon: isFullscreen ? <Minimize size={16} /> : <Maximize size={16} />, label: isFullscreen ? 'Exit Full Screen' : 'Full Screen', onClick: toggleFullscreen },
                ].map((item, i) => (
                  <button key={i} onClick={() => { if (!item.disabled) { item.onClick(); setOpenMenu(null); } }} disabled={item.disabled}
                    style={{ display: 'flex', alignItems: 'center', gap: '10px', width: '100%', textAlign: 'left', background: item.active ? '#F59E0B' : 'transparent', border: 'none', color: item.disabled ? '#666' : '#fff', padding: '8px 10px', borderRadius: '6px', cursor: item.disabled ? 'default' : 'pointer', fontSize: '13px', whiteSpace: 'nowrap' }}>
                    {item.icon} {item.label}
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Measurement tools */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '6px', borderLeft: '1px solid #555', paddingLeft: '12px' }}>
          <select value={unit} onChange={e => setUnit(e.target.value)}
            style={{ background: 'rgba(255,255,255,0.1)', color: '#fff', border: 'none', borderRadius: '4px', padding: '4px 6px', fontSize: '12px' }}>
            <option value="m">m</option>
            <option value="cm">cm</option>
            <option value="mm">mm</option>
          </select>
          <div ref={measureMenuRef} style={{ position: 'relative' }}>
            <button onClick={() => setOpenMenu(m => m === 'measure' ? null : 'measure')}
              style={{ background: openMenu === 'measure' || mode === 'calibrate' || mode === 'measure' || mode === 'radius' || mode === 'diameter' || mode === 'polyline' || mode === 'area' || mode === 'angle' ? '#2563EB' : 'rgba(255,255,255,0.1)', border: 'none', color: '#fff', borderRadius: '4px', padding: '6px 10px', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '6px', fontSize: '12px' }}>
              <Ruler size={16} /> Measure <span style={{ fontSize: '9px' }}>▾</span>
            </button>
            {openMenu === 'measure' && (
              <div style={{ position: 'absolute', top: '110%', left: 0, background: '#2d2f31', border: '1px solid #555', borderRadius: '8px', boxShadow: '0 4px 16px rgba(0,0,0,0.5)', padding: '6px', zIndex: 20, minWidth: '210px' }}>
                {[
                  { icon: <SlidersHorizontal size={16} />, label: 'Calibrate', modeKey: 'calibrate' },
                  { icon: <Ruler size={16} />, label: 'Distance', modeKey: 'measure' },
                  { icon: <Spline size={16} />, label: 'Polyline Distance', modeKey: 'polyline' },
                  { icon: <LassoSelect size={16} />, label: 'Area', modeKey: 'area' },
                  { icon: <CircleDot size={16} />, label: 'Radius', modeKey: 'radius' },
                  { icon: <Circle size={16} />, label: 'Diameter', modeKey: 'diameter' },
                  { icon: <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M4 20 L20 20 M4 20 L18 6"/><path d="M10 20 A6 6 0 0 1 12.5 15"/></svg>, label: 'Angle', modeKey: 'angle' },
                ].map((item, i) => (
                  <button key={i} onClick={() => { setMode(mode === item.modeKey ? null : item.modeKey); setPending([]); setOpenMenu(null); }}
                    style={{ display: 'flex', alignItems: 'center', gap: '10px', width: '100%', textAlign: 'left', background: mode === item.modeKey ? (item.modeKey === 'calibrate' ? '#F59E0B' : '#2563EB') : 'transparent', border: 'none', color: '#fff', padding: '8px 10px', borderRadius: '6px', cursor: 'pointer', fontSize: '13px', whiteSpace: 'nowrap' }}>
                    {item.icon} {item.label}
                  </button>
                ))}
              </div>
            )}
          </div>
          <button onClick={() => { setMeasurements([]); setPending([]); setMode(null); }}
            title="Clear all measurements"
            style={{ background: 'rgba(255,255,255,0.1)', border: 'none', color: '#fff', borderRadius: '4px', padding: '6px', cursor: 'pointer', display: 'flex' }}>
            <Eraser size={16} />
          </button>
          <div ref={markupMenuRef} style={{ position: 'relative' }}>
            <button onClick={() => setOpenMenu(m => m === 'markup' ? null : 'markup')}
              style={{ background: openMenu === 'markup' || (mode && mode.startsWith('markup-')) ? '#2563EB' : 'rgba(255,255,255,0.1)', border: 'none', color: '#fff', borderRadius: '4px', padding: '6px 10px', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '6px', fontSize: '12px' }}>
              <PenTool size={16} /> Markup <span style={{ fontSize: '9px' }}>▾</span>
            </button>
            {openMenu === 'markup' && (
              <div style={{ position: 'absolute', top: '110%', left: 0, background: '#2d2f31', border: '1px solid #555', borderRadius: '8px', boxShadow: '0 4px 16px rgba(0,0,0,0.5)', padding: '6px', zIndex: 20, minWidth: '190px' }}>
                {[
                  { icon: <Type size={16} />, label: 'Text', modeKey: 'markup-text' },
                  { icon: <ArrowUpRight size={16} />, label: 'Arrow', modeKey: 'markup-arrow' },
                  { icon: <Square size={16} />, label: 'Rectangle', modeKey: 'markup-rect' },
                  { icon: <Circle size={16} />, label: 'Circle', modeKey: 'markup-circle' },
                  { icon: <Pencil size={16} />, label: 'Freehand', modeKey: 'markup-freehand' },
                ].map((item, i) => (
                  <button key={i} onClick={() => { setMode(mode === item.modeKey ? null : item.modeKey); setPending([]); setOpenMenu(null); }}
                    style={{ display: 'flex', alignItems: 'center', gap: '10px', width: '100%', textAlign: 'left', background: mode === item.modeKey ? '#2563EB' : 'transparent', border: 'none', color: '#fff', padding: '8px 10px', borderRadius: '6px', cursor: 'pointer', fontSize: '13px', whiteSpace: 'nowrap' }}>
                    {item.icon} {item.label}
                  </button>
                ))}
                <div style={{ height: '1px', background: '#555', margin: '4px 0' }} />
                <button onClick={() => { undoMarkup(); setOpenMenu(null); }} disabled={markups.length === 0}
                  style={{ display: 'flex', alignItems: 'center', gap: '10px', width: '100%', textAlign: 'left', background: 'transparent', border: 'none', color: markups.length === 0 ? '#666' : '#fff', padding: '8px 10px', borderRadius: '6px', cursor: markups.length === 0 ? 'default' : 'pointer', fontSize: '13px', whiteSpace: 'nowrap' }}>
                  <Undo2 size={16} /> Undo
                </button>
                <button onClick={() => { redoMarkup(); setOpenMenu(null); }} disabled={markupRedoStack.length === 0}
                  style={{ display: 'flex', alignItems: 'center', gap: '10px', width: '100%', textAlign: 'left', background: 'transparent', border: 'none', color: markupRedoStack.length === 0 ? '#666' : '#fff', padding: '8px 10px', borderRadius: '6px', cursor: markupRedoStack.length === 0 ? 'default' : 'pointer', fontSize: '13px', whiteSpace: 'nowrap' }}>
                  <Redo2 size={16} /> Redo
                </button>
                <button onClick={() => { setMarkups([]); setMarkupRedoStack([]); setOpenMenu(null); }}
                  style={{ display: 'flex', alignItems: 'center', gap: '10px', width: '100%', textAlign: 'left', background: 'transparent', border: 'none', color: '#fff', padding: '8px 10px', borderRadius: '6px', cursor: 'pointer', fontSize: '13px', whiteSpace: 'nowrap' }}>
                  <Eraser size={16} /> Clear Markup
                </button>
              </div>
            )}
          </div>
          <button onClick={() => setSnapEnabled(s => !s)}
            title={snapEnabled ? 'Snap: ON (click to disable)' : 'Snap: OFF (click to enable)'}
            style={{ background: snapEnabled ? '#10B981' : 'rgba(255,255,255,0.1)', border: 'none', color: '#fff', borderRadius: '4px', padding: '6px', cursor: 'pointer', display: 'flex' }}>
            <Magnet size={16} />
          </button>
          <button onClick={() => { setMode(mode === 'observation' ? null : 'observation'); }}
            title="Observation: click on the drawing to create an observation pin"
            style={{ background: mode === 'observation' ? '#2563EB' : 'rgba(255,255,255,0.1)', border: 'none', color: '#fff', borderRadius: '4px', padding: '6px 10px', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '6px', fontSize: '12px' }}>
            <MapPin size={16} /> Observation
          </button>
          <span style={{ color: unitsPerPx ? '#10B981' : '#94A3B8', fontSize: '11px', whiteSpace: 'nowrap', fontFamily: 'monospace' }}>
            {unitsPerPx ? 'Scale set' : 'Not calibrated'}
          </span>
        </div>
        {mode === 'calibrate' && pending.length === 0 && (
          <div style={{ position: 'absolute', top: '52px', left: '50%', transform: 'translateX(-50%)', background: '#F59E0B', color: '#1E293B', fontSize: '13px', fontWeight: 600, padding: '8px 16px', borderRadius: '6px', boxShadow: '0 2px 8px rgba(0,0,0,0.3)', zIndex: 10, whiteSpace: 'nowrap' }}>
            Click two points on the drawing where you can see a number (like a measurement), then type in that number
          </div>
        )}
        <a href={url} download
          style={{ background: '#2563EB', color: '#fff', border: 'none', borderRadius: '6px', padding: '6px 14px', fontSize: '12px', fontWeight: 600, cursor: 'pointer', textDecoration: 'none' }}>
          Download
        </a>
      </div>

      {/* Calibration dialog */}
      {calibPrompt && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.5)', zIndex: 500, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          <div style={{ background: '#fff', borderRadius: '10px', padding: '24px', width: '380px', boxShadow: '0 10px 40px rgba(0,0,0,0.3)' }}>
            <div style={{ fontSize: '16px', fontWeight: 700, color: '#1E293B', marginBottom: '8px' }}>Set drawing scale</div>
            <div style={{ fontSize: '13px', color: '#64748B', marginBottom: '10px', lineHeight: 1.5 }}>
              You clicked a line on the drawing. Enter its real length as printed on the drawing (e.g. if the drawing labels it "250", enter 250).
            </div>
            <div style={{ display: 'flex', gap: '8px', alignItems: 'center', marginBottom: '18px' }}>
              <input autoFocus type="number" value={calibInput}
                onChange={e => setCalibInput(e.target.value)}
                onKeyDown={e => { if (e.key === 'Enter') applyCalibration(); if (e.key === 'Escape') setCalibPrompt(null); }}
                placeholder="e.g. 250"
                style={{ flex: 1, border: '1px solid #E2E8F0', borderRadius: '8px', padding: '10px 12px', fontSize: '14px', outline: 'none' }} />
              <span style={{ fontSize: '14px', fontWeight: 600, color: '#475569', minWidth: '30px' }}>{unit}</span>
            </div>
            <div style={{ display: 'flex', gap: '8px', justifyContent: 'flex-end' }}>
              <button onClick={() => { setCalibPrompt(null); setMode(null); }}
                style={{ padding: '9px 16px', border: '1px solid #E2E8F0', borderRadius: '8px', background: '#fff', color: '#475569', fontSize: '13px', cursor: 'pointer' }}>Cancel</button>
              <button onClick={applyCalibration}
                style={{ padding: '9px 20px', border: 'none', borderRadius: '8px', background: '#2563EB', color: '#fff', fontSize: '13px', fontWeight: 600, cursor: 'pointer' }}>Set scale</button>
            </div>
          </div>
        </div>
      )}

      {obsPanel && (
        <div style={{ position: 'fixed', top: 0, right: 0, bottom: 0, width: '320px', background: '#2d2f31', borderLeft: '1px solid #555', boxShadow: '-4px 0 16px rgba(0,0,0,0.4)', zIndex: 40, padding: '16px', overflowY: 'auto', color: '#fff' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px' }}>
            <h3 style={{ margin: 0, fontSize: '15px' }}>{obsPanel.id ? 'Edit Observation' : 'New Observation'}</h3>
            <button onClick={() => setObsPanel(null)} style={{ background: 'none', border: 'none', color: '#ccc', cursor: 'pointer' }}><X size={18} /></button>
          </div>
          {[
            { key: 'title', label: 'Title *', type: 'text' },
            { key: 'description', label: 'Description', type: 'textarea' },
            { key: 'trade', label: 'Trade', type: 'text' },
            { key: 'responsibleCompany', label: 'Responsible Company', type: 'text' },
            { key: 'apartment', label: 'Apartment', type: 'text' },
            { key: 'floor', label: 'Floor', type: 'text' },
            { key: 'category', label: 'Category', type: 'text' },
            { key: 'deadline', label: 'Deadline', type: 'date' },
          ].map(f => (
            <div key={f.key} style={{ marginBottom: '10px' }}>
              <label style={{ display: 'block', fontSize: '12px', color: '#aaa', marginBottom: '4px' }}>{f.label}</label>
              {f.type === 'textarea' ? (
                <textarea value={obsPanel[f.key]} onChange={e => setObsPanel(p => ({ ...p, [f.key]: e.target.value }))}
                  rows={3} style={{ width: '100%', background: '#1e1f21', color: '#fff', border: '1px solid #555', borderRadius: '4px', padding: '6px', fontSize: '13px', boxSizing: 'border-box' }} />
              ) : (
                <input type={f.type} value={obsPanel[f.key]} onChange={e => setObsPanel(p => ({ ...p, [f.key]: e.target.value }))}
                  style={{ width: '100%', background: '#1e1f21', color: '#fff', border: '1px solid #555', borderRadius: '4px', padding: '6px', fontSize: '13px', boxSizing: 'border-box' }} />
              )}
            </div>
          ))}
          <div style={{ marginBottom: '10px' }}>
            <label style={{ display: 'block', fontSize: '12px', color: '#aaa', marginBottom: '4px' }}>Priority</label>
            <select value={obsPanel.priority} onChange={e => setObsPanel(p => ({ ...p, priority: e.target.value }))}
              style={{ width: '100%', background: '#1e1f21', color: '#fff', border: '1px solid #555', borderRadius: '4px', padding: '6px', fontSize: '13px' }}>
              <option value="LOW">Low</option>
              <option value="MEDIUM">Medium</option>
              <option value="HIGH">High</option>
              <option value="CRITICAL">Critical</option>
            </select>
          </div>
          <div style={{ marginBottom: '16px' }}>
            <label style={{ display: 'block', fontSize: '12px', color: '#aaa', marginBottom: '4px' }}>Status</label>
            <select value={obsPanel.status} onChange={e => setObsPanel(p => ({ ...p, status: e.target.value }))}
              style={{ width: '100%', background: '#1e1f21', color: '#fff', border: '1px solid #555', borderRadius: '4px', padding: '6px', fontSize: '13px' }}>
              <option value="OPEN">Open</option>
              <option value="IN_PROGRESS">In Progress</option>
              <option value="RESOLVED">Resolved</option>
              <option value="CLOSED">Closed</option>
            </select>
          </div>
          <div style={{ display: 'flex', gap: '8px' }}>
            {obsPanel.id && (
              <button onClick={deleteObservation} style={{ padding: '9px 12px', border: '1px solid #EF4444', borderRadius: '6px', background: 'transparent', color: '#EF4444', fontSize: '13px', cursor: 'pointer' }}>Delete</button>
            )}
            <button onClick={() => { setObsPanel(null); setActiveObsId(null); }} style={{ flex: 1, padding: '9px', border: '1px solid #555', borderRadius: '6px', background: 'transparent', color: '#fff', fontSize: '13px', cursor: 'pointer' }}>Cancel</button>
            <button onClick={saveObservation} style={{ flex: 1, padding: '9px', border: 'none', borderRadius: '6px', background: '#2563EB', color: '#fff', fontSize: '13px', fontWeight: 600, cursor: 'pointer' }}>Save</button>
          </div>
        </div>
      )}

      {/* PDF Canvas */}
      <div ref={containerRef} onScroll={updateMiniMapViewport} style={{ flex: 1, overflow: 'auto', display: 'flex', justifyContent: 'center', alignItems: 'flex-start', padding: '24px', position: 'relative' }}>
        {loading && (
          <div style={{ color: '#ccc', fontSize: '14px', marginTop: '40px' }}>Loading document...</div>
        )}
        <div style={{ position: 'relative', display: loading ? 'none' : 'block', boxShadow: '0 4px 24px rgba(0,0,0,0.5)' }}>
          <canvas ref={canvasRef} style={{ display: 'block' }} />
          <canvas ref={overlayRef} onClick={handleOverlayClick} onDoubleClick={() => { finishPolyline(); finishArea(); }} onMouseMove={handleOverlayMouseMove} onMouseLeave={handleOverlayMouseLeave} onMouseDown={handleOverlayMouseDown} onMouseUp={handleOverlayMouseUp}
            style={{ position: 'absolute', top: 0, left: 0, cursor: isPanning ? 'grabbing' : (snapHover ? 'pointer' : (mode ? 'crosshair' : 'grab')), pointerEvents: 'auto' }} />
          {cursorPos && (
            <div style={{ position: 'absolute', bottom: '8px', left: '8px', background: 'rgba(0,0,0,0.7)', color: '#10B981', fontSize: '11px', fontFamily: 'monospace', padding: '4px 8px', borderRadius: '4px', pointerEvents: 'none' }}>
              X: {unitsPerPx ? (cursorPos.x * unitsPerPx).toFixed(2) : cursorPos.x.toFixed(1)}{unitsPerPx ? ` ${unit}` : 'px'}
              {'  '}
              Y: {unitsPerPx ? (cursorPos.y * unitsPerPx).toFixed(2) : cursorPos.y.toFixed(1)}{unitsPerPx ? ` ${unit}` : 'px'}
              {'  '}
              Scale: {Math.round(scale * 100)}%
            </div>
          )}
        </div>
      </div>
      {!loading && (
        <div style={{ position: 'fixed', bottom: '16px', right: '16px', zIndex: 50, background: '#2a2a2a', border: '1px solid #555', borderRadius: '4px', padding: '4px', boxShadow: '0 2px 8px rgba(0,0,0,0.4)' }}>
          <div style={{ position: 'relative', width: '150px', height: '110px' }}>
            <canvas ref={miniMapRef} onClick={handleMiniMapClick} style={{ display: 'block', cursor: 'pointer', width: '150px', height: '110px' }} />
            <div style={{ position: 'absolute', border: '2px solid #EF4444', background: 'rgba(239,68,68,0.15)', pointerEvents: 'none', left: viewportRect.left, top: viewportRect.top, width: viewportRect.width, height: viewportRect.height }} />
          </div>
        </div>
      )}
    </div>
  );
}