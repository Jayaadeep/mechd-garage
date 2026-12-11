import { BRAND } from '../../brand';
import { useStudioStore } from '../../store/useStudioStore';
import { Kbd, Modal } from '../ui';

const SHORTCUT_GROUPS: {
  title: string;
  items: { keys: string[]; desc: string }[];
}[] = [
  {
    title: 'Navigation & Modes',
    items: [
      { keys: ['⌘/Ctrl', 'K'], desc: 'Open Command Palette' },
      { keys: ['1'], desc: 'Switch to Sketch CAD' },
      { keys: ['2'], desc: 'Switch to Paint & Livery' },
      { keys: ['3'], desc: 'Switch to Power Unit Dyno' },
      { keys: ['4'], desc: 'Switch to Aero 300 Sim' },
      { keys: ['?'], desc: 'Toggle Keyboard Shortcuts' },
    ],
  },
  {
    title: 'Editing & Docks',
    items: [
      { keys: ['⌘/Ctrl', 'Z'], desc: 'Undo last parameter edit' },
      { keys: ['⌘/Ctrl', '⇧', 'Z'], desc: 'Redo parameter edit' },
      { keys: ['['], desc: 'Collapse / expand Builder dock' },
      { keys: [']'], desc: 'Collapse / expand Telemetry dock' },
      { keys: ['Space'], desc: 'Play / Pause simulation' },
    ],
  },
];

export function ShortcutsModal() {
  const open = useStudioStore((s) => s.shortcutsOpen);
  const setShellState = useStudioStore((s) => s.setShellState);

  return (
    <Modal
      open={open}
      onClose={() => setShellState({ shortcutsOpen: false })}
      title="Keyboard Shortcuts"
      subtitle={`Navigate ${BRAND.name} Studio without leaving the keyboard.`}
      maxWidth="max-w-lg"
    >
      <div className="space-y-4">
        {SHORTCUT_GROUPS.map((grp) => (
          <div key={grp.title} className="space-y-2">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-[var(--mf-text-subtle)]">
              {grp.title}
            </div>
            <div className="divide-y divide-[var(--mf-border)] rounded-[var(--mf-radius-md)] border border-[var(--mf-border)] bg-[var(--mf-bg-1)]">
              {grp.items.map((item) => (
                <div
                  key={item.desc}
                  className="flex items-center justify-between px-3 py-2 text-xs"
                >
                  <span className="text-[var(--mf-text-muted)]">{item.desc}</span>
                  <div className="flex items-center gap-1">
                    {item.keys.map((k) => (
                      <Kbd key={k}>{k}</Kbd>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
    </Modal>
  );
}
