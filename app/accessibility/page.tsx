import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Accessibility Statement | PestDesk",
};

export default function AccessibilityPage() {
  return (
    <div className="prose mx-auto max-w-3xl px-4 py-12 wrap-anywhere sm:py-16">
      <h1>Accessibility Statement</h1>
      <p><em>Last updated: December 1, 2026</em></p>

      <p>PestDesk Inc. wants everyone to be able to use PestDesk, including the pest control businesses who run it and the homeowners who use our chat widget, payment pages and signing pages.</p>

      <h2>1. Our Goal</h2>
      <p>We aim to meet the Web Content Accessibility Guidelines (WCAG) 2.2, Level AA. These guidelines explain how to make web content easier to use for people with disabilities, including people who use screen readers, keyboard-only navigation, magnification or voice control.</p>

      <h2>2. What We Do</h2>
      <ul>
        <li>Build pages with semantic HTML, labelled form fields and visible focus indicators</li>
        <li>Keep text contrast readable and avoid using color alone to carry meaning</li>
        <li>Make the main flows usable by keyboard: signing in, paying an invoice, signing an agreement and using the chat widget</li>
        <li>Respect reduced-motion settings in animated parts of the site</li>
        <li>Check new features for accessibility before release</li>
      </ul>

      <h2>3. Known Limitations</h2>
      <p>Some parts of PestDesk may not yet fully meet WCAG 2.2 AA. Content from third parties, such as the Stripe payment form and Google sign-in screens, is provided by those companies and follows their own accessibility practices. We are working to find and fix remaining issues.</p>

      <h2>4. Feedback and Help</h2>
      <p>If something on PestDesk is hard to use, or you need information in a different format, contact us at <a href="mailto:support@pestdesk.ai">support@pestdesk.ai</a>. Please tell us the page and what you were trying to do. We aim to respond within 5 business days.</p>

      <h2>5. Changes to This Statement</h2>
      <p>We will update this statement as we improve PestDesk.</p>
    </div>
  );
}
