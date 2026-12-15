import type { ReactNode } from 'react';
import { TabakLoader } from '../rewards/art';

/** Full-height waiting state: a steaming glass on a turning saucer, with one line of text under it. */
export function Waiting({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="flex min-h-[60vh] flex-col items-center justify-center gap-6 text-center" role="status">
      <TabakLoader size={112} className="text-ink" />
      <div className="flex flex-col gap-2">
        <h1 className="text-h3">{title}</h1>
        {children ? <div className="mx-auto max-w-[46ch] text-muted">{children}</div> : null}
      </div>
    </div>
  );
}
