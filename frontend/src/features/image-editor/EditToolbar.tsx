import { MousePointer2, Pentagon, PlusCircle, Redo2, RotateCcw, Save, Trash2, Undo2 } from 'lucide-react';
import { Button } from '../../components/ui/Button';
import { cn } from '../../lib/cn';

export type Tool = 'select' | 'add' | 'polygon';

export function EditToolbar({
  tool,
  onTool,
  canDelete,
  onDelete,
  canUndo,
  canRedo,
  onUndo,
  onRedo,
  dirty,
  onReset,
  onSave,
}: {
  tool: Tool;
  onTool: (t: Tool) => void;
  canDelete: boolean;
  onDelete: () => void;
  canUndo: boolean;
  canRedo: boolean;
  onUndo: () => void;
  onRedo: () => void;
  dirty: boolean;
  onReset: () => void;
  onSave: () => void;
}) {
  const toolBtn = (t: Tool, label: string, icon: React.ReactNode) => (
    <button
      type="button"
      onClick={() => onTool(t)}
      aria-pressed={tool === t}
      className={cn(
        'flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-sm font-medium transition',
        tool === t ? 'bg-[var(--sage)] text-foreground' : 'text-foreground/85 hover:bg-muted',
      )}
    >
      {icon}
      {label}
    </button>
  );
  return (
    <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-border bg-muted p-2">
      <div className="glass-pill flex p-1">
        {toolBtn('select', 'Select', <MousePointer2 className="h-4 w-4" />)}
        {toolBtn('add', 'Ellipse', <PlusCircle className="h-4 w-4" />)}
        {toolBtn('polygon', 'Polygon', <Pentagon className="h-4 w-4" />)}
      </div>
      <Button size="sm" variant="danger" icon={<Trash2 className="h-3.5 w-3.5" />} disabled={!canDelete} onClick={onDelete}>
        Delete
      </Button>
      <div className="flex gap-1">
        <Button size="sm" variant="ghost" aria-label="Undo" title="Undo (Ctrl+Z)" disabled={!canUndo} onClick={onUndo} icon={<Undo2 className="h-4 w-4" />} />
        <Button size="sm" variant="ghost" aria-label="Redo" title="Redo (Ctrl+Y)" disabled={!canRedo} onClick={onRedo} icon={<Redo2 className="h-4 w-4" />} />
        <Button size="sm" variant="ghost" aria-label="Reset changes" title="Reset all changes" disabled={!dirty} onClick={onReset} icon={<RotateCcw className="h-4 w-4" />} />
      </div>
      <div className="ml-auto flex items-center gap-3">
        {tool === 'add' && <span className="hidden text-xs text-lime-800 sm:inline">Drag on the image to draw an ellipse</span>}
        {tool === 'polygon' && <span className="hidden text-xs text-lime-800 sm:inline">Click points to trace a boundary; Enter or click first point to close</span>}
        <Button size="sm" variant="primary" disabled={!dirty} onClick={onSave} icon={<Save className="h-3.5 w-3.5" />}>
          Save as new version
        </Button>
      </div>
    </div>
  );
}
