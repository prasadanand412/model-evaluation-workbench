import { BrandMark } from './BrandMark';

export function SiteHeader() {
  return (
    <header className="onboarding-topbar">
      <span className="onboarding-brand">
        <BrandMark className="site-brandmark" />
        MODEL EVALUATION <span> / </span> WORKBENCH
      </span>
      <span className="onboarding-topbar-note">
        A TOOL FOR LOOKING CLOSER
        <span className="onboarding-signal" aria-hidden="true" />
      </span>
    </header>
  );
}
