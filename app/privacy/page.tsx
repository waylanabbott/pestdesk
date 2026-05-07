export default function PrivacyPage() {
  return (
    <div className="mx-auto max-w-3xl px-4 py-16 prose prose-sm prose-zinc dark:prose-invert">
      <h1>Privacy Policy</h1>
      <p><em>Last updated: May 7, 2026</em></p>

      <p>This Privacy Policy explains how PestDesk Inc. ("we", "us", "our") collects, uses, and protects information when you use the PestDesk platform ("Service").</p>

      <h2>1. Information We Collect</h2>

      <h3>From Business Accounts (You)</h3>
      <ul>
        <li>Account information: company name, email address, phone number, service area</li>
        <li>Business data: services offered, pricing, scheduling preferences</li>
        <li>Payment information: processed securely by Stripe (we do not store card numbers)</li>
        <li>Google Calendar data: availability and appointment details (when connected)</li>
      </ul>

      <h3>From End Users (Your Customers)</h3>
      <ul>
        <li>Contact information: name, phone number, email address, service address</li>
        <li>Conversation transcripts: chat messages, voice call transcriptions</li>
        <li>Service details: pest type, property size, appointment preferences</li>
      </ul>

      <h2>2. How We Use Information</h2>
      <ul>
        <li>Powering the AI chat and voice agents to qualify leads and book appointments</li>
        <li>Sending appointment confirmations, reminders, and follow-ups via email and SMS</li>
        <li>Providing analytics and reporting to business accounts</li>
        <li>Improving the Service and training AI models (using anonymized, aggregated data only)</li>
        <li>Processing payments and managing subscriptions</li>
      </ul>

      <h2>3. Third-Party Services</h2>
      <p>We use the following third-party services to operate PestDesk:</p>
      <ul>
        <li><strong>Supabase</strong> — database and authentication</li>
        <li><strong>Anthropic (Claude)</strong> — AI conversation engine</li>
        <li><strong>Twilio</strong> — voice calls and SMS messaging</li>
        <li><strong>ElevenLabs</strong> — text-to-speech for voice agent</li>
        <li><strong>Deepgram</strong> — speech-to-text transcription</li>
        <li><strong>Google</strong> — calendar integration and business profile import</li>
        <li><strong>Resend</strong> — transactional email delivery</li>
        <li><strong>Stripe</strong> — payment processing</li>
        <li><strong>Vercel</strong> — application hosting</li>
      </ul>
      <p>Each provider processes data according to their own privacy policies. We only share the minimum data necessary for each service to function.</p>

      <h2>4. Data Retention</h2>
      <ul>
        <li>Business account data is retained for the duration of your subscription plus 30 days after cancellation.</li>
        <li>Lead and conversation data is retained for up to 2 years, after which it is automatically purged.</li>
        <li>You may request deletion of your data at any time by contacting us.</li>
      </ul>

      <h2>5. Data Security</h2>
      <p>We use industry-standard security measures including encryption in transit (TLS), encryption at rest, and role-based access controls. Access to customer data is restricted to authorized personnel and automated systems necessary for Service operation.</p>

      <h2>6. Your Rights</h2>
      <p>Depending on your jurisdiction, you may have the right to:</p>
      <ul>
        <li>Access the personal data we hold about you</li>
        <li>Request correction of inaccurate data</li>
        <li>Request deletion of your data</li>
        <li>Object to or restrict certain processing</li>
        <li>Export your data in a portable format</li>
      </ul>

      <h2>7. California Residents (CCPA)</h2>
      <p>If you are a California resident, you have additional rights under the California Consumer Privacy Act (CCPA). We do not sell personal information. You may request disclosure of what data we collect and request its deletion. To exercise these rights, contact us at the address below.</p>

      <h2>8. Children</h2>
      <p>The Service is not directed at individuals under 18. We do not knowingly collect data from children.</p>

      <h2>9. Changes to This Policy</h2>
      <p>We may update this Privacy Policy from time to time. We will notify you of material changes via email or through the Service.</p>

      <h2>10. Contact</h2>
      <p>For privacy-related questions or data requests, contact us at <a href="mailto:privacy@pestdesk.ai">privacy@pestdesk.ai</a>.</p>
    </div>
  );
}
