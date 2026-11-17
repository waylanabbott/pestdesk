// The one definition of an overdue invoice: it has been sent, it is not paid
// or void, and its due date is before today in the company's timezone.
// `today` is a YYYY-MM-DD day key from dayKey(new Date(), company.timezone).
//
// The stored status is only ever moved to "overdue" by the late-fee cron, so
// screens must not read it to decide this. They call these helpers instead.

interface DatedInvoice {
  status: string;
  due_date: string | null;
}

// Stored statuses an unpaid, sent invoice can have.
export const OPEN_INVOICE_STATUSES = ["sent", "overdue"];

export function isInvoiceOverdue(invoice: DatedInvoice, today: string): boolean {
  return (
    OPEN_INVOICE_STATUSES.includes(invoice.status) &&
    !!invoice.due_date &&
    invoice.due_date < today
  );
}

// Whole days past the due date; 0 when the invoice is not overdue.
export function daysOverdue(invoice: DatedInvoice, today: string): number {
  if (!isInvoiceOverdue(invoice, today) || !invoice.due_date) return 0;
  const toUtc = (key: string) => {
    const [y, m, d] = key.split("-").map(Number);
    return Date.UTC(y, m - 1, d);
  };
  return Math.round((toUtc(today) - toUtc(invoice.due_date)) / 86400000);
}

// The status to show: "overdue" when the check says so, "sent" for an open
// invoice that is not past due, otherwise the stored status.
export function displayInvoiceStatus(invoice: DatedInvoice, today: string): string {
  if (!OPEN_INVOICE_STATUSES.includes(invoice.status)) return invoice.status;
  return isInvoiceOverdue(invoice, today) ? "overdue" : "sent";
}
