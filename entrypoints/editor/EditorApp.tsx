import { confirmAttachments } from '@/lib/limits';
import { checkedJSON, explainLimit, ReportLimit } from '@/lib/exportCheck';
import { ProjectQuestions } from '@/components/ProjectQuestions';
import { withAnswers, type Answer } from '@/lib/questions';
import { exportDescription } from '@/lib/reportTemplate';
import { ImagePair } from '@/components/ImagePair';
import { packageReport, type ReportPackage } from '@/lib/package';
import { checkedRecipient } from '@/lib/recipient';
import { ReportFields } from '@/components/ReportFields';
import { fieldKeys, reportAnswers, type Answers } from '@/lib/reportFields';
import { cleanImage } from '@/lib/imageImport';
import { useReportGuard } from '@/lib/reportGuard';
import { Review } from '@/components/Review';
import { privacyKeys, projectPrivacy, reviewed, type Exclusions } from '@/lib/reportContext';
import { Attachments } from '@/components/Attachments';
import { alignBounds, alignments, groupBounds, groupOffsets, markerOffsets, type Bounds } from '@/lib/annotations/alignment';
import { ReportDescription } from '@/components/ReportDescription';
import { recipientFingerprint, resolveProfile, reporterFor } from '@/lib/profiles';
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import type { Annotation, Point, Tool } from '@/lib/annotations/model';
import { nextStepNumber } from '@/lib/annotations/model';
import { NOTE_PAPER } from '@/lib/annotations/note';
import { drawRedactions, exportNotes, notePlacement, renderScene, stampTimestamp, textLayout } from '@/lib/annotations/render';
import { DEFAULT_STYLE, readStyle } from '@/lib/annotations/style';
import { AnnotationControls } from '@/components/AnnotationControls';
import type { CaptureRecord } from '@/lib/captureStore';
import { getCapture, changeDraft, DraftConflict, releaseEditor, releaseCapture } from '@/lib/captureStore';
import { buildBaseName, buildDownloadPath, companionFilename, screenshotFilename } from '@/lib/filenames';
import { AppVersion } from '@/components/AppVersion';
import { FeedbackFooter } from '@/components/FeedbackFooter';
import { useT } from '@/lib/i18n';
import { manualMail } from '@/lib/mailFallback';
import { mailSummary, buildMailtoUrl, buildReportBody } from '@/lib/mailto';
import { buildMarkdownReport } from '@/lib/markdownReport';
import { copyPng, copyText } from '@/lib/clipboard';
import { collectEnvironment, extensionVersion } from '@/lib/metadata';
import { filterReportContext, omitUrlDetails } from '@/lib/reportContext';
import { available, saveBlob, saveJson, type SavedFile } from '@/lib/save';
import { addHistoryEntry, loadSettings, newId } from '@/lib/storage';
import type { ProjectProfile, ReportMetadata, Settings } from '@/lib/types';

function projectContext(settings: Settings, project: ProjectProfile) {
  return JSON.stringify([reporterFor(settings.reporter, project)?.customerNo ?? '',
    fieldKeys.filter(key => project.reportFields?.includes(key)), ...(project.questions ? [project.questions] : [])]);
}

const TOOLS: Tool[] = ['select', 'pen', 'rect', 'ellipse', 'arrow', 'text', 'note', 'step', 'redact', 'pixelate', 'crop'];

/** Classic mouse-pointer arrow — clearer than an abstract glyph for "Select". */
const CursorIcon = () => (
  <svg width="13" height="13" viewBox="0 0 16 16" style="vertical-align: -1px;" aria-hidden="true">
    <path
      d="M3 0.8 L3 14.2 L6.4 11.2 L8.4 15.8 L10.6 14.8 L8.6 10.3 L13.2 10.3 Z"
      fill="currentColor"
      stroke="currentColor"
      stroke-width="0.5"
      stroke-linejoin="round"
    />
  </svg>
);

const TOOL_ICONS: Record<Tool, string> = {
  select: '',
  pen: '✏',
  rect: '▭',
  ellipse: '◯',
  arrow: '↗',
  text: 'T',
  note: '🗒',
  step: '➊',
  redact: '⬛',
  pixelate: '▩',
  crop: '⧉',
};

interface Sheet {
  bases: HTMLCanvasElement[];
  index: number;
  layers: Annotation[];
  undo: HistorySnapshot[];
  redo: HistorySnapshot[];
}

async function loadSheet(blob: Blob, layers: Annotation[] = []): Promise<Sheet> {
  const bitmap = await createImageBitmap(blob);
  const canvas = document.createElement('canvas');
  canvas.width = bitmap.width;
  canvas.height = bitmap.height;
  canvas.getContext('2d')!.drawImage(bitmap, 0, 0);
  bitmap.close();
  return { bases: [canvas], index: 0, layers, undo: [], redo: [] };
}

function sheetBlob(sheet: Sheet) {
  return new Promise<Blob>((resolve, reject) => sheet.bases[sheet.index].toBlob(
    b => b ? resolve(b) : reject(new Error('PNG')), 'image/png'));
}

interface ScreenshotExport {
  notesHidden: boolean;
  partial?: string;
  second?: Blob;
  base: string;
  blob: Blob;
  thumbnail: string;
  meta: ReportMetadata;
}

interface HistorySnapshot {
  annotations: Annotation[];
  baseIndex: number;
}

