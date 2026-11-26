// @summary Dummy content for the guided "Launch your first test" onboarding track.

export type FirstTestStepId =
  | "add-site"
  | "install-code"
  | "verify"
  | "configure"
  | "launch";

export type FirstTestStep = {
  id: FirstTestStepId;
  title: string;
  hint: string;
  duration: string;
};

export const FIRST_TEST_STEPS: FirstTestStep[] = [
  {
    id: "add-site",
    title: "Add your website",
    hint: "Tell us where your test will run.",
    duration: "1 min",
  },
  {
    id: "install-code",
    title: "Install SmartCode",
    hint: "Paste one snippet in the <head> of your site.",
    duration: "3 min",
  },
  {
    id: "verify",
    title: "Verify installation",
    hint: "We check your site can talk to Wingify.",
    duration: "1 min",
  },
  {
    id: "configure",
    title: "Set up your test",
    hint: "Pick a test type, a page and a goal.",
    duration: "3 min",
  },
  {
    id: "launch",
    title: "Review and launch",
    hint: "Check everything and start the test.",
    duration: "1 min",
  },
];

export type FirstTestType = "ab" | "split" | "mvt";

export const FIRST_TEST_TYPES: { id: FirstTestType; label: string; hint: string }[] = [
  { id: "ab", label: "A/B test", hint: "Change elements on one page with the visual editor." },
  { id: "split", label: "Split URL", hint: "Send visitors to two different page URLs." },
  { id: "mvt", label: "Multivariate", hint: "Test combinations of several changes at once." },
];

export const FIRST_TEST_GOALS: { id: string; label: string; hint: string }[] = [
  { id: "clicks-cta", label: "Clicks on the main CTA", hint: "Best for a first test — fast signal." },
  { id: "form-submit", label: "Form submissions", hint: "Lead forms, sign-ups, demo requests." },
  { id: "page-visit", label: "Visits to a thank-you page", hint: "Counts completed journeys." },
  { id: "revenue", label: "Revenue", hint: "Needs an e-commerce integration." },
];

export const SUGGESTED_DOMAIN = "www.acme-store.com";

export const SMARTCODE_SNIPPET = `<!-- Start Wingify SmartCode -->
<script type="text/javascript" id="wingify-smartcode">
  window._wfy_account_id = 918204;
  window._wfy_code = (function(){ /* … */ })();
</script>
<!-- End Wingify SmartCode -->`;

export function stepIndex(id: FirstTestStepId): number {
  return FIRST_TEST_STEPS.findIndex((step) => step.id === id);
}
