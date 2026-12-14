import { Modal } from '../ui/Modal';

const GROUPS: Array<{ title: string; rows: Array<[string[], string]> }> = [
  { title: 'Everywhere', rows: [[['Ctrl', 'K'], 'Open the command palette'], [['?'], 'Show this sheet']] },
  { title: 'Results viewer', rows: [
    [['E'], 'Toggle edit mode'], [['S'], 'Select tool'], [['A'], 'Add-object tool'],
    [['Del'], 'Delete selected object'], [['Ctrl', 'Z'], 'Undo'], [['Ctrl', 'Y'], 'Redo'],
    [['O'], 'Show / hide outlines'], [['M'], 'Show / hide mask'], [['L'], 'Show / hide ID labels'],
    [['F'], 'Fit image to view'], [['N'], 'Jump to next suspect object'], [['G'], 'Open the guide'],
  ] },
  { title: 'Pipeline Lab', rows: [[['←'], 'Previous step'], [['→'], 'Next step']] },
];

export function ShortcutsModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  return (
    <Modal open={open} onClose={onClose} title="Keyboard shortcuts" description="Work faster without leaving the keyboard." size="md">
      <div className="space-y-5">
        {GROUPS.map((g) => (
          <div key={g.title}>
            <p className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">{g.title}</p>
            <ul className="space-y-1.5">
              {g.rows.map(([keys, label]) => (
                <li key={label} className="flex items-center justify-between rounded-lg px-2 py-1 text-sm text-foreground/85 hover:bg-muted">
                  {label}
                  <span className="flex gap-1">
                    {keys.map((k) => (
                      <kbd key={k} className="kbd !text-xs">{k}</kbd>
                    ))}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </Modal>
  );
}
