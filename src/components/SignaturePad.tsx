import React, { useEffect, useRef, useState } from 'react';
import { Eraser, PenTool } from 'lucide-react';
import { AppLanguage, BLUEPRINT_LIMITS } from '../types';

interface SignaturePadProps {
  value: string;
  onChange: (dataUrl: string) => void;
  lang: AppLanguage;
  height?: number;
}

export const SignaturePad: React.FC<SignaturePadProps> = ({
  value,
  onChange,
  lang,
  height = 176,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const isDrawingRef = useRef(false);
  const hasStrokeRef = useRef(Boolean(value));
  const lastPointRef = useRef<{ x: number; y: number } | null>(null);
  const [hasInk, setHasInk] = useState(Boolean(value));

  // Initialize and scale canvas to match container width cleanly
  useEffect(() => {
    const canvas = canvasRef.current;
    const container = containerRef.current;
    if (!canvas || !container) return;

    const initCanvas = () => {
      const rect = container.getBoundingClientRect();
      const cssWidth = Math.max(260, Math.floor(rect.width));
      const dpr = Math.min(2, window.devicePixelRatio || 1);

      canvas.width = Math.floor(cssWidth * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = `${cssWidth}px`;
      canvas.style.height = `${height}px`;

      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, cssWidth, height);

      if (value) {
        const img = new Image();
        img.onload = () => {
          ctx.drawImage(img, 0, 0, cssWidth, height);
          hasStrokeRef.current = true;
          setHasInk(true);
        };
        img.src = value;
      } else {
        hasStrokeRef.current = false;
        setHasInk(false);
      }
    };

    initCanvas();
  }, [height, value]);

  const getLocalPoint = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return { x: 0, y: 0 };
    const rect = canvas.getBoundingClientRect();
    return {
      x: e.clientX - rect.left,
      y: e.clientY - rect.top,
    };
  };

  const exportSignature = () => {
    const canvas = canvasRef.current;
    if (!canvas || !hasStrokeRef.current) {
      onChange('');
      return;
    }
    let dataUrl = canvas.toDataURL('image/png');
    if (dataUrl.length > BLUEPRINT_LIMITS.SIGNATURE_DATA_URL_MAX - 5000) {
      dataUrl = canvas.toDataURL('image/jpeg', 0.72);
    }
    if (dataUrl.length <= BLUEPRINT_LIMITS.SIGNATURE_DATA_URL_MAX) {
      onChange(dataUrl);
    }
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    e.preventDefault();
    const canvas = canvasRef.current;
    if (!canvas) return;
    canvas.setPointerCapture(e.pointerId);
    const pt = getLocalPoint(e);
    isDrawingRef.current = true;
    lastPointRef.current = pt;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.arc(pt.x, pt.y, 1.3, 0, Math.PI * 2);
    ctx.fill();

    if (!hasStrokeRef.current) {
      hasStrokeRef.current = true;
      setHasInk(true);
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!isDrawingRef.current) return;
    e.preventDefault();
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    const prev = lastPointRef.current;
    if (!canvas || !ctx || !prev) return;

    const pt = getLocalPoint(e);
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 2.5;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(prev.x, prev.y);
    ctx.lineTo(pt.x, pt.y);
    ctx.stroke();

    lastPointRef.current = pt;
  };

  const handlePointerEnd = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!isDrawingRef.current) return;
    e.preventDefault();
    isDrawingRef.current = false;
    lastPointRef.current = null;
    try {
      canvasRef.current?.releasePointerCapture(e.pointerId);
    } catch {
      // Ignore if pointer capture already released
    }
    exportSignature();
  };

  const handleClear = () => {
    const canvas = canvasRef.current;
    const container = containerRef.current;
    if (!canvas || !container) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const rect = container.getBoundingClientRect();
    const cssWidth = Math.max(260, Math.floor(rect.width));
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, cssWidth, height);
    hasStrokeRef.current = false;
    setHasInk(false);
    onChange('');
  };

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600">
          <PenTool className="w-3.5 h-3.5 text-[#1e3a5f]" />
          {lang === 'hi'
            ? 'अंगुली या माउस से नीचे बॉक्स में हस्ताक्षर करें'
            : 'Sign inside the box with finger, stylus, or mouse'}
        </span>
        <button
          type="button"
          onClick={handleClear}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 min-h-[36px] text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors cursor-pointer"
        >
          <Eraser className="w-3.5 h-3.5" />
          {lang === 'hi' ? 'साफ़ करें' : 'Clear'}
        </button>
      </div>

      <div
        ref={containerRef}
        className="relative w-full rounded-xl border-2 border-dashed border-slate-300 bg-white overflow-hidden"
      >
        <canvas
          ref={canvasRef}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerEnd}
          onPointerCancel={handlePointerEnd}
          className="block touch-signature-canvas cursor-crosshair"
        />
        {!hasInk && (
          <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-slate-400">
            <span className="text-sm font-medium">
              {lang === 'hi' ? 'यहाँ हस्ताक्षर करें' : 'Sign Here'}
            </span>
            <span className="text-[11px] mt-0.5">
              {lang === 'hi' ? 'टच स्क्रीन सपोर्ट उपलब्ध' : 'Touchscreen ready'}
            </span>
          </div>
        )}
        <div className="pointer-events-none absolute left-4 right-4 bottom-5 border-b border-slate-200" />
      </div>
    </div>
  );
};
