import { useCallback, useEffect, useRef, useState } from "react";
import * as dicomParser from "dicom-parser";

interface DicomPixels {
  width: number;
  height: number;
  min: number;
  max: number;
  values: Uint16Array | Int16Array | Uint8Array;
}

interface ViewerState {
  zoom: number;
  tx: number;
  ty: number;
  level: number;
  windowWidth: number;
  invert: boolean;
}

const initialState: ViewerState = {
  zoom: 1,
  tx: 0,
  ty: 0,
  level: 0,
  windowWidth: 1,
  invert: false,
};

function parseDicom(buffer: ArrayBuffer): DicomPixels {
  const ds = dicomParser.parseDicom(new Uint8Array(buffer));
  const width = ds.uint16("x00280011");
  const height = ds.uint16("x00280010");
  const bitsAllocated = ds.uint16("x00280100") ?? 16;
  const signed = ds.uint16("x00280103") === 1;
  const pixelElement = ds.elements["x7fe00010"];
  if (!width || !height || !pixelElement) throw new Error("Pixel data DICOM indisponível");

  const offset = pixelElement.dataOffset;
  const length = pixelElement.length;
  const view = new DataView(ds.byteArray.buffer, ds.byteArray.byteOffset + offset, length);
  let values: DicomPixels["values"];

  if (bitsAllocated === 8) {
    values = new Uint8Array(length);
    for (let i = 0; i < length; i += 1) values[i] = view.getUint8(i);
  } else if (signed) {
    values = new Int16Array(length / 2);
    for (let i = 0; i < values.length; i += 1) values[i] = view.getInt16(i * 2, true);
  } else {
    values = new Uint16Array(length / 2);
    for (let i = 0; i < values.length; i += 1) values[i] = view.getUint16(i * 2, true);
  }

  let min = Number.POSITIVE_INFINITY;
  let max = Number.NEGATIVE_INFINITY;
  for (const value of values) {
    if (value < min) min = value;
    if (value > max) max = value;
  }
  if (!Number.isFinite(min) || !Number.isFinite(max)) [min, max] = [0, 4095];
  if (max - min < 1) max = min + 1;
  return { width, height, min, max, values };
}

