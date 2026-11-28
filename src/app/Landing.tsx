import { useEffect, useRef } from 'react';

export function Landing({ focusTitle }: { focusTitle: boolean }) {
  const title = useRef<HTMLHeadingElement>(null);
  useEffect(() => { if (focusTitle) title.current?.focus(); }, [focusTitle]);
  return (
    <section className="landing" id="landing" aria-labelledby="landing-title">
      <div className="landing-inner">
        <p className="landing-kicker">LOCAL · PRIVATE · OPEN SOURCE</p>
        <h1 id="landing-title" tabIndex={-1} ref={title}>
          A score is a summary.
          <br />
          <span> The examples are the story.</span>
        </h1>
        <p className="landing-description">
          Evaluate a binary classifier from a CSV, or compare two models on
          the same examples to see which mistakes changed.
        </p>
        <a className="landing-scroll" href="#onboarding">
          Scroll to the workbench <span aria-hidden="true">↓</span>
        </a>
      </div>
      <p className="landing-index" aria-hidden="true">
        01 — LANDING / 02 — ONBOARDING
      </p>
    </section>
  );
}