export function EditorApp() {
  const { t } = useT();
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [record, setRecord] = useState<CaptureRecord | null>(null);
  const [tool, setTool] = useState<Tool>('pen');
  const [style, setStyle] = useState(DEFAULT_STYLE);
  const { color, width: size, font, outline } = style;
  const [responses, setResponses] = useState<Answer[]>([]);
  const [answers, setAnswers] = useState<Answers>({});
  const [description, setDescription] = useState('');
  const [settings, setSettings] = useState<Settings | null>(null);
  const [profile, setProfile] = useState<ProjectProfile | null>(null);
  const [omit, setOmit] = useState<Exclusions>({});
  const [savedFiles, setSavedFiles] = useState<SavedFile[] | null>(null);
  const [omitDetails, setOmitDetails] = useState(false);
  const [busy, setBusy] = useState(false);
  const [preview, setPreview] = useState<ScreenshotExport | null>(null);
  const [savedPng, setSavedPng] = useState<Blob | null>(null);
  const [imageStatus, setImageStatus] = useState('');
  const [retention, setRetention] = useState(1);
  const [conflict, setConflict] = useState(false);
  const [label, setLabel] = useState('');
  const [draftStatus, setDraftStatus] = useState('');
  const [choose, setChoose] = useState(false);
  const [missing, setMissing] = useState(false);
  const [discardError, setDiscardError] = useState(false);
  const [saveError, setSaveError] = useState('');
  const pending = useRef<{
    archive?: ReportPackage; complete?: boolean; key: string; prepared: ScreenshotExport; image?: SavedFile; second?: SavedFile; json?: SavedFile; id: string;
  } | null>(null);
  const [previewError, setPreviewError] = useState(false);
  const [copied, setCopied] = useState(false);
  /** Set only when the clipboard refused the write — holds the text to copy by hand. */
  const [copyFallback, setCopyFallback] = useState<string | null>(null);
  const [cropRect, setCropRect] = useState<{ x: number; y: number; w: number; h: number } | null>(null);
  const [guides, setGuides] = useState(false);
  const drag = useRef<{
    items: Annotation[];
    bounds: Bounds;
    targets: Bounds[];
    last: Point;
    applied: Point;
    moved: boolean;
  } | null>(null);
  const [selected, setSelected] = useState<string[]>([]);
  const [textInput, setTextInput] = useState<{
    x: number;
    y: number;
    initial?: string;
    screenX: number;
    screenY: number;
    mode: 'text' | 'note';
  } | null>(null);
  const [, forceRender] = useState(0);

  // Mutable editor state kept in refs (canvas drawing happens outside React).
  const bases = useRef<HTMLCanvasElement[]>([]);
  const baseIndex = useRef(0);
  const annotations = useRef<Annotation[]>([]);
  const selection = annotations.current.filter(a => selected.includes(a.id));
  const markers = selection.length >= 3 && selection.every(a => a.kind === 'step') ? selection : [];
  const undoStack = useRef<HistorySnapshot[]>([]);
  const redoStack = useRef<HistorySnapshot[]>([]);
  const drawing = useRef<Annotation | null>(null);
  const dragStart = useRef<Point | null>(null);
  // Anchor of the open text box. Chrome fires `blur` on the textarea while it is
  // being removed from the DOM, so Enter/Escape and the blur handler can both
  // reach commitText(); `textInput` state clears too late to stop the second
  // one. This ref is cleared synchronously and is the single commit gate.
  const textAnchor = useRef<(Point & { mode: 'text' | 'note'; editId?: string }) | null>(null);
  const [other, setOther] = useState<Sheet>();
  const viewport = useRef<HTMLDivElement>(null);
  const [zoom, setZoom] = useState(0);
  const [pan, setPan] = useState(false);
  const views = useRef(new WeakMap<HTMLCanvasElement[], { scale: number; x: number; y: number }>());
  const panStart = useRef<Point | null>(null);
  const [editingSecond, setEditingSecond] = useState(false);
  const [reversed, setReversed] = useState(false);
  const [captions, setCaptions] = useState(['', '']);
  const [replaced, setReplaced] = useState(false);
  const [imageError, setImageError] = useState(false);
  const current = (): Sheet => ({ bases: bases.current, index: baseIndex.current,
    layers: annotations.current, undo: undoStack.current, redo: redoStack.current });
  const first = () => editingSecond ? other! : current();
  const second = () => editingSecond ? current() : other;
  function activate(sheet: Sheet) {
    const area = viewport.current!;
    views.current.set(bases.current, { scale: zoom, x: area.scrollLeft, y: area.scrollTop });
    const view = views.current.get(sheet.bases);
    setZoom(view?.scale ?? 0);
    requestAnimationFrame(() => area.scrollTo(view?.x ?? 0, view?.y ?? 0));
    bases.current = sheet.bases;
    annotations.current = sheet.layers;
    baseIndex.current = sheet.index;
    undoStack.current = sheet.undo;
    redoStack.current = sheet.redo;
    setSelected([]);
    setTool('select');
  }
  async function addImage(file: File) {
    setBusy(true);
    setImageError(false);
    try {
      const sheet = await loadSheet(await cleanImage(file));
      setOther(current());
      setEditingSecond(true);
      activate(sheet);
      invalidateExport();
    } catch { setImageError(true); }
    finally { setBusy(false); }
  }
  function removeImage() {
    if (!other || !record || !confirm(t('pair.confirm'))) return;
    if (!editingSecond) {
      activate(other);
      setReplaced(true);
      setRecord({ ...record, frame: undefined, partial: undefined, mode: 'import', pageTitle: '', pageUrl: '', clickPath: [], consoleErrors: [],
        devicePixelRatio: 1, regionOrigin: undefined });
    }
    setOther(undefined);
    setEditingSecond(false);
    setReversed(false);
    setCaptions(['', '']);
    invalidateExport();
  }
  const revision = () => JSON.stringify([description, first().index, first().layers,
    other ? [second()!.index, second()!.layers, captions, reversed] : null, record?.mode,
    omitDetails, !!omit.page, !!omit.errors, !!omit.clicks, !!omit.reporter, reportAnswers(profile?.reportFields, answers), replaced, responses]);
  const defaults = projectPrivacy(profile?.privacy, record?.frame ? { reporter: true } : {});
  const activePrivacy = privacyKeys.filter(key => key === 'details' ? omitDetails : omit[key]);
  const guard = useReportGuard((baseline) => !!record && (label.trim() !== (record.draft?.label ?? '') || !!cropRect || !!textAnchor.current ||
    revision() !== (baseline ?? JSON.stringify([record?.frame ? record.frame.caption : profile?.descriptionTemplate || '', 0, [], null, record?.mode,
      defaults.omitDetails, !!defaults.omit.page, !!defaults.omit.errors, !!defaults.omit.clicks, !!defaults.omit.reporter, null, false, []]))));
  const textAreaRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    const id = new URLSearchParams(location.search).get('id');
    if (!id) {
      setMissing(true);
      return;
    }
    void (async () => {
      const rec = await getCapture(id);
      if (!rec || (rec.draft && rec.draft.until <= Date.now())) {
        setMissing(true);
        return;
      }
      // Duplicated and restored editors may not have a session entry yet.
      const tab = await chrome.tabs.getCurrent();
      if (tab?.id !== undefined) {
        await chrome.storage.session.set({ [`editorCapture:${tab.id}`]: id }).catch(console.error);
      }
      const s = await loadSettings();
      setSettings(s);
      const p = resolveProfile(s, rec.profileId);
      const privacy = projectPrivacy(p.privacy, rec.draft?.omit, rec.draft?.omitDetails);
      setOmit(privacy.omit);
      setOmitDetails(privacy.omitDetails);
      if (rec.frame && !rec.draft) {
        setChoose(true);
        setOmit({ ...privacy.omit, reporter: true });
      } else if (rec.draft && (rec.profileId !== p.id || rec.draft.projectContext !== projectContext(s, p) ||
           rec.draft.fingerprint !== await recipientFingerprint(p))) {
        setChoose(true);
      } else setProfile(p);
      setStyle(readStyle(p.annotationStyle) ?? DEFAULT_STYLE);
      if (rec.frame) setDescription(rec.frame.caption);
      else if (p.descriptionTemplate) setDescription(p.descriptionTemplate);

      const bitmap = await createImageBitmap(rec.blob);
      const base = document.createElement('canvas');
      base.width = bitmap.width;
      base.height = bitmap.height;
      base.getContext('2d')!.drawImage(bitmap, 0, 0);
      bitmap.close();
      bases.current = [base];
      if (rec.draft) {
        setLabel(rec.draft.label ?? '');
        const { layers, description } = rec.draft;
        const { omit, omitDetails } = privacy;
        annotations.current = layers;
        setDescription(description);
        const restored = reportAnswers(p.reportFields, rec.draft.fields ?? {});
        setAnswers(rec.draft.fields ?? {});
        setResponses(rec.draft.responses ?? []);
        const pair = rec.draft.pair;
        if (pair) {
          setOther(await loadSheet(pair.blob, pair.layers));
          setCaptions(pair.captions);
          setReversed(pair.reversed);
        }
        guard.saved.current = JSON.stringify([description, 0, layers,
          pair ? [0, pair.layers, pair.captions, pair.reversed] : null, rec.mode, omitDetails,
          !!omit.page, !!omit.errors, !!omit.clicks, !!omit.reporter, restored, false, rec.draft.responses ?? []]);
        setRetention(rec.draft.until - Date.now() > 86400000 ? 7 : 1);
      }
      setRecord({ ...rec, ...filterReportContext(s, rec) });
      redraw();
    })();
  }, []);

  // Focus is claimed in the ref callback, which Preact runs as soon as the node
  // is in the document. An effect runs a tick later, and anything typed in that
  // gap is lost — and `autofocus` is honoured only once per document, so it
  // cannot do the job either. The callback is stable so it fires on mount only.
  const focusTextArea = useCallback((el: HTMLTextAreaElement | null) => {
    textAreaRef.current = el;
    el?.focus();
  }, []);

  /** The fallback box exists to be copied, so it opens ready for Ctrl/Cmd+C. */
  const selectAll = useCallback((el: HTMLTextAreaElement | null) => {
    el?.focus();
    el?.select();
  }, []);

  const currentBase = () => bases.current[baseIndex.current];

  // Repaint overlays after Preact commits the new selection or crop coordinates.
  useLayoutEffect(() => redraw(), [cropRect, selected, zoom]);

  function redraw(extra?: Annotation | null) {
    const canvas = canvasRef.current;
    const base = currentBase();
    if (!canvas || !base) return;
    canvas.style.width = zoom ? base.width * zoom + 'px' : '';
    if (canvas.width !== base.width || canvas.height !== base.height) {
      canvas.width = base.width;
      canvas.height = base.height;
    }
    const ctx = canvas.getContext('2d')!;
    const list = extra ? [...annotations.current, extra] : annotations.current;
    renderScene(ctx, base, list);
    if (cropRect) {
      ctx.save();
      ctx.strokeStyle = '#2563eb';
      ctx.lineWidth = Math.max(2, base.width / 500);
      ctx.setLineDash([8, 6]);
      ctx.strokeRect(cropRect.x, cropRect.y, cropRect.w, cropRect.h);
      ctx.fillStyle = 'rgba(0,0,0,0.4)';
      ctx.fillRect(0, 0, base.width, cropRect.y);
      ctx.fillRect(0, cropRect.y + cropRect.h, base.width, base.height - cropRect.y - cropRect.h);
      ctx.fillRect(0, cropRect.y, cropRect.x, cropRect.h);
      ctx.fillRect(cropRect.x + cropRect.w, cropRect.y, base.width - cropRect.x - cropRect.w, cropRect.h);
      ctx.restore();
    }
    for (const a of annotations.current) {
      if (selected.includes(a.id)) {
        const box = annotationBounds(a, ctx);
        ctx.save();
        ctx.strokeStyle = '#38bdf8';
        ctx.setLineDash([6, 4]);
        ctx.lineWidth = 2;
        ctx.strokeRect(box.x - 6, box.y - 6, box.w + 12, box.h + 12);
        ctx.restore();
      }
    }
  }

  function invalidateExport() {
    pending.current = null;
    setSavedPng(null);
    setSavedFiles(null);
    setImageStatus('');
    setCopyFallback(null);
    setCopied(false);
  }

  function snapshot() {
    invalidateExport();
    undoStack.current.push({
      annotations: structuredClone(annotations.current),
      baseIndex: baseIndex.current,
    });
    redoStack.current = [];
    forceRender((n) => n + 1);
  }

  function undo() {
    const prev = undoStack.current.pop();
    if (!prev) return;
    invalidateExport();
    redoStack.current.push({ annotations: structuredClone(annotations.current), baseIndex: baseIndex.current });
    annotations.current = prev.annotations;
    baseIndex.current = prev.baseIndex;
    setSelected([]);
    setCropRect(null);
    redraw();
    forceRender((n) => n + 1);
  }

  function redo() {
    const next = redoStack.current.pop();
    if (!next) return;
    invalidateExport();
    undoStack.current.push({ annotations: structuredClone(annotations.current), baseIndex: baseIndex.current });
    annotations.current = next.annotations;
    baseIndex.current = next.baseIndex;
    setSelected([]);
    redraw();
    forceRender((n) => n + 1);
  }

  useLayoutEffect(() => {
    const onShift = (e: KeyboardEvent) => {
      if (e.key === 'Shift' && !e.repeat && drag.current?.targets.length && drag.current.last !== dragStart.current) {
        moveSelection(drag.current.last, e.shiftKey);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (drag.current) return;
      if (busy || preview) return;
      if ((e.target as HTMLElement)?.tagName === 'TEXTAREA' || (e.target as HTMLElement)?.tagName === 'INPUT') return;
      if ((e.ctrlKey || e.metaKey) && e.key === 'z' && !e.shiftKey) {
        e.preventDefault();
        undo();
      } else if ((e.ctrlKey || e.metaKey) && (e.key === 'y' || (e.key === 'z' && e.shiftKey))) {
        e.preventDefault();
        redo();
      } else if (e.key === 'Enter' && selected.length === 1 && !(e.target as HTMLElement)?.closest('button, select, a')) {
        const item = annotations.current.find(a => a.id === selected[0]);
        if (item) { e.preventDefault(); editText(item); }
      } else if (e.key === 'Escape') {
        setSelected([]);
      } else if ((e.key === 'Delete' || e.key === 'Backspace') && selected.length) {
        e.preventDefault();
        snapshot();
        annotations.current = annotations.current.filter((a) => !selected.includes(a.id));
        setSelected([]);
        redraw();
      }
    };
    window.addEventListener('keydown', onKey);
    window.addEventListener('keydown', onShift);
    window.addEventListener('keyup', onShift);
    return () => {
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('keydown', onShift);
      window.removeEventListener('keyup', onShift);
    };
  }, [selected, busy, preview]);

  function canvasPoint(e: MouseEvent): Point {
    const canvas = canvasRef.current!;
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / rect.width) * canvas.width,
      y: ((e.clientY - rect.top) / rect.height) * canvas.height,
    };
  }

  function scaledSize(): number {
    // Annotation stroke width scales with image resolution for consistency.
    const base = currentBase();
    return Math.max(2, Math.round((size * base.width) / 1400));
  }

  function editText(item: Annotation) {
    if (item.kind !== 'text' && item.kind !== 'note') return;
    const canvas = canvasRef.current!;
    const rect = canvas.getBoundingClientRect();
    const { x, y, kind: mode } = item;
    textAnchor.current = { x, y, mode, editId: item.id };
    setSelected([item.id]);
    setTextInput({
      x, y, mode, initial: item.text,
      screenX: Math.max(0, Math.min(rect.left + x * rect.width / canvas.width, window.innerWidth - 344)),
      screenY: Math.max(0, Math.min(rect.top + y * rect.height / canvas.height, window.innerHeight - 150)),
    });
  }

  function onPointerDown(e: MouseEvent) {
    if (!record || textInput) return;
    const p = canvasPoint(e);
    dragStart.current = p;

    if (tool === 'select') {
      const canvas = canvasRef.current!;
      const ctx = canvas.getContext('2d')!;
      const hit = [...annotations.current].reverse().find(a => hitTest(a, p, ctx));
      if (!hit) {
        setSelected([]);
        return;
      }
      if (e.ctrlKey || e.metaKey) {
        if (canAlign(hit)) {
          setSelected(selected.includes(hit.id)
            ? selected.filter(id => id !== hit.id)
            : [...selection.filter(canAlign).map(a => a.id), hit.id]);
        }
        return;
      }
      if (e.detail === 2 && (hit.kind === 'note' || hit.kind === 'text')) {
        e.preventDefault();
        editText(hit);
        return;
      }
      const items = selected.includes(hit.id) ? selection : [hit];
      if (!selected.includes(hit.id)) setSelected([hit.id]);
      const targets: Bounds[] = [];
      if (guides && canAlign(hit)) {
        for (const other of annotations.current) {
          if (items.includes(other) || !canAlign(other)) continue;
          const b = annotationBounds(other, ctx);
          if (b.x + b.w >= 0 && b.y + b.h >= 0 && b.x <= canvas.width && b.y <= canvas.height) targets.push(b);
        }
        targets.push({ x: 0, y: 0, w: canvas.width, h: canvas.height });
      }
      drag.current = {
        items, bounds: groupBounds(items.map(a => annotationBounds(a, ctx))), targets,
        last: p, applied: { x: 0, y: 0 }, moved: false,
      };
      return;
    }
    if (tool === 'text' || tool === 'note') {
      // Without this the browser finishes the mousedown by moving focus to the
      // canvas, which blurs the box we are about to open — it would appear and
      // vanish in the same frame, or swallow the first characters typed.
      e.preventDefault();
      // Keep the input box fully on screen, wherever the user clicked.
      textAnchor.current = { x: p.x, y: p.y, mode: tool };
      setTextInput({
        mode: tool,
        x: p.x,
        y: p.y,
        screenX: Math.min(e.clientX, window.innerWidth - 344),
        screenY: Math.min(e.clientY, window.innerHeight - 150),
      });
      return;
    }
    if (tool === 'step') {
      snapshot();
      annotations.current.push({
        id: newId(),
        kind: 'step',
        x: p.x,
        y: p.y,
        n: nextStepNumber(annotations.current),
        color, font, outline,
        size: style.stepSize,
      });
      redraw();
      return;
    }
    if (tool === 'crop') {
      setCropRect(null);
      drawing.current = null;
      return;
    }
    const id = newId();
    const s = tool === 'pixelate' ? scaledSize() * 6 : scaledSize();
    if (tool === 'redact') {
      drawing.current = { id, kind: tool, ...p, w: 0, h: 0 };
    } else if (tool === 'pen' || tool === 'pixelate') {
      drawing.current = { id, kind: tool, points: [p], color, size: s };
    } else if (tool === 'rect' || tool === 'ellipse') {
      drawing.current = { id, kind: tool, line: style.line, x: p.x, y: p.y, w: 0, h: 0, color, size: s };
    } else if (tool === 'arrow') {
      drawing.current = { id, kind: 'arrow', line: style.line, x1: p.x, y1: p.y, x2: p.x, y2: p.y, color, size: s };
    }
  }

  // Notes can be clamped against a cropped edge. Start from the visible position.
  function normalizeNotes(items: Annotation[]) {
    const ctx = canvasRef.current!.getContext('2d')!;
    for (const a of items) {
      if (a.kind !== 'note') continue;
      const { x, y } = annotationBounds(a, ctx);
      a.x = x;
      a.y = y;
    }
  }

  function arrange(offsets: Point[]) {
    if (!offsets.some(p => Math.abs(p.x) > 1e-8 || Math.abs(p.y) > 1e-8)) return;
    snapshot();
    normalizeNotes(selection);
    selection.forEach((item, i) => moveAnnotation(item, offsets[i].x, offsets[i].y));
    redraw();
  }

  function selectionBounds() {
    const ctx = canvasRef.current!.getContext('2d')!;
    return selection.map(a => annotationBounds(a, ctx));
  }

  function moveSelection(p: Point, bypass: boolean) {
    const state = drag.current;
    const start = dragStart.current;
    if (!state || !start) return;
    const canvas = canvasRef.current!;
    const scale = canvas.width / canvas.getBoundingClientRect().width;
    const dx = p.x - start.x;
    const dy = p.y - start.y;
    if (!state.moved && !dx && !dy) return;
    const b = state.bounds;
    const match = !bypass && state.targets.length
      ? alignBounds({ ...b, x: b.x + dx, y: b.y + dy }, state.targets, scale)
      : undefined;
    const x = dx + (match?.x?.offset ?? 0);
    const y = dy + (match?.y?.offset ?? 0);
    state.last = p;
    if (!state.moved && (x || y)) {
      snapshot();
      state.moved = true;
      normalizeNotes(state.items);
    }
    for (const item of state.items) moveAnnotation(item, x - state.applied.x, y - state.applied.y);
    state.applied = { x, y };
    redraw();
    if (match?.x || match?.y) {
      const ctx = canvas.getContext('2d')!;
      ctx.save();
      ctx.beginPath();
      if (match.x) {
        ctx.moveTo(match.x.guide, 0);
        ctx.lineTo(match.x.guide, canvas.height);
      }
      if (match.y) {
        ctx.moveTo(0, match.y.guide);
        ctx.lineTo(canvas.width, match.y.guide);
      }
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 3 * scale;
      ctx.stroke();
      ctx.strokeStyle = '#be1279';
      ctx.lineWidth = 1.5 * scale;
      ctx.stroke();
      ctx.restore();
    }
  }

  function onPointerMove(e: MouseEvent) {
    if (!dragStart.current) return;
    const p = canvasPoint(e);

    if (tool === 'select') {
      moveSelection(p, e.shiftKey);
      return;
    }
    if (tool === 'crop') {
      const start = dragStart.current;
      setCropRect({
        x: Math.min(start.x, p.x),
        y: Math.min(start.y, p.y),
        w: Math.abs(p.x - start.x),
        h: Math.abs(p.y - start.y),
      });
      return;
    }
    const d = drawing.current;
    if (!d) return;
    if (d.kind === 'pen' || d.kind === 'pixelate') {
      d.points.push(p);
    } else if (d.kind === 'redact' || d.kind === 'rect' || d.kind === 'ellipse') {
      d.x = Math.min(dragStart.current.x, p.x);
      d.y = Math.min(dragStart.current.y, p.y);
      d.w = Math.abs(p.x - dragStart.current.x);
      d.h = Math.abs(p.y - dragStart.current.y);
    } else if (d.kind === 'arrow') {
      d.x2 = p.x;
      d.y2 = p.y;
    }
    redraw(d);
  }

  function onPointerUp() {
    dragStart.current = null;
    if (drag.current) {
      drag.current = null;
      redraw();
    }
    const d = drawing.current;
    if (d) {
      drawing.current = null;
      if (d.kind === 'redact' && (!d.w || !d.h)) return;
      snapshot();
      annotations.current.push(d);
      redraw();
    }
  }

  function commitText(value: string) {
    // Claim the anchor: whichever trigger fires first commits, the rest no-op.
    const anchor = textAnchor.current;
    textAnchor.current = null;
    if (anchor?.editId) {
      const item = annotations.current.find(a => a.id === anchor.editId);
      if (value.trim() && (item?.kind === 'text' || item?.kind === 'note') && item.text !== value) {
        snapshot();
        item.text = value;
      }
    } else if (anchor && value.trim() && anchor.mode === 'note') {
      snapshot();
      const { x, y } = notePlacement(canvasRef.current!.getContext('2d')!, { ...anchor, text: value });
      annotations.current.push({
        id: newId(),
        kind: 'note',
        x, y,
        text: value,
        color: NOTE_PAPER,
        size: scaledSize(),
      });
    } else if (anchor && value.trim()) {
      snapshot();
      const base = currentBase();
      const label = {
        id: newId(), kind: 'text' as const, x: anchor.x, y: anchor.y,
        text: value, color, font, outline, size: style.textSize, originalWidth: base.width,
      };
      const { w, h } = textLayout(canvasRef.current!.getContext('2d')!, label);
      // Clamp only at insertion. Cropping must not pull excluded text back into view.
      const x = Math.max(0, Math.min(anchor.x, base.width - w));
      const y = Math.max(0, Math.min(anchor.y, base.height - h));
      annotations.current.push({ ...label, x, y });
    }
    setTextInput(null);
    redraw();
  }

  /** Discards the open text box; the blur that follows removal must not commit. */
  function cancelText() {
    textAnchor.current = null;
    setTextInput(null);
  }

  function applyCrop() {
    if (!cropRect || cropRect.w < 10 || cropRect.h < 10) return;
    snapshot();
    const base = currentBase();
    const next = document.createElement('canvas');
    next.width = Math.round(cropRect.w);
    next.height = Math.round(cropRect.h);
    next
      .getContext('2d')!
      .drawImage(base, cropRect.x, cropRect.y, cropRect.w, cropRect.h, 0, 0, cropRect.w, cropRect.h);
    bases.current.push(next);
    baseIndex.current = bases.current.length - 1;
    for (const a of annotations.current) moveAnnotation(a, -cropRect.x, -cropRect.y);
    setCropRect(null);
    setTool('select');
  }

  function addClickPath() {
    if (!record || record.clickPath.length === 0) return;
    snapshot();
    const dpr = record.devicePixelRatio;
    let n = nextStepNumber(annotations.current);
    for (const click of record.clickPath) {
      let x = click.x;
      let y = click.y;
      if (record.mode === 'fullpage') {
        x += click.scrollX;
        y += click.scrollY;
      } else if (record.mode === 'region' && record.regionOrigin) {
        x -= record.regionOrigin.x;
        y -= record.regionOrigin.y;
      }
      x *= dpr;
      y *= dpr;
      const base = currentBase();
      if (x < 0 || y < 0 || x > base.width || y > base.height) continue;
      annotations.current.push({
        id: newId(),
        kind: 'step',
        x,
        y,
        n: n++,
        color: '#f97316', font, outline,
        size: style.stepSize,
      });
    }
    redraw();
  }

  async function exportImage(sheet: Sheet, imported: boolean): Promise<{ blob: Blob; thumbnail: string }> {
    const base = sheet.bases[sheet.index];
    const out = document.createElement('canvas');
    out.width = base.width;
    out.height = base.height;
    const ctx = out.getContext('2d')!;
    renderScene(ctx, base, sheet.layers);
    if (settings?.stampTimestampOnScreenshots && record && !imported && record.mode !== 'import') {
      stampTimestamp(ctx, out.width, out.height, new Date(record.capturedAt).toLocaleString());
      drawRedactions(ctx, sheet.layers);
    }
    const blob = await new Promise<Blob>((resolve, reject) =>
      out.toBlob((b) => (b ? resolve(b) : reject(new Error('toBlob failed'))), 'image/png'),
    );
    const thumb = document.createElement('canvas');
    thumb.width = 96;
    thumb.height = Math.max(1, Math.round((96 / out.width) * out.height));
    thumb.getContext('2d')!.drawImage(out, 0, 0, thumb.width, thumb.height);
    return { blob, thumbnail: thumb.toDataURL('image/jpeg', 0.7) };
  }

  const partialNotice = record?.partial ? t('partial.notice', record.partial) : '';

  async function buildMetadata(files: string[]): Promise<ReportMetadata> {
    // Both context buffers are gated by their Settings toggles.
    const context = filterReportContext(settings, record!);
    return {
      kind: 'screenshot',
      fields: reportAnswers(profile?.reportFields, answers),
      reporter: reporterFor(settings?.reporter, profile!),
      description: [partialNotice, withAnswers(exportDescription(description, profile?.descriptionTemplate), profile?.id, profile?.questions, responses)].filter(Boolean).join('\n\n'),
      capturedAt: record!.mode === 'import' ? '' : record!.capturedAt,
      pageUrl: omitDetails ? omitUrlDetails(record!.pageUrl) : record!.pageUrl,
      pageTitle: record!.pageTitle,
      ...(record!.mode === 'import' ? { source: 'import' as const } : { environment: await collectEnvironment() }),
      consoleErrors: context.consoleErrors.map(error => omitDetails && error.source
        ? { ...error, source: omitUrlDetails(error.source) } : error),
      clickPath: context.clickPath,
      notes: [],
      files,
      extensionVersion: extensionVersion(),
    };
  }

  async function prepareExport(): Promise<ScreenshotExport> {
    const base = buildBaseName(new Date());
    const sheets = [{ sheet: first(), imported: false, caption: captions[0] }];
    if (other) sheets.push({ sheet: second()!, imported: true, caption: captions[1] });
    if (reversed) sheets.reverse();
    const paths = sheets.map((_, i) => buildDownloadPath(profile!.subfolder,
      screenshotFilename(other ? base + '_' + (i + 1) : base)));
    const meta = await buildMetadata(paths);
    if (other) {
      meta.images = sheets.map(s => ({ caption: s.caption,
        source: s.imported || record?.mode === 'import' ? 'import' : 'capture' }));
    }
    let notesHidden = false;
    meta.notes = sheets.flatMap(({ sheet }, i) => {
      const ctx = sheet.bases[sheet.index].getContext('2d')!;
      const notes = exportNotes(ctx, sheet.layers);
      if (notes.length < sheet.layers.filter(a => a.kind === 'note').length) notesHidden = true;
      return other ? notes.map(n => ({ ...n, text: '[' + (i + 1) + '] ' + n.text })) : notes;
    });
    const image = await exportImage(sheets[0].sheet, sheets[0].imported);
    const extra = other ? await exportImage(sheets[1].sheet, sheets[1].imported) : undefined;
    return { base, notesHidden, partial: partialNotice, ...image, second: extra?.blob, meta };
  }

  async function saveDraft(copy = false) {
    if (!record || !profile || busy) return;
    setBusy(true);
    try {
      const until = Date.now() + retention * 86400000;
      const id = record.draft && !copy ? record.id : 'draft-' + newId();
      const blob = await sheetBlob(first());
      const pair = other ? { blob: await sheetBlob(second()!), layers: second()!.layers, captions, reversed } : undefined;
      const next = { ...record, id, profileId: profile.id, blob, draft: {
        label: label.trim(), edited: Date.now(), revision: newId(), responses, fields: reportAnswers(fieldKeys, answers),
        projectContext: projectContext(settings!, profile),
        until, description, omit, omitDetails, layers: structuredClone(first().layers), pair,
        fingerprint: await recipientFingerprint(profile),
      } };
      await changeDraft(record, next);
      setConflict(false);
      setRecord(next);
      guard.saved.current = revision();
      window.history.replaceState(null, '', '?id=' + id);
      setDraftStatus(t('draft.saved') + ' ' + new Date(until).toLocaleString() + ' · ' + (blob.size + (pair?.blob.size ?? 0)).toLocaleString() + ' B');
      if (!record.id.startsWith('draft-')) await releaseCapture(record.id).catch(console.error);
    } catch (error) {
      if (error instanceof DraftConflict) setConflict(true);
      setDraftStatus(error instanceof DraftConflict ? '' : t('draft.failed'));
    } finally { setBusy(false); }
  }

  async function discard() {
    if (!record || busy || !window.confirm(t(record.draft ? 'draft.remove' : 'editor.discardConfirm'))) return;
    setBusy(true);
    setDiscardError(false);
    try {
      const tab = await chrome.tabs.getCurrent();
      if (tab?.id === undefined) throw new Error('Editor tab unavailable');
      await releaseEditor(record, tab.id);
      setLabel(record.draft?.label ?? '');
      guard.saved.current = revision();
      await chrome.tabs.remove(tab.id);
    } catch (error) {
      console.error(error);
      if (error instanceof DraftConflict) setConflict(true);
      else setDiscardError(true);
      setBusy(false);
    }
  }

  async function save(handoff: 'none' | 'email' | 'clipboard' | 'preview', archive?: ReportPackage) {
    if (!record || !profile || busy) return;
    if (partialNotice && handoff !== 'preview' && !window.confirm(partialNotice + '\n' + t('partial.confirm'))) return;
    setBusy(true);
    setSaveError('');
    setPreviewError(false);
    setCopied(false);
    setCopyFallback(null);
    let stage = 'export.media';
    try {
      const key = revision();
      let job = pending.current;
      const repeated = archive && job?.key === key && archive === job.archive ? job.prepared : undefined;
      if (archive) {
        invalidateExport();
        job = null;
      }
      if (job?.complete && job.key === key && handoff !== 'preview') {
        if (handoff === 'none') {
          invalidateExport();
          job = null;
        } else if (!savedFiles || !(await Promise.all(savedFiles.map(available))).every(Boolean)) {
          setSaveError('export.missing');
          return;
        }
      }
      if (job && job.key !== key) job = pending.current = null;
      if (job && !job.complete && ((job.image && !await available(job.image)) ||
          (job.second && !await available(job.second)))) {
        if (job.archive) job.image = undefined;
        else job = pending.current = null;
      }
      const prepared = repeated ?? job?.prepared ?? preview ?? await prepareExport();
      if (handoff === 'preview') {
        setPreview(prepared);
        return;
      }
      setPreview(null);
      const { blob, thumbnail, base } = prepared;
      const meta = reviewed(prepared.meta, omit);
      job ??= pending.current = { key, prepared, id: newId(), archive };
      let files: SavedFile[];
      if (job.archive) {
        stage = 'archive.download';
        job.image ??= await saveBlob(job.archive.blob, profile.subfolder, base + '.zip');
        files = [job.image];
      } else {
        checkedJSON(meta);
        const image = job.image ??= await saveBlob(blob, profile.subfolder,
          screenshotFilename(prepared.second ? base + '_1' : base));
        const media = [image];
        if (prepared.second) {
          job.second ??= await saveBlob(prepared.second, profile.subfolder, screenshotFilename(base + '_2'));
          media.push(job.second);
        }
        stage = 'export.json';
        if (!job.complete && job.json && !await available(job.json)) job.json = undefined;
        checkedJSON({ ...meta, files: media.map(f => f.path) });
        const json = job.json ??= await saveJson({ ...meta, files: media.map(f => f.path) }, profile.subfolder, companionFilename(base));
        files = [...media, json];
      }
      setSavedFiles(files);
      setSavedPng(blob);
      setImageStatus('');
      stage = 'export.history';
      if (!job.complete) {
        await addHistoryEntry({
          recipientFingerprint: await recipientFingerprint(profile),
          profileId: profile.id,
          id: job.id,
          kind: 'screenshot',
          createdAt: new Date().toISOString(),
          files: files.map((f) => f.path),
          downloadIds: files.map((f) => f.downloadId),
          thumbnailDataUrl: thumbnail,
          description: meta.description,
          build: meta.fields?.build,
          pageUrl: meta.pageUrl,
          pageTitle: meta.pageTitle,
        });
        guard.saved.current = revision();
        if (!record.draft) setLabel('');
        try {
          if (await releaseEditor(record, (await chrome.tabs.getCurrent())?.id) && record.draft) {
            setLabel('');
          setRecord({ ...record, draft: undefined });
          }
        } catch (error) {
          if (error instanceof DraftConflict) setConflict(true);
          else setDraftStatus(t('draft.failed'));
        }
        job.complete = true;
      }
      stage = 'export.share';
      const reported = { ...meta, files: files.map((f) => f.path) };
      if (job.archive && meta.images) {
        const captions = meta.images.map((image, i) => job.archive!.meta.files[i] + ' — ' + image.caption);
        reported.description = [meta.description, ...captions].join('\n');
        delete reported.images;
      }
      if (handoff !== 'none' && !await confirmAttachments(profile, files)) return;
      if (handoff === 'email') {
        const recipient = await checkedRecipient(profile, reported.files);
        if (!recipient) return;
        const message = {
          to: recipient.emailTo,
          cc: recipient.emailCc,
          subject: `${recipient.subjectPrefix} ${t('mailto.subject.screenshot')} ${meta.pageTitle ? '— ' + meta.pageTitle : ''}`.trim(),
          body: buildReportBody(reported, t),
          ...mailSummary(reported, t),
        };
        const url = buildMailtoUrl(message);
        if (!url) return manualMail(message);
        window.open(url, '_self');
      } else if (handoff === 'clipboard') {
        const markdown = buildMarkdownReport(reported, t);
        // The files are already on disk, so a refused clipboard costs the paste,
        // not the report — hand the text over to be copied by hand instead.
        if (await copyText(markdown)) setCopied(true);
        else setCopyFallback(markdown);
      }
    } catch (err) {
      console.error(err);
      if (err instanceof ReportLimit) {
        setSaveError(err.message);
        await explainLimit(err, profile.subfolder, 'report').catch(() => setSaveError('export.json'));
      } else if (handoff === 'preview') setPreviewError(true);
      else setSaveError(stage);
    } finally {
      setBusy(false);
    }
  }

  if (choose && settings) return <main class="card" style="max-width:540px;margin:10vh auto">
    {record?.frame && !record.draft ? <p>{t('frame.project')}</p> :
      <><p>{t('draft.review')}</p><p>{t('draft.localAnswers')}</p></>}
    {settings.profiles.map(p => <button style="display:block;margin:8px" key={p.id} onClick={() => {
      if (!(record?.frame && !record.draft) && record?.profileId !== p.id) {
        if (!window.confirm([t('recipient.switch'), p.name, reporterFor(settings.reporter, p)?.customerNo].join('\n'))) return;
        setAnswers({});
      }
      const privacy = record?.frame && !record.draft
        ? projectPrivacy(p.privacy, { reporter: true }) : projectPrivacy(p.privacy, omit, omitDetails);
      setOmit(privacy.omit);
      setOmitDetails(privacy.omitDetails);
      setProfile(p);
      setStyle(readStyle(p.annotationStyle) ?? DEFAULT_STYLE);
      setChoose(false);
      requestAnimationFrame(() => redraw());
    }}>{p.name} · {t('options.reporter.customerNo')} {reporterFor(settings.reporter, p)?.customerNo || '—'}
      · {p.reportFields?.map(k => t('field.' + k)).join(', ') || '—'} · {[...p.emailTo, ...p.emailCc].join(', ') || '—'}</button>)}
  </main>;

  if (missing) {
    return <main class="card" style="max-width: 540px; margin: 12vh auto;">
      <h1>UsrHelper</h1>
      <p>{t('editor.missing')}</p>
      <button onClick={() => window.close()}>{t('editor.closeTab')}</button>
    </main>;
  }

  const sidebarDisabled = !record || !profile || busy || !!cropRect || !!textInput;
  const reuse = !!savedFiles && pending.current?.complete && pending.current.key === revision();
  const savedZip = reuse ? pending.current?.archive : undefined;
  const actions = (
    <div class="row">
      {savedZip && <button class="primary" disabled={sidebarDisabled}
        onClick={() => save('none', savedZip)}>💾 {t('archive.again')}</button>}
      <button class="primary" disabled={sidebarDisabled} onClick={() => save('none')}>
        💾 {t(savedZip ? 'archive.loose' : reuse ? 'editor.newCopy' : 'editor.save')}
      </button>
      <button class="primary" disabled={sidebarDisabled} onClick={() => save('email')}>✉ {t(reuse ? 'editor.emailReport' : 'editor.saveEmail')}</button>
      <button class="primary" disabled={sidebarDisabled} onClick={() => save('clipboard')}>📋 {t(reuse ? 'editor.copyReport' : 'editor.saveCopy')}</button>
    </div>
  );

  return (
    <div class="editor-layout" inert={busy}>
      {preview && <ExportPreview saveZip={archive => save('none', archive)} data={preview} omit={omit} change={next => { invalidateExport(); setOmit(next); }} onClose={() => setPreview(null)}>{actions}</ExportPreview>}
      <div ref={viewport} class="editor-canvas-area" style="position: relative;"
        onPointerDown={e => {
          if (!pan && e.button !== 1) return;
          e.preventDefault();
          const area = e.currentTarget;
          area.setPointerCapture(e.pointerId);
          panStart.current = { x: area.scrollLeft + e.clientX, y: area.scrollTop + e.clientY };
        }}
        onPointerMove={e => {
          const origin = panStart.current;
          if (origin) e.currentTarget.scrollTo(origin.x - e.clientX, origin.y - e.clientY);
        }}
        onLostPointerCapture={() => { panStart.current = null; }}>
        <canvas
          ref={canvasRef}
          style={{ maxWidth: zoom ? 'none' : '100%', cursor: pan ? 'grab' : 'crosshair' }}
          onMouseDown={(e) => !pan && !e.button && onPointerDown(e as unknown as MouseEvent)}
          onMouseMove={(e) => onPointerMove(e as unknown as MouseEvent)}
          onMouseUp={() => onPointerUp()}
          onMouseLeave={() => onPointerUp()}
        />
        {textInput && (
          <div
            class="editor-text-box"
            style={`left: ${textInput.screenX}px; top: ${textInput.screenY}px;`}
          >
          <textarea
            class="editor-text-input"
            defaultValue={textInput.initial}
            ref={focusTextArea}
            style="position: static;"
            onKeyDown={(e) => {
              // A note is several sentences, so Enter breaks the line there and
              // Ctrl/Cmd+Enter commits; a text label commits on plain Enter.
              const commitKey =
                textInput.mode === 'note' ? e.key === 'Enter' && (e.ctrlKey || e.metaKey) : e.key === 'Enter' && !e.shiftKey;
              if (commitKey) {
                e.preventDefault();
                commitText((e.target as HTMLTextAreaElement).value);
              } else if (e.key === 'Escape') {
                cancelText();
              }
            }}
            onBlur={(e) => {
              // Chrome also fires blur while the textarea is being removed
              // after Enter/Escape; the anchor is already claimed by then, so
              // leave the state untouched instead of re-running the commit.
              if (textAnchor.current) commitText((e.target as HTMLTextAreaElement).value);
            }}
            placeholder={t(textInput.mode === 'note' ? 'editor.notePrompt' : 'editor.textPrompt')}
          />
            <div class="editor-text-hint">
              {t(textInput.mode === 'note' ? 'editor.noteHint' : 'editor.textHint')}
            </div>
          </div>
        )}
      </div>

      <div class="editor-sidebar">
        <h1 style="margin: 0;">
          {t('editor.title')}
          <AppVersion />
        </h1>

        <div class="row">
          {[0, 1, 2].map(scale => <button aria-pressed={zoom === scale} disabled={!!textInput}
            onClick={() => setZoom(scale)}>{scale ? scale * 100 + '%' : t('zoom.fit')}</button>)}
          <button aria-pressed={pan} class={pan ? 'primary' : ''} onClick={() => setPan(!pan)}>{t('zoom.pan')}</button>
        </div>
        {!other && profile && <div class="hint">{t('popup.profile.label')} · {profile.name}</div>}
        <div class="toolbar">
          {TOOLS.map((tl) => (
            <button
              key={tl}
              class={tool === tl ? 'active' : ''}
              title={t(`editor.tool.${tl}`)}
              onClick={() => {
                setPan(false);
                setTool(tl);
                setSelected([]);
                if (tl !== 'crop') setCropRect(null);
              }}
            >
              {tl === 'select' ? <CursorIcon /> : TOOL_ICONS[tl]} {t(`editor.tool.${tl}`)}
            </button>
          ))}
        </div>

        <div class="row">
          <button onClick={undo} disabled={undoStack.current.length === 0}>
            ↶ {t('editor.undo')}
          </button>
          <button onClick={redo} disabled={redoStack.current.length === 0}>
            ↷ {t('editor.redo')}
          </button>
        </div>

        {tool === 'crop' && cropRect && (
          <div class="row">
            <button class="primary" onClick={applyCrop}>
              {t('editor.crop.apply')}
            </button>
            <button
              onClick={() => {
                setCropRect(null);
              }}
            >
              {t('editor.crop.cancel')}
            </button>
          </div>
        )}

        {tool === 'select' && (
          <div>
            <label class="toggle">
              <input type="checkbox" checked={guides} onChange={e => setGuides(e.currentTarget.checked)} />
              {t('editor.guides')}
            </label>
            {guides && <div class="hint">{t('editor.guidesHint')}</div>}
            <div class="hint">{t('editor.groupHint')}</div>
            {selection.length > 1 && (
              <div class="group-controls">
                <strong>{t('editor.align', { n: selection.length })}</strong>
                {alignments.map(mode => (
                  <button key={mode} onClick={() => arrange(groupOffsets(selectionBounds(), mode))}>
                    {t(`editor.align.${mode}`)}
                  </button>
                ))}
                {markers.length > 0 && (
                  <div class="row">
                    {(['x', 'y'] as const).map(axis => (
                      <button key={axis} disabled={!markers.some(m => m[axis] !== markers[0][axis])}
                        onClick={() => arrange(markerOffsets(markers, axis))}>
                        {t(`editor.distribute.${axis}`)}
                      </button>
                    ))}
                  </div>
                )}
                {selection.every(a => a.kind === 'step') && markers.length === 0 &&
                  <div class="hint">{t('editor.distribute.hint')}</div>}
              </div>
            )}
          </div>
        )}
        {tool === 'redact' && <div class="hint">{t('editor.redactHint')}</div>}
        {record?.mode === 'import' && <strong>{t('image.source')}</strong>}
        {other ? <fieldset disabled={sidebarDisabled}>
          <legend>{t('pair.images')}</legend>
          <p class="hint">{t('pair.project')} · {profile?.name}</p>
          {(reversed ? [1, 0] : [0, 1]).map((i, position) => <div key={i}>
            <button aria-pressed={editingSecond === !!i} disabled={editingSecond === !!i} onClick={() => {
              setOther(current());
              activate(other);
              setEditingSecond(!editingSecond);
            }}>{t('pair.edit')} {position + 1}</button>
            <input placeholder={t('pair.caption')} aria-label={t('pair.caption') + ' ' + (position + 1)}
              value={captions[i]} maxLength={160} onInput={e => {
                const value = e.currentTarget.value;
                setCaptions(captions.map((text, j) => i === j ? value : text));
                invalidateExport();
              }} />
          </div>)}
          <button onClick={() => { setReversed(!reversed); invalidateExport(); }}>{t('pair.swap')}</button>
          <button onClick={removeImage}>{t('pair.remove')}</button>
        </fieldset> : <label>{t('pair.add')}
          <input type="file" accept="image/png,image/jpeg" disabled={sidebarDisabled}
            onChange={e => {
              const file = e.currentTarget.files?.[0];
              if (file) void addImage(file);
              e.currentTarget.value = '';
            }} />
        </label>}
        {imageError && <div role="alert">{t('image.failed')}</div>}
        <AnnotationControls tool={tool} value={style} onChange={setStyle} />

        {!editingSecond && record && record.clickPath.length > 0 && (
          <button onClick={addClickPath}>🖱 {t('editor.clickPath.add')}</button>
        )}

        <div style="flex: 1; display: flex; flex-direction: column;">
          {fieldKeys.some(k => answers[k] && !profile?.reportFields?.includes(k)) &&
            <p class="hint">{t('draft.localAnswers')}</p>}
          <ProjectQuestions profile={profile} answers={responses} change={next => { invalidateExport(); setResponses(next); }} />
          <ReportFields fields={profile?.reportFields} answers={answers} change={next => { invalidateExport(); setAnswers(next); }} />
          {partialNotice && <p role="alert">{partialNotice} {t('partial.region')}</p>}
          <ReportDescription value={description} template={profile?.descriptionTemplate}
            onChange={text => { invalidateExport(); setDescription(text); }} />
        </div>

        <label>
          <input type="checkbox" checked={omitDetails}
            onChange={e => { invalidateExport(); setOmitDetails(e.currentTarget.checked); }} />
          {t('editor.omitUrl')}
        </label>
        {!!activePrivacy.length && <div class="hint">{t('review.exclude')} · {activePrivacy.map(k =>
          t(k === 'details' ? 'editor.omitUrl' : 'review.' + k)).join(', ')}</div>}
        <button disabled={sidebarDisabled} onClick={() => save('preview')}>{t('editor.preview')}</button>
        {previewError && <div role="alert">{t('editor.previewError')}</div>}
        {conflict && <div role="alert" class="card">
          <p>{t('draft.conflict')}</p>
          <button disabled={busy} onClick={() => location.reload()}>{t('draft.reload')}</button>
          <button disabled={busy} onClick={() => setConflict(false)}>{t('draft.keep')}</button>
          <button disabled={sidebarDisabled} onClick={() => saveDraft(true)}>{t('draft.copy')}</button>
        </div>}
        {!preview && actions}
        <details>
          <summary>{t('draft.title')}</summary>
          <p class="hint">{t('draft.notice')}</p>
          <label>{t('draft.label')}
            <input value={label} maxLength={80} onInput={e => setLabel(e.currentTarget.value)} />
          </label>
          <label>{t('draft.expiry')}
            <select value={retention} onChange={e => setRetention(Number(e.currentTarget.value))}>
              <option value="1">24 h</option><option value="7">{t('draft.week')}</option>
            </select>
          </label>
          <button disabled={sidebarDisabled} onClick={() => saveDraft()}>{t('draft.save')}</button>
          <div role="status">{draftStatus}</div>
        </details>

        {savedFiles && (
          <div class="card" style="border-color: var(--ok);">
            <Attachments files={savedFiles} />
            <div>{t('editor.saved', { path: savedFiles[0].path })}</div>
            {savedPng && <button onClick={async () => {
              setImageStatus(await copyPng(savedPng) ? 'editor.imageCopied' : 'editor.imageRefused');
            }}>{t('editor.copyImage')}</button>}
            {imageStatus && <div role="status">{t(imageStatus)}</div>}
            <div class="hint">{t('editor.attachHint', { path: savedFiles[0].path })}</div>
          </div>
        )}
        {copied && (
          <div class="card" style="border-color: var(--ok);">
            <div>{t('clipboard.copied')}</div>
          </div>
        )}
        {copyFallback && (
          <div class="card" style="border-color: var(--danger);">
            <div>{t('clipboard.error')}</div>
            <textarea
              readOnly
              class="clipboard-fallback"
              ref={selectAll}
              style="width: 100%; min-height: 120px; margin-top: 6px;"
              value={copyFallback}
            />
          </div>
        )}
        {saveError && (
          <div class="card" style="border-color: var(--danger);">
            <div>{t(saveError)}</div>
            {saveError !== 'export.missing' && <button disabled={sidebarDisabled} onClick={() => save('none')}>{t('editor.retry')}</button>}
          </div>
        )}

        {!savedFiles && !preview && (
          <button class="danger" disabled={busy || !record} onClick={discard}>{t(record?.draft ? 'draft.delete' : 'editor.discard')}</button>
        )}
        {discardError && <div role="alert">{t('editor.discardError')}</div>}
        <FeedbackFooter />
      </div>
    </div>
  );
}

