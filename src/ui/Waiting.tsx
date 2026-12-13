import type { ReactNode } from 'react';
import { TeaGlass } from './icons';

/** Full-height waiting state: the steaming tea glass with one line of text under it. */
export function Waiting({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="flex min-h-[60vh] flex-col items-center justify-center gap-6 text-center" role="status">
      <TeaGlass size={56} steam className="text-ink" />
      <div className="flex flex-col gap-2">
        <h1 className="text-h3">{title}</h1>
        {children ? <div className="mx-auto max-w-[46ch] text-muted">{children}</div> : null}
      </div>
    </div>
  );
}
