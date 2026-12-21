import type { SavedFile } from './save';

type Result = { file: SavedFile } | { failed: Blob };

/** Start each download immediately. Only unsuccessful writes retain their blob for retry. */
export class ClipWrites {
  private readonly writes = new Map<number, Promise<Result>>();

  constructor(private readonly write: (blob: Blob, index: number) => Promise<SavedFile>) {}

  add(blob: Blob, index: number): void {
    const pending = this.write(blob, index).then(
      file => ({ file }),
      () => ({ failed: blob }),
    );
    this.writes.set(index, pending);
  }

  async collect(retry = false) {
    const entries = [...this.writes].sort(([a], [b]) => a - b);
    const results = await Promise.all(entries.map(async ([index, pending]) => {
      const result = await pending;
      if (retry && 'failed' in result) {
        this.add(result.failed, index);
        return this.writes.get(index)!;
      }
      return result;
    }));
    const files: SavedFile[] = [];
    const failed: number[] = [];
    results.forEach((result, i) => {
      if ('file' in result) files.push(result.file);
      else failed.push(entries[i][0]);
    });
    return { files, failed };
  }
}