function canAlign(a: Annotation) {
  return a.kind !== 'redact' && a.kind !== 'pixelate';
}

function annotationBounds(a: Annotation, ctx: CanvasRenderingContext2D): { x: number; y: number; w: number; h: number } {
  switch (a.kind) {
    case 'pen':
    case 'pixelate': {
      const xs = a.points.map((p) => p.x);
      const ys = a.points.map((p) => p.y);
      const x = Math.min(...xs);
      const y = Math.min(...ys);
      return { x, y, w: Math.max(...xs) - x, h: Math.max(...ys) - y };
    }
    case 'redact':
    case 'rect':
    case 'ellipse':
      return { x: a.x, y: a.y, w: a.w, h: a.h };
    case 'arrow': {
      const x = Math.min(a.x1, a.x2);
      const y = Math.min(a.y1, a.y2);
      return { x, y, w: Math.abs(a.x2 - a.x1), h: Math.abs(a.y2 - a.y1) };
    }
    case 'text':
      return textLayout(ctx, a);
    case 'note': {
      const { x, y, layout } = notePlacement(ctx, a);
      return { x, y, w: layout.width, h: layout.height };
    }
    case 'step': {
      const r = a.size / 2;
      return { x: a.x - r, y: a.y - r, w: r * 2, h: r * 2 };
    }
  }
}

