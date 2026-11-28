import { useEffect, useRef, useState } from 'react';

type BackgroundModule = {
  startBackground(
    canvas: HTMLCanvasElement,
    video: HTMLVideoElement,
    play: HTMLButtonElement,
    onFailure: () => void,
  ): () => void;
};

function AnimatedBackground({
  onFailure,
}: {
  onFailure: (failed: boolean) => void;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const video = useRef<HTMLVideoElement>(null);
  const play = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    let stopped = false;
    let dispose: (() => void) | undefined;
    let timer: number | undefined;
    let frame: number;
    async function start() {
      if (document.hidden || stopped) return;
      document.removeEventListener('visibilitychange', schedule);
      try {
        const url = new URL(
          import.meta.env.BASE_URL + 'block-print.js',
          document.baseURI,
        ).href;
        const renderer: BackgroundModule = await import(/* @vite-ignore */ url);
        if (!stopped && canvas.current && video.current && play.current) {
          dispose = renderer.startBackground(
            canvas.current,
            video.current,
            play.current,
            () => onFailure(true),
          );
        }
      } catch {
        if (!stopped) onFailure(true);
      }
    }
    function schedule() {
      if (document.hidden) return;
      cancelAnimationFrame(frame);
      clearTimeout(timer);
      frame = requestAnimationFrame(() => {
        timer = window.setTimeout(() => void start(), 0);
      });
    }
    document.addEventListener('visibilitychange', schedule);
    schedule();
    return () => {
      stopped = true;
      document.removeEventListener('visibilitychange', schedule);
      cancelAnimationFrame(frame);
      clearTimeout(timer);
      dispose?.();
    };
  }, [onFailure]);
  return (
    <>
      <canvas id="stage" ref={canvas} aria-hidden="true" />
      <video
        id="source"
        ref={video}
        data-src={import.meta.env.BASE_URL + 'sakura-source.mp4'}
        muted
        loop
        playsInline
        preload="none"
        aria-hidden="true"
      />
      <button ref={play} type="button" className="play-fallback" hidden>
        Play background
      </button>
    </>
  );
}

export function Background({
  onFailure,
  staticOnly,
}: {
  onFailure: (failed: boolean) => void;
  staticOnly: boolean;
}) {
  const [preference] = useState(() =>
    matchMedia('(prefers-reduced-motion: reduce)'),
  );
  const [reduced, setReduced] = useState(preference.matches);
  useEffect(() => {
    const update = () => setReduced(preference.matches);
    preference.addEventListener('change', update);
    update();
    return () => preference.removeEventListener('change', update);
  }, [preference]);
  return (
    <>
      <div className="static-backdrop" aria-hidden="true" />
      {!reduced && !staticOnly && <AnimatedBackground onFailure={onFailure} />}
    </>
  );
}
