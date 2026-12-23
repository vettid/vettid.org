// Single source of truth for site navigation (header dropdowns, mobile
// slide-out menu, footer link line). scripts/sync-nav.mjs renders this into
// every website/**/*.html page between <!-- nav:* --> markers; `npm run
// check:site` fails if any page drifts from it.
//
// Rules encoded here (see local/WEBSITE-EXPANSION-PLAN.md §5):
// - "Privacy Resources" parent label itself links to /playbooks/ — the
//   playbooks must never be more than one interaction away.
// - A parent's own page that is not among its children has a `landing`
//   label: the slide-out menu's group headings are not links, so it lists
//   the page first under the heading.
// - Parents without a natural landing page get `href: null` and render as
//   <button> (dropdown only, nothing to navigate to).
// - Entries are added here only once their page exists — check-site.mjs
//   fails on links to files that don't exist yet. The other way round it
//   fails for a page no link leads to (unless the page is `noindex`).
// - The playbooks carry their own copy of this menu (vettid-playbooks,
//   src/layouts/Base.astro): change both.

export const NAV = [
  {
    label: 'Privacy Resources',
    href: '/playbooks/',
    children: [
      { label: 'Playbooks', href: '/playbooks/' },
      { label: 'Tools We Trust', href: '/tools-we-trust' },
    ],
  },
  {
    label: 'Technology',
    href: null,
    children: [
      { label: 'Use Cases', href: '/use-cases' },
      { label: 'Build on VettID', href: '/build' },
      { label: 'Security', href: '/security' },
      { label: 'Vault Releases', href: '/security/releases/' },
      { label: 'Open Source', href: '/open-source' },
      { label: 'Get the App', href: '/download/' },
    ],
  },
  {
    label: 'AI',
    href: '/ai',
    landing: 'VettID and AI',
    children: [
      { label: 'LEASH', href: '/ai/leash' },
      { label: 'AAIF Membership', href: '/ai/aaif' },
      { label: 'How We Use AI', href: '/ai/how-we-use-ai' },
    ],
  },
  {
    label: 'About',
    href: null,
    children: [
      { label: 'Why VettID', href: '/why' },
      { label: 'About', href: '/about' },
      { label: 'Contact', href: '/contact' },
    ],
  },
];

// Footer link line (order preserved). External links get target/rel handling
// in the renderer.
export const FOOTER_LINKS = [
  { label: 'Home', href: '/' },
  { label: 'Why VettID', href: '/why' },
  { label: 'About', href: '/about' },
  { label: 'Contact', href: '/contact' },
  { label: 'Playbooks', href: '/playbooks/' },
  { label: 'Tools We Trust', href: '/tools-we-trust' },
  { label: 'Use Cases', href: '/use-cases' },
  { label: 'Security', href: '/security' },
  { label: 'LEASH', href: '/ai/leash' },
  { label: 'Open Source', href: '/open-source' },
  { label: 'Get the App', href: '/download/' },
  { label: 'Privacy', href: '/privacy' },
  { label: 'Terms', href: '/terms' },
  { label: 'GitHub', href: 'https://github.com/vettid', external: true },
];
