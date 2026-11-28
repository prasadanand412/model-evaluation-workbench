import { GuideLinks } from './GuideLinks';

type OnboardingProps = {
  onStart?: (mode: 'single' | 'comparison') => void;
};

export function Onboarding({ onStart }: OnboardingProps) {
  return (
    <section className="onboarding" id="onboarding" aria-labelledby="onboarding-title">
      <section className="onboarding-stage">
        <span className="onboarding-rail onboarding-rail-left" aria-hidden="true">
          WORKFLOW
        </span>
        <ol className="onboarding-rail onboarding-rail-right" aria-hidden="true">
          <li>01</li>
          <li>02</li>
          <li>03</li>
        </ol>
        <div className="onboarding-center">
          <p className="onboarding-kicker">FOR BINARY CLASSIFICATION</p>
          <h2 id="onboarding-title">
            <span className="onboarding-title-line">There’s more</span>{' '}
            <span className="onboarding-title-accent">behind the score.</span>
          </h2>
          <p className="onboarding-description">
            For students, educators, and ML practitioners inspecting saved
            predictions. Adjust a threshold, read a confusion matrix, or find
            what a new model fixed and where it made new mistakes.
          </p>
          <div className="onboarding-actions">
            <button
              className="onboarding-primary"
              disabled={!onStart}
              onClick={() => onStart?.('single')}
            >
              Open the workbench <span aria-hidden="true">↗</span>
            </button>
            <button
              className="onboarding-link"
              disabled={!onStart}
              onClick={() => onStart?.('comparison')}
            >
              Compare two models <span aria-hidden="true">→</span>
            </button>
          </div>
          <p className="onboarding-privacy">
            Start as a guest. Your prediction files stay on your device.
          </p>
        </div>
      </section>

      <section className="onboarding-guide" aria-label="Getting started">
        <div className="onboarding-guide-step">
          <span>01</span>
          <div>
            <strong>Bring your predictions</strong>
            <p>Import a CSV with example IDs, labels, and scores.</p>
          </div>
        </div>
        <div className="onboarding-guide-step">
          <span>02</span>
          <div>
            <strong>Look at the details</strong>
            <p>Adjust the threshold and inspect individual outcomes.</p>
          </div>
        </div>
        <div className="onboarding-guide-step">
          <span>03</span>
          <div>
            <strong>Compare what changed</strong>
            <p>Find the examples one model fixed or got wrong.</p>
          </div>
        </div>
      </section>

      <footer className="onboarding-footer">
        <span>MADE FOR CURIOUS MINDS</span>
        <GuideLinks />
        <span>NO ACCOUNT REQUIRED</span>
      </footer>
    </section>
  );
}
