import type { AnnotationStyle } from './style';

export type Tool =
  | 'select'
  | 'pen'
  | 'rect'
  | 'ellipse'
  | 'arrow'
  | 'text'
  | 'note'
  | 'step'
  | 'redact'
  | 'pixelate'
  | 'crop';

export interface Point {
  x: number;
  y: number;
}

interface AnnotationBase {
  id: string;
  color: string;
  size: number;
}

export interface PenAnnotation extends AnnotationBase {
  kind: 'pen';
  points: Point[];
}

export interface Redaction extends Point {
  id: string;
  kind: 'redact';
  w: number;
  h: number;
}

export interface ShapeAnnotation extends AnnotationBase {
  line: AnnotationStyle['line'];
  kind: 'rect' | 'ellipse';
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface ArrowAnnotation extends AnnotationBase {
  line: AnnotationStyle['line'];
  kind: 'arrow';
  x1: number;
  y1: number;
  x2: number;
  y2: number;
}

export interface TextAnnotation extends AnnotationBase, Pick<AnnotationStyle, 'font' | 'outline'> {
  kind: 'text';
  /** Preserve line breaks when cropping the image. */
  originalWidth: number;
  x: number;
  y: number;
  text: string;
}

/** A yellow sticky note: a compact block of readable text above the page. */
export interface NoteAnnotation extends AnnotationBase {
  kind: 'note';
  x: number;
  y: number;
  text: string;
}

export interface StepAnnotation extends AnnotationBase, Pick<AnnotationStyle, 'font' | 'outline'> {
  kind: 'step';
  x: number;
  y: number;
  n: number;
}

export interface PixelateAnnotation extends AnnotationBase {
  kind: 'pixelate';
  points: Point[];
}

export type Annotation =
  | PenAnnotation
  | Redaction
  | ShapeAnnotation
  | ArrowAnnotation
  | TextAnnotation
  | NoteAnnotation
  | StepAnnotation
  | PixelateAnnotation;

export function nextStepNumber(annotations: Annotation[]): number {
  const steps = annotations.filter((a): a is StepAnnotation => a.kind === 'step');
  return steps.length === 0 ? 1 : Math.max(...steps.map((s) => s.n)) + 1;
}
