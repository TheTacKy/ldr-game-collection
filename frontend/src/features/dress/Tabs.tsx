import { useRef, type KeyboardEvent, type ReactNode } from 'react';

interface Props<T extends string> {
  label: string;
  tabs: readonly { id: T; name: string }[];
  open: T;
  onOpen: (id: T) => void;
  children: ReactNode;
}

/** One section at a time. The arrow keys go from one to the next, and Tab goes into the open one. */
export function Tabs<T extends string>({ label, tabs, open, onOpen, children }: Props<T>) {
  const list = useRef<HTMLDivElement>(null);
  function onKey(event: KeyboardEvent) {
    const at = tabs.findIndex((tab) => tab.id === open),
      last = tabs.length - 1;
    const keys: Record<string, number> = {
      ArrowRight: at === last ? 0 : at + 1,
      ArrowLeft: at === 0 ? last : at - 1,
      Home: 0,
      End: last,
    };
    const to = keys[event.key];
    if (to === undefined) return;
    event.preventDefault();
    onOpen(tabs[to]!.id);
    list.current?.querySelectorAll('button')[to]?.focus();
  }
  return (
    <div className="tabs">
      <div className="tab-list" role="tablist" aria-label={label} ref={list} onKeyDown={onKey}>
        {tabs.map(({ id, name }) => (
          <button
            type="button"
            role="tab"
            key={id}
            id={`tab-${id}`}
            aria-selected={open === id}
            aria-controls="tab-panel"
            tabIndex={open === id ? 0 : -1}
            onClick={() => onOpen(id)}
          >
            {name}
          </button>
        ))}
      </div>
      <div className="tab-panel" role="tabpanel" id="tab-panel" aria-labelledby={`tab-${open}`} key={open}>
        {children}
      </div>
    </div>
  );
}
