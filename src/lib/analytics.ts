import posthog from 'posthog-js';

// The named events behind the site's funnels, on top of the pageviews and
// clicks PostHog captures by itself. They're anonymous: never pass a name or
// an email. PostHog only runs on temipinheiro.com (instrumentation-client.ts),
// so anywhere else these do nothing.
export type AnalyticsEvent =
  | 'intake_opened'
  | 'intake_submitted'
  | 'prognosis_shown'
  | 'prognosis_failed'
  | 'intake_email_left'
  | 'icp_opened'
  | 'icp_submitted'
  | 'icp_shown'
  | 'icp_failed'
  | 'icp_copied'
  | 'icp_step'
  | 'icp_emailed'
  | 'icp_list_joined'
  | 'icp_mariposa_clicked'
  | 'icp_quiet_edge_clicked'
  | 'call_booked'
  | 'guide_checkout_opened'
  | 'guide_purchased'
  | 'chapter_one_downloaded'
  | 'list_joined';

// Properties are for counts and positions only (which screen, which band),
// never anything a person typed.
type Properties = Record<string, string | number | boolean>;

export const track = (event: AnalyticsEvent, properties?: Properties) => {
  if (posthog.__loaded) posthog.capture(event, properties);
};