export function DicomViewer({ buffer, fallbackUrl }: { buffer: ArrayBuffer | null; fallbackUrl?: string }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const pixelsRef = useRef<DicomPixels | null>(null);
  const dragRef = useRef<{ x: number; y: number; tx: number; ty: number } | null>(null);
  // Lei 25/26: gestos touch — pan com 1 dedo, pinch com 2, double-tap para zoom.
  const pointersRef = useRef(new Map<number, { x: number; y: number }>());
  const pinchRef = useRef<{ distance: number; zoom: number } | null>(null);
  const lastTapRef = useRef<{ time: number; x: number; y: number } | null>(null);
  const [state, setState] = useState<ViewerState>(initialState);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const pointerDistance = () => {
    const pts = [...pointersRef.current.values()];
    if (pts.length < 2) return 0;
    return Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
  };

  function handlePointerDown(event: React.PointerEvent<HTMLCanvasElement>) {
    event.currentTarget.setPointerCapture(event.pointerId);
    pointersRef.current.set(event.pointerId, { x: event.clientX, y: event.clientY });
    if (pointersRef.current.size === 2) {
      dragRef.current = null;
      pinchRef.current = { distance: pointerDistance(), zoom: state.zoom };
    } else {
      dragRef.current = { x: event.clientX, y: event.clientY, tx: state.tx, ty: state.ty };
    }
  }

  function handlePointerMove(event: React.PointerEvent<HTMLCanvasElement>) {
    if (!pointersRef.current.has(event.pointerId)) return;
    pointersRef.current.set(event.pointerId, { x: event.clientX, y: event.clientY });
    const pinch = pinchRef.current;
    if (pinch && pointersRef.current.size === 2) {
      const distance = pointerDistance();
      if (distance > 0 && pinch.distance > 0) {
        update({ zoom: Math.max(0.25, Math.min(8, pinch.zoom * (distance / pinch.distance))) });
      }
      return;
    }
    const drag = dragRef.current;
    if (!drag) return;
    update({ tx: drag.tx + (event.clientX - drag.x), ty: drag.ty + (event.clientY - drag.y) });
  }

  function handlePointerUp(event: React.PointerEvent<HTMLCanvasElement>) {
    const wasSingle = pointersRef.current.size === 1;
    const now = Date.now();
    const last = lastTapRef.current;
    pointersRef.current.delete(event.pointerId);
    if (pointersRef.current.size < 2) pinchRef.current = null;
    dragRef.current = null;
    // Double-tap alterna entre zoom 1x e 2.5x
    if (wasSingle && last && now - last.time < 300 && Math.hypot(event.clientX - last.x, event.clientY - last.y) < 24) {
      update({ zoom: state.zoom > 1.5 ? 1 : 2.5, tx: 0, ty: 0 });
      lastTapRef.current = null;
    } else if (wasSingle) {
      lastTapRef.current = { time: now, x: event.clientX, y: event.clientY };
    }
  }

  const render = useCallback(() => {
    const canvas = canvasRef.current;
    const pixels = pixelsRef.current;
    if (!canvas || !pixels) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const offscreen = document.createElement("canvas");
    offscreen.width = pixels.width;
    offscreen.height = pixels.height;
    const offCtx = offscreen.getContext("2d");
    if (!offCtx) return;
    const image = offCtx.createImageData(pixels.width, pixels.height);
    const range = Math.max(1, state.windowWidth);
    for (let i = 0; i < pixels.values.length; i += 1) {
      let normalized = (pixels.values[i] - state.level) / range + 0.5;
      normalized = Math.max(0, Math.min(1, normalized));
      let gray = Math.round(normalized * 255);
      if (state.invert) gray = 255 - gray;
      const pixelIndex = i * 4;
      image.data[pixelIndex] = gray;
      image.data[pixelIndex + 1] = gray;
      image.data[pixelIndex + 2] = gray;
      image.data[pixelIndex + 3] = 255;
    }
    offCtx.putImageData(image, 0, 0);

    ctx.fillStyle = "#0f172a";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    const fit = Math.min(canvas.width / pixels.width, canvas.height / pixels.height, 1);
    ctx.save();
    ctx.translate(canvas.width / 2 + state.tx, canvas.height / 2 + state.ty);
    ctx.scale(fit * state.zoom, fit * state.zoom);
    ctx.translate(-pixels.width / 2, -pixels.height / 2);
    ctx.imageSmoothingEnabled = true;
    ctx.drawImage(offscreen, 0, 0);
    ctx.restore();
  }, [state]);

  useEffect(() => {
    if (!buffer) return;
    try {
      const parsed = parseDicom(buffer);
      pixelsRef.current = parsed;
      setState((current) => ({
        ...current,
        level: (parsed.min + parsed.max) / 2,
        windowWidth: parsed.max - parsed.min,
      }));
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Não foi possível abrir o DICOM.");
    } finally {
      setLoading(false);
    }
  }, [buffer]);

  useEffect(() => {
    render();
  }, [render]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const onWheel = (event: WheelEvent) => {
      event.preventDefault();
      setState((current) => ({
        ...current,
        zoom: Math.max(0.25, Math.min(8, current.zoom * (event.deltaY < 0 ? 1.08 : 0.92))),
      }));
    };
    canvas.addEventListener("wheel", onWheel, { passive: false });
    return () => canvas.removeEventListener("wheel", onWheel);
  }, []);

  function update(patch: Partial<ViewerState>) {
    setState((current) => ({ ...current, ...patch }));
  }

  function reset() {
    const pixels = pixelsRef.current;
    setState({
      ...initialState,
      level: pixels ? (pixels.min + pixels.max) / 2 : 0,
      windowWidth: pixels ? pixels.max - pixels.min : 1,
    });
  }

  return (
    <div className="space-y-2">
      {/* Controles com alvo de 44px, agrupados por função (leis 2, 4, 26, 30) */}
      <div className="flex flex-wrap gap-2" role="toolbar" aria-label="Controles do visualizador DICOM">
        <div className="flex gap-1" role="group" aria-label="Zoom">
          <button type="button" className="btn-secondary min-h-[44px] px-3 text-sm" aria-label="Aumentar zoom" onClick={() => update({ zoom: state.zoom * 1.2 })}>Zoom +</button>
          <button type="button" className="btn-secondary min-h-[44px] px-3 text-sm" aria-label="Diminuir zoom" onClick={() => update({ zoom: state.zoom / 1.2 })}>Zoom −</button>
        </div>
        <div className="flex gap-1" role="group" aria-label="Janela de contraste">
          <button type="button" className="btn-secondary min-h-[44px] px-3 text-sm" aria-label="Aumentar largura da janela" onClick={() => update({ windowWidth: state.windowWidth * 1.25 })}>Largura +</button>
          <button type="button" className="btn-secondary min-h-[44px] px-3 text-sm" aria-label="Diminuir largura da janela" onClick={() => update({ windowWidth: Math.max(1, state.windowWidth / 1.25) })}>Largura −</button>
        </div>
        <div className="flex gap-1" role="group" aria-label="Nível de brilho">
          <button type="button" className="btn-secondary min-h-[44px] px-3 text-sm" aria-label="Aumentar nível" onClick={() => update({ level: state.level + state.windowWidth / 8 })}>Nível +</button>
          <button type="button" className="btn-secondary min-h-[44px] px-3 text-sm" aria-label="Diminuir nível" onClick={() => update({ level: state.level - state.windowWidth / 8 })}>Nível −</button>
        </div>
        <button type="button" className="btn-secondary min-h-[44px] px-3 text-sm" aria-pressed={state.invert} onClick={() => update({ invert: !state.invert })}>{state.invert ? "Ativar positivo" : "Negativar"}</button>
        <button type="button" className="btn-secondary min-h-[44px] px-3 text-sm" aria-label="Redefinir visualização" onClick={reset}>Reset</button>
      </div>
      {loading && <p className="text-sm text-slate-500">Carregando DICOM...</p>}
      {error && (
        <div className="rounded border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800">
          Visualizador simplificado não pôde interpretar este arquivo. O original .dcm permanece armazenado para homologação.
          {fallbackUrl && (
            <a className="ml-2 underline" href={fallbackUrl} target="_blank" rel="noreferrer">Baixar original</a>
          )}
        </div>
      )}
      {!loading && !error && (
        <canvas
          ref={canvasRef}
          width={640}
          height={420}
          aria-label="Imagem DICOM do exame"
          className="h-[52svh] max-h-[520px] w-full touch-none cursor-grab rounded bg-slate-900 active:cursor-grabbing"
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
        />
      )}
      <p className="text-xs text-slate-500">Arraste com 1 dedo para mover; pinça com 2 dedos para zoom; toque duplo alterna o zoom. No computador, use a roda do mouse para zoom.</p>
    </div>
  );
}
