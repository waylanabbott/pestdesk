export interface StarterTemplate {
  slug: string;
  name: string;
  category: string;
  description: string;
  icon: string;
  body: string;
}

export const STARTER_TEMPLATES: StarterTemplate[] = [
  {
    slug: "general-pest",
    name: "General Pest Control Agreement",
    category: "Residential",
    description:
      "Standard recurring service contract covering common household pests — ants, roaches, spiders, and more.",
    icon: "bug",
    body: `PEST CONTROL SERVICE AGREEMENT

This Pest Control Service Agreement ("Agreement") is entered into as of {{today_date}} by and between:

SERVICE PROVIDER
{{company_name}}
{{company_address}}
Phone: {{company_phone}} | Email: {{company_email}}

CUSTOMER
{{customer_name}}
{{customer_address}}
Phone: {{customer_phone}} | Email: {{customer_email}}

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

1. SCOPE OF SERVICES

The Company agrees to provide {{service_name}} pest control services at the Customer's property listed above. Services include inspection, treatment, and prevention for common household pests including but not limited to ants, cockroaches, spiders, silverfish, and earwigs.

Treatment Frequency: {{service_interval}}
Service Price: {{service_price}} per treatment

2. SERVICE SCHEDULE

Services will begin on {{start_date}}. The Company will schedule treatments during normal business hours and will provide reasonable advance notice to the Customer. The Customer agrees to provide access to the property at scheduled times.

3. CUSTOMER RESPONSIBILITIES

The Customer agrees to:
• Prepare the treatment area as directed by the technician
• Report any pest activity between scheduled visits
• Provide access to interior and exterior areas as needed
• Notify the Company of any changes to the property

4. GUARANTEE & RE-TREATMENTS

If pest activity persists between scheduled treatments, the Company will provide additional service at no charge, provided the Customer has followed all preparation guidelines and maintained an active service plan.

5. PRODUCTS & SAFETY

All products used are EPA-registered and applied by licensed technicians according to label directions. Safety Data Sheets (SDS) are available upon request. The Company carries general liability insurance for all services performed.

6. PAYMENT TERMS

Payment of {{service_price}} is due at the time of each service. The Company accepts credit/debit cards, checks, and electronic payment. Accounts past due by 30 days may be subject to service suspension.

7. TERM & CANCELLATION

This Agreement begins on {{start_date}} and continues on a {{service_interval}} basis until cancelled. Either party may cancel with 30 days' written notice to the other party. No cancellation fees apply.

8. LIABILITY

The Company's liability is limited to re-treatment of the affected area. The Company is not liable for damage to landscaping, personal property, or other items unless caused by negligence on the part of the Company or its employees.

9. AUTHORIZATION

By signing below, the Customer authorizes {{company_name}} to perform pest control services at the property listed above and agrees to the terms of this Agreement.

Customer Signature: ___________________________
Print Name: {{customer_name}}
Date: {{today_date}}`,
  },
  {
    slug: "termite-treatment",
    name: "Termite Treatment & Protection Plan",
    category: "Specialty",
    description:
      "Comprehensive termite inspection, treatment, and annual renewal contract with damage warranty.",
    icon: "tree-pine",
    body: `TERMITE TREATMENT & PROTECTION AGREEMENT

This Termite Treatment & Protection Agreement ("Agreement") is entered into as of {{today_date}} by and between:

SERVICE PROVIDER
{{company_name}}
{{company_address}}
Phone: {{company_phone}} | Email: {{company_email}}

PROPERTY OWNER
{{customer_name}}
{{customer_address}}
Phone: {{customer_phone}} | Email: {{customer_email}}

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

1. TREATMENT OVERVIEW

{{company_name}} will perform a comprehensive termite treatment at the property listed above. The treatment will target subterranean termites using EPA-registered products applied by state-licensed technicians.

Service: {{service_name}}
Treatment Cost: {{service_price}}

2. TREATMENT SPECIFICATIONS

The treatment plan includes:
• Complete property inspection and termite activity assessment
• Liquid treatment and/or bait station installation as appropriate
• Treatment of accessible areas including foundation perimeter, crawl spaces, and affected structures
• Written report detailing findings, treatment applied, and product information

3. ANNUAL PROTECTION PLAN

Following the initial treatment, the Customer may enroll in an annual protection plan that includes:
• Annual re-inspection of the property
• Re-treatment if termite activity is detected
• Transferability to new property owners upon sale of home

Annual renewal begins 12 months from the initial treatment date. Renewal pricing will be provided at the time of service.

4. WARRANTY

{{company_name}} warrants the treated structure against termite re-infestation for a period of one (1) year from the date of treatment, provided:
• The annual protection plan is kept current
• No structural modifications are made without prior notification to the Company
• The Customer reports any signs of termite activity promptly

5. CUSTOMER RESPONSIBILITIES

The Customer agrees to:
• Provide full access to the property for treatment and inspections
• Maintain proper drainage away from the foundation
• Keep wood debris and mulch at least 6 inches from the structure
• Notify the Company before any construction, remodeling, or landscaping changes

6. LIMITATIONS

This Agreement covers subterranean termites only. Drywood termites, carpenter ants, wood-boring beetles, and other wood-destroying organisms are not covered unless specifically added in writing. Pre-existing termite damage is not covered under the warranty.

7. PAYMENT

Initial treatment payment of {{service_price}} is due upon completion of service. Payment plans may be available — ask your service representative.

8. CANCELLATION

Either party may cancel this Agreement with 30 days' written notice. If cancelled within 30 days of treatment, a pro-rated refund will be issued for any unused services.

9. AUTHORIZATION

By signing below, the Property Owner authorizes {{company_name}} to perform termite treatment services at the property listed above.

Property Owner Signature: ___________________________
Print Name: {{customer_name}}
Date: {{today_date}}`,
  },
  {
    slug: "commercial-pest",
    name: "Commercial Pest Management Contract",
    category: "Commercial",
    description:
      "Business-grade IPM contract with compliance documentation, logbook maintenance, and audit support.",
    icon: "building",
    body: `COMMERCIAL PEST MANAGEMENT AGREEMENT

This Commercial Pest Management Agreement ("Agreement") is entered into as of {{today_date}} by and between:

SERVICE PROVIDER
{{company_name}}
{{company_address}}
Phone: {{company_phone}} | Email: {{company_email}}

CLIENT
{{customer_name}}
{{customer_address}}
Phone: {{customer_phone}} | Email: {{customer_email}}

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

1. SCOPE OF SERVICES

{{company_name}} will provide comprehensive Integrated Pest Management (IPM) services at the Client's commercial facility. Services include regular inspection, monitoring, treatment, and documentation as required for commercial pest management compliance.

Service Plan: {{service_name}}
Service Frequency: {{service_interval}}
Service Fee: {{service_price}} per visit

2. INTEGRATED PEST MANAGEMENT APPROACH

Our IPM program prioritizes prevention and uses a multi-step approach:
• Inspection and monitoring of pest activity using traps and visual assessment
• Identification of pest entry points and conducive conditions
• Targeted treatment using EPA-registered products with minimal disruption
• Detailed reporting and documentation for regulatory compliance
• Recommendations for sanitation, exclusion, and structural improvements

3. SERVICE DOCUMENTATION

The Company will maintain a pest management logbook at the facility that includes:
• Service dates and technician information
• Pest activity findings and trends
• Products applied (name, EPA registration number, amount, location)
• Corrective action recommendations
• Bait station and trap monitoring records

This logbook will be available for health department and third-party auditor review at all times.

4. COMPLIANCE SUPPORT

The Company will support the Client's compliance with applicable health, safety, and food safety regulations, including but not limited to FDA, USDA, state health department, and third-party audit requirements (AIB, SQF, BRC as applicable).

5. EMERGENCY SERVICE

The Company will provide emergency response service within 24 hours of notification for urgent pest issues during normal business days.

6. SERVICE SCHEDULE

Services will be performed during mutually agreed-upon hours to minimize disruption to business operations. The Client will designate an on-site contact for coordination.

7. PAYMENT TERMS

Invoices of {{service_price}} per visit will be issued {{service_interval}} and are due within 30 days of the invoice date. A late fee of 1.5% per month may apply to balances over 30 days past due.

8. TERM & RENEWAL

This Agreement begins on {{start_date}} for an initial term of 12 months. The Agreement will automatically renew for successive 12-month periods unless either party provides 60 days' written notice of non-renewal.

9. CANCELLATION

Either party may terminate this Agreement with 60 days' written notice. Early termination within the initial term may be subject to a service reconciliation fee.

10. INSURANCE & LIABILITY

{{company_name}} maintains general liability insurance and workers' compensation coverage. Certificates of insurance are available upon request. The Company's liability is limited to re-treatment and correction of pest issues.

11. AUTHORIZATION

By signing below, the Client authorizes {{company_name}} to perform commercial pest management services at the facility listed above.

Authorized Representative: ___________________________
Print Name: {{customer_name}}
Title: ___________________________
Date: {{today_date}}`,
  },
  {
    slug: "mosquito-control",
    name: "Mosquito & Outdoor Pest Program",
    category: "Seasonal",
    description:
      "Seasonal mosquito and outdoor pest treatment program with recurring yard treatments.",
    icon: "spray-can",
    body: `MOSQUITO & OUTDOOR PEST CONTROL AGREEMENT

This Mosquito & Outdoor Pest Control Agreement ("Agreement") is entered into as of {{today_date}} by and between:

SERVICE PROVIDER
{{company_name}}
{{company_address}}
Phone: {{company_phone}} | Email: {{company_email}}

CUSTOMER
{{customer_name}}
{{customer_address}}
Phone: {{customer_phone}} | Email: {{customer_email}}

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

1. SERVICE DESCRIPTION

{{company_name}} will provide outdoor pest control treatments targeting mosquitoes, ticks, fleas, and other biting insects at the Customer's property.

Service Plan: {{service_name}}
Treatment Frequency: {{service_interval}}
Price Per Treatment: {{service_price}}

2. TREATMENT AREAS

Treatments will cover the following outdoor areas:
• Lawn and landscaped areas
• Perimeter of the home and outbuildings
• Under decks, porches, and covered areas
• Standing water sources (identification and treatment)
• Trees, shrubs, and foliage where mosquitoes harbor

3. TREATMENT METHODS

All treatments use EPA-registered products applied by licensed technicians. Methods may include:
• Barrier spray treatments to foliage and resting areas
• Larvicide application to standing water that cannot be eliminated
• Granular treatments to lawn and landscape areas
• Recommendations for eliminating breeding sites

4. SERVICE SCHEDULE

Treatments will begin on {{start_date}} and continue on a {{service_interval}} basis through the active mosquito season. Treatments are weather-dependent — if conditions require rescheduling, the Company will contact the Customer to arrange an alternative date.

5. WHAT TO EXPECT

• Treatments are most effective 24-48 hours after application
• Watering and rain may reduce effectiveness — the Company will reschedule if heavy rain is forecast within 24 hours
• Customers should remain off treated areas until dry (typically 30-60 minutes)
• Results improve with each successive treatment as mosquito populations are reduced

6. GUARANTEE

If mosquito activity is not significantly reduced within 48 hours of a treatment, the Company will re-treat affected areas at no additional charge. Contact us at {{company_phone}} to schedule.

7. PAYMENT

Payment of {{service_price}} is due at the time of each treatment. Seasonal packages with prepayment discounts may be available.

8. CANCELLATION

Either party may cancel with 14 days' written notice. Prepaid seasonal packages will be refunded on a pro-rated basis for unused treatments.

9. AUTHORIZATION

By signing below, the Customer authorizes {{company_name}} to perform outdoor pest control treatments at the property listed above.

Customer Signature: ___________________________
Print Name: {{customer_name}}
Date: {{today_date}}`,
  },
  {
    slug: "wildlife-removal",
    name: "Wildlife Removal & Exclusion Agreement",
    category: "Specialty",
    description:
      "One-time or recurring wildlife trapping, removal, and exclusion work with entry-point sealing.",
    icon: "squirrel",
    body: `WILDLIFE REMOVAL & EXCLUSION AGREEMENT

This Wildlife Removal & Exclusion Agreement ("Agreement") is entered into as of {{today_date}} by and between:

SERVICE PROVIDER
{{company_name}}
{{company_address}}
Phone: {{company_phone}} | Email: {{company_email}}

PROPERTY OWNER
{{customer_name}}
{{customer_address}}
Phone: {{customer_phone}} | Email: {{customer_email}}

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

1. SCOPE OF WORK

{{company_name}} will perform wildlife inspection, trapping/removal, and exclusion services at the Customer's property as described below.

Service: {{service_name}}
Service Fee: {{service_price}}

2. INSPECTION

The Company will conduct a thorough inspection of the property to:
• Identify wildlife species present and evidence of activity
• Locate entry points, nesting areas, and damage
• Assess the extent of infestation and potential health/safety concerns
• Provide a detailed written report of findings and recommended actions

3. REMOVAL SERVICES

Wildlife removal will be conducted in compliance with all applicable state and local wildlife regulations. Methods may include:
• Live trapping with humane, appropriately sized traps
• One-way exclusion devices to allow animals to exit without re-entry
• Direct removal when safe and legally permitted

All trapped animals will be handled and relocated or dispatched in accordance with state wildlife regulations.

4. EXCLUSION WORK

Following removal, the Company will seal identified entry points using professional-grade materials including:
• Galvanized steel mesh and hardware cloth
• Metal flashing and sheet metal
• Expanding foam and sealants (for non-chewable applications)
• Chimney caps, vent covers, and soffit repairs as needed

5. CLEANUP & SANITATION

If requested, the Company can provide cleanup of contaminated insulation, droppings, and nesting materials. Sanitation services are quoted separately and may include:
• Removal and replacement of contaminated insulation
• Disinfection of affected areas
• Odor neutralization treatment

6. WARRANTY

Exclusion work is warranted for a period of one (1) year from the date of completion. If wildlife re-enters through a sealed entry point during the warranty period, the Company will re-seal the area at no additional charge.

This warranty does not cover:
• New entry points created by the animal
• Damage caused by the property owner or third parties
• Areas not included in the original exclusion scope

7. LIMITATIONS

• The Company cannot guarantee capture of all target animals within a specific timeframe
• Some wildlife situations may require multiple visits
• The Company is not responsible for damage caused by wildlife prior to or during the removal process
• Permits may be required for certain species — the Company will advise if applicable

8. PAYMENT

Payment of {{service_price}} is due upon completion of services. For multi-visit projects, a deposit may be required with the balance due upon completion.

9. AUTHORIZATION

By signing below, the Property Owner authorizes {{company_name}} to perform wildlife removal and exclusion services at the property listed above.

Property Owner Signature: ___________________________
Print Name: {{customer_name}}
Date: {{today_date}}`,
  },
  {
    slug: "one-time-service",
    name: "One-Time Service Agreement",
    category: "Residential",
    description:
      "Simple single-visit treatment contract for one-time pest control jobs — cleanouts, move-ins, events.",
    icon: "clipboard-check",
    body: `ONE-TIME PEST CONTROL SERVICE AGREEMENT

This One-Time Service Agreement ("Agreement") is entered into as of {{today_date}} by and between:

SERVICE PROVIDER
{{company_name}}
{{company_address}}
Phone: {{company_phone}} | Email: {{company_email}}

CUSTOMER
{{customer_name}}
{{customer_address}}
Phone: {{customer_phone}} | Email: {{customer_email}}

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

1. SERVICE DESCRIPTION

{{company_name}} will provide a one-time pest control treatment at the Customer's property as described:

Service: {{service_name}}
Service Date: {{start_date}}
Service Fee: {{service_price}}

2. TREATMENT DETAILS

The treatment will include:
• Inspection of the property for pest activity and conducive conditions
• Targeted treatment of affected areas using EPA-registered products
• Interior and/or exterior application as appropriate
• Post-treatment recommendations for the Customer

3. PREPARATION

The Customer agrees to prepare the treatment area as instructed, which may include:
• Clearing items away from walls and baseboards
• Covering or removing food, dishes, and pet bowls
• Securing pets during treatment
• Providing access to all areas requiring treatment

4. AFTER TREATMENT

• Treated surfaces should not be cleaned for at least 24 hours
• Increased pest activity may be observed for 7-14 days following treatment as pests contact treated surfaces — this is normal
• If significant pest activity continues beyond 14 days, contact {{company_name}} at {{company_phone}}

5. FOLLOW-UP

This is a one-time service. For ongoing protection, ask your technician about our recurring service plans. A follow-up treatment can be scheduled separately if needed.

6. PAYMENT

Payment of {{service_price}} is due at the time of service.

7. LIABILITY

All products used are EPA-registered and applied according to label directions by licensed technicians. The Company is not liable for damage to personal property unless caused by Company negligence. The Company carries general liability insurance.

8. AUTHORIZATION

By signing below, the Customer authorizes {{company_name}} to perform pest control services at the property listed above on the date specified.

Customer Signature: ___________________________
Print Name: {{customer_name}}
Date: {{today_date}}`,
  },
];
