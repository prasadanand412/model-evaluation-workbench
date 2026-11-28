import { Component, useEffect, useRef, type ReactNode } from 'react';

export function ReleaseFallback({
  media,
  onRecover,
}: {
  media?: boolean;
  onRecover: () => void;
}) {
  const title = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    title.current?.focus();
  }, []);
  return (
    <main className="release-fallback" aria-labelledby="release-title">
      <h1 id="release-title" ref={title} tabIndex={-1}>
        {media
          ? 'The background is unavailable.'
          : 'The workbench could not continue.'}
      </h1>
      <p>
        {media
          ? 'You can still evaluate and compare your models with a static background.'
          : 'Reload the workbench to start again. You’ll need to import your CSV files again.'}
      </p>
      <button onClick={onRecover}>
        {media ? 'Continue without animation' : 'Reload the workbench'}
      </button>
    </main>
  );
}

export class ReleaseBoundary extends Component<
  { children: ReactNode },
  { failed: boolean }
> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    return this.state.failed ? (
      <ReleaseFallback onRecover={() => window.location.reload()} />
    ) : (
      this.props.children
    );
  }
}