function hitTest(a: Annotation, p: { x: number; y: number }, ctx: CanvasRenderingContext2D): boolean {
  const b = annotationBounds(a, ctx);
  const pad = 8;
  return p.x >= b.x - pad && p.x <= b.x + b.w + pad && p.y >= b.y - pad && p.y <= b.y + b.h + pad;
}

function moveAnnotation(a: Annotation, dx: number, dy: number): void {
  switch (a.kind) {
    case 'pen':
    case 'pixelate':
      for (const p of a.points) {
        p.x += dx;
        p.y += dy;
      }
      break;
    case 'redact':
    case 'rect':
    case 'ellipse':
      a.x += dx;
      a.y += dy;
      break;
    case 'arrow':
      a.x1 += dx;
      a.y1 += dy;
      a.x2 += dx;
      a.y2 += dy;
      break;
    case 'text':
    case 'note':
    case 'step':
      a.x += dx;
      a.y += dy;
      break;
  }
}

function ExportPreview({ data, omit, change, onClose, children, saveZip }: {
  saveZip: (archive: ReportPackage) => void;
  omit: Exclusions;
  change: (value: Exclusions) => void;
  data: ScreenshotExport;
  onClose: () => void;
  children: preact.ComponentChildren;
}) {
  const { t } = useT();
  const [zoom, setZoom] = useState(false);
  const [archive, setArchive] = useState<ReportPackage>();
  const [packing, setPacking] = useState(false);
  const [failed, setFailed] = useState('');
  async function prepareZip() {
    setPacking(true);
    setFailed('');
    try {
      setArchive(await packageReport(reviewed(data.meta, omit), data.blob, data.second, t));
    } catch (error) { setFailed(error instanceof ReportLimit ? error.message : t('archive.failed')); }
    finally { setPacking(false); }
  }
  const dialog = useRef<HTMLDialogElement>(null);
  const [urls, setUrls] = useState<string[]>([]);
  const image = useRef<HTMLImageElement>(null);
  useLayoutEffect(() => {
    const url = URL.createObjectURL(data.blob);
    if (image.current) image.current.src = url;
    dialog.current!.showModal();
    const extra = data.second && URL.createObjectURL(data.second);
    if (extra) setUrls([url, extra]);
    return () => { URL.revokeObjectURL(url); if (extra) URL.revokeObjectURL(extra); };
  }, [data]);
  return (
    <dialog ref={dialog} class="export-preview" aria-labelledby="preview-title" onCancel={onClose}>
      <h2 id="preview-title">{t('editor.preview')}</h2>
      <p>{t('editor.previewHint')}</p>
      {data.notesHidden && <p role="status">{t('review.coveredNote')}</p>}
      {data.partial && <p role="alert">{data.partial} {t('partial.region')}</p>}
      {archive ? <p role="status">{archive.names.join(' · ')} · {archive.blob.size.toLocaleString()} B</p>
        : <fieldset disabled={packing}><Review meta={data.meta} omit={omit} change={change} /></fieldset>}
      {failed && <p role="alert">{failed}</p>}
      <div class="preview-content">
        <div class="preview-scroll">
          {data.second ? urls.length === 2 && <ImagePair urls={urls}
            captions={data.meta.images?.map((item,i) => item.caption || data.meta.files[i]) ?? data.meta.files} />
            : <button class="preview-zoom"  aria-pressed={zoom} title={t('editor.zoom')}
            aria-label={t('editor.zoom')} onClick={() => setZoom(!zoom)}>
            <img ref={image} alt={t('editor.previewImage')} />
          </button>}
        </div>
        <pre>{JSON.stringify(archive?.meta ?? reviewed(data.meta, omit), null, 2)}</pre>
      </div>
      <div class="row">
        <button onClick={onClose}>{t('editor.back')}</button>
        {archive ? <>
          <button onClick={() => setArchive(undefined)}>{t('archive.loose')}</button>
          <button class="primary" onClick={() => saveZip(archive)}>{t('archive.save')}</button>
        </> : <>
          {!packing && children}
          <button disabled={packing} onClick={prepareZip}>{t(packing ? 'archive.preparing' : 'archive.prepare')}</button>
        </>}
      </div>
    </dialog>
  );
}
