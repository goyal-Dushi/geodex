import { useState } from 'react';
import { CheckCircle2, Plus, Trash2, Upload, XCircle } from 'lucide-react';
import { toast } from 'sonner';
import type { LatLonTuple } from '@/common/types/api.types';

interface BoundaryCoordinatesEditorProps {
  coordinates: LatLonTuple[];
  validationChecks: {
    minPoints: boolean;
    validBounds: boolean;
    isClosed: boolean;
    hasUniqueVertices: boolean;
    noSelfIntersection: boolean;
  };
  onChange: (next: LatLonTuple[]) => void;
  onAutoClose: () => void;
}

/**
 * Structured boundary editor supporting row-by-row `[lat, lon]` editing,
 * JSON coordinate paste import, Auto-Close Loop, and real-time geometric check badges.
 */
export function BoundaryCoordinatesEditor({
  coordinates,
  validationChecks,
  onChange,
  onAutoClose,
}: BoundaryCoordinatesEditorProps) {
  const [pasteText, setPasteText] = useState('');
  const [showPaste, setShowPaste] = useState(false);

  const updateVertex = (idx: number, axis: 0 | 1, val: string) => {
    const parsed = Number(val);
    if (!Number.isFinite(parsed)) return;
    const next = coordinates.map((pt, i) =>
      i === idx ? (axis === 0 ? ([parsed, pt[1]] as LatLonTuple) : ([pt[0], parsed] as LatLonTuple)) : pt,
    );
    onChange(next);
  };

  const handleImportJson = () => {
    try {
      const parsed = JSON.parse(pasteText) as unknown;
      if (!Array.isArray(parsed)) throw new Error('Expected JSON array of [lat, lon] pairs.');
      const tuples: LatLonTuple[] = parsed.map((item) => {
        if (!Array.isArray(item) || item.length !== 2) throw new Error('Invalid tuple entry.');
        const lat = Number(item[0]);
        const lon = Number(item[1]);
        if (!Number.isFinite(lat) || !Number.isFinite(lon)) throw new Error('Non-numeric pair.');
        return [lat, lon];
      });
      onChange(tuples);
      setShowPaste(false);
      setPasteText('');
      toast.success(`Imported ${tuples.length} vertices.`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Invalid JSON coordinate list.');
    }
  };

  const checkItems = [
    { key: 'minPoints', label: '>= 4 pts', ok: validationChecks.minPoints },
    { key: 'isClosed', label: 'Closed', ok: validationChecks.isClosed },
    { key: 'validBounds', label: 'Bounds', ok: validationChecks.validBounds },
    { key: 'noSelf', label: 'Simple Ring', ok: validationChecks.noSelfIntersection },
  ];

  return (
    <div className="space-y-2 rounded-md border border-surface-stroke bg-surface-subtle p-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs font-semibold text-text-primary">
          Boundary Coordinates ({coordinates.length})
        </span>
        <div className="flex gap-1.5">
          <button
            type="button"
            onClick={() => setShowPaste((v) => !v)}
            className="inline-flex items-center gap-1 rounded border border-surface-stroke bg-bg-primary px-2 py-1 text-[11px] text-text-secondary hover:text-text-primary"
          >
            <Upload className="h-3 w-3" aria-hidden="true" />
            Paste JSON
          </button>
          <button
            type="button"
            onClick={onAutoClose}
            className="rounded border border-primary/40 bg-primary/15 px-2 py-1 text-[11px] font-medium text-accent-lavender hover:bg-primary/25"
          >
            Auto-Close Loop
          </button>
          <button
            type="button"
            onClick={() => {
              const last = coordinates[coordinates.length - 1];
              const nextPt: LatLonTuple = last
                ? [Number((last[0] + 0.003).toFixed(6)), Number((last[1] + 0.003).toFixed(6))]
                : [28.567, 77.321];
              onChange([...coordinates, nextPt]);
            }}
            className="inline-flex items-center gap-1 rounded border border-surface-stroke bg-bg-primary px-2 py-1 text-[11px] text-text-primary hover:bg-surface-hover"
          >
            <Plus className="h-3 w-3" aria-hidden="true" />
            Point
          </button>
        </div>
      </div>

      {showPaste && (
        <div className="space-y-1.5">
          <textarea
            rows={3}
            value={pasteText}
            onChange={(e) => setPasteText(e.target.value)}
            placeholder="[[28.567, 77.321], [28.57, 77.33], [28.56, 77.33], [28.567, 77.321]]"
            className="w-full rounded border border-surface-stroke bg-bg-primary p-2 font-mono text-[11px] text-text-primary"
          />
          <button
            type="button"
            onClick={handleImportJson}
            className="rounded bg-primary px-2.5 py-1 text-[11px] font-semibold text-on-primary"
          >
            Apply JSON Coordinates
          </button>
        </div>
      )}

      <div className="max-h-40 space-y-1.5 overflow-y-auto pr-1">
        {coordinates.length === 0 ? (
          <p className="py-2 text-[11px] text-text-muted">
            Press + Point to add vertices, then drag handles on the preview map to shape the zone.
          </p>
        ) : (
          coordinates.map((pt, idx) => (
            <div key={idx} className="flex items-center gap-1.5">
              <span className="w-5 font-mono text-[10px] text-text-muted">#{idx + 1}</span>
              <input
                type="number"
                step="0.0001"
                aria-label={`Vertex ${idx + 1} latitude`}
                value={pt[0]}
                onChange={(e) => updateVertex(idx, 0, e.target.value)}
                className="w-full rounded border border-surface-stroke bg-bg-primary px-2 py-1 font-mono text-[11px] text-text-primary"
              />
              <input
                type="number"
                step="0.0001"
                aria-label={`Vertex ${idx + 1} longitude`}
                value={pt[1]}
                onChange={(e) => updateVertex(idx, 1, e.target.value)}
                className="w-full rounded border border-surface-stroke bg-bg-primary px-2 py-1 font-mono text-[11px] text-text-primary"
              />
              <button
                type="button"
                aria-label={`Remove vertex ${idx + 1}`}
                onClick={() => onChange(coordinates.filter((_, i) => i !== idx))}
                className="rounded p-1 text-text-muted hover:text-[#FCA5A5]"
              >
                <Trash2 className="h-3 w-3" />
              </button>
            </div>
          ))
        )}
      </div>

      <div className="flex flex-wrap gap-2 border-t border-surface-stroke/60 pt-2">
        {checkItems.map((c) => (
          <span
            key={c.key}
            className={`inline-flex items-center gap-1 text-[11px] ${c.ok ? 'text-accent-emerald' : 'text-text-muted'
              }`}
          >
            {c.ok ? <CheckCircle2 className="h-3 w-3" /> : <XCircle className="h-3 w-3" />}
            {c.label}
          </span>
        ))}
      </div>
    </div>
  );
}
