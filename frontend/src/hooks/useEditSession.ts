import { useCallback, useMemo, useReducer, useRef } from 'react';
import { measureContour } from '../lib/geometry';
import type { CellMeasurement, Contour } from '../types';

interface State {
  past: CellMeasurement[][];
  present: CellMeasurement[];
  future: CellMeasurement[][];
}
type Action =
  | { type: 'set'; next: CellMeasurement[] }
  | { type: 'undo' }
  | { type: 'redo' }
  | { type: 'reset'; initial: CellMeasurement[] };

function reducer(s: State, a: Action): State {
  switch (a.type) {
    case 'set':
      return { past: [...s.past, s.present], present: a.next, future: [] };
    case 'undo':
      if (!s.past.length) return s;
      return { past: s.past.slice(0, -1), present: s.past[s.past.length - 1], future: [s.present, ...s.future] };
    case 'redo':
      if (!s.future.length) return s;
      return { past: [...s.past, s.present], present: s.future[0], future: s.future.slice(1) };
    case 'reset':
      return { past: [], present: a.initial, future: [] };
  }
}

/** Local, undoable working copy of a run's objects. Nothing is saved until the user saves a new version. */
export function useEditSession(initial: CellMeasurement[], runId: number) {
  const [state, dispatch] = useReducer(reducer, { past: [], present: initial, future: [] });
  const tempId = useRef(-1);

  const deleteObjects = useCallback(
    (ids: number[]) => {
      const set = new Set(ids);
      dispatch({ type: 'set', next: state.present.filter((m) => !set.has(m.id)) });
    },
    [state.present],
  );

  const addObject = useCallback(
    (contour: Contour) => {
      const m = measureContour(tempId.current--, runId, contour, 'added');
      dispatch({ type: 'set', next: [...state.present, m] });
      return m.id;
    },
    [state.present, runId],
  );

  const payload = useMemo(() => {
    const keptIds = new Set(state.present.map((m) => m.id));
    return {
      deleteObjectIds: initial.filter((m) => !keptIds.has(m.id)).map((m) => m.id),
      addObjects: state.present.filter((m) => m.id < 0).map((m) => ({ contour: m.contour })),
      adjusted: [] as Array<{ objectId: number; contour: Contour }>,
    };
  }, [state.present, initial]);

  return {
    objects: state.present,
    dirty: state.past.length > 0,
    canUndo: state.past.length > 0,
    canRedo: state.future.length > 0,
    deleteObjects,
    addObject,
    undo: () => dispatch({ type: 'undo' }),
    redo: () => dispatch({ type: 'redo' }),
    reset: () => dispatch({ type: 'reset', initial }),
    payload,
  };
}
