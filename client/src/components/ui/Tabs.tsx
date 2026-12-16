import type { ReactNode } from 'react';

export interface TabItem<K extends string> {
  key: K;
  label: string;
  icon?: ReactNode;
}

export function Tabs<K extends string>({
  items,
  activeKey,
  onChange
}: {
  items: Array<TabItem<K>>;
  activeKey: K;
  onChange: (key: K) => void;
}) {
  return (
    <div className="border-b border-slate-200">
      <nav
        aria-label="Trip sections"
        className="no-scrollbar -mb-px flex gap-1 overflow-x-auto sm:gap-2"
      >
        {items.map((tab) => {
          const isActive = activeKey === tab.key;
          return (
            <button
              key={tab.key}
              type="button"
              role="tab"
              aria-selected={isActive}
              onClick={() => onChange(tab.key)}
              className={`inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap border-b-2 px-3 py-2.5 text-sm font-medium transition-colors ${
                isActive
                  ? 'border-brand-700 text-brand-800'
                  : 'border-transparent text-slate-500 hover:border-slate-300 hover:text-slate-800'
              }`}
            >
              {tab.icon}
              <span>{tab.label}</span>
            </button>
          );
        })}
      </nav>
    </div>
  );
}
