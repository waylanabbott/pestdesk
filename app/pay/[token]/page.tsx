import { createServiceClient } from "@/lib/supabase/server";
import { notFound } from "next/navigation";
import { PaymentForm } from "./payment-form";
import { CheckCircle2 } from "lucide-react";

export default async function PayPage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;
  const supabase = createServiceClient();

  const { data: invoice } = await supabase
    .from("invoices")
    .select(
      `*,
       customers!inner(first_name, last_name, email),
       companies!inner(name, phone, stripe_connect_account_id),
       invoice_line_items(*)`
    )
    .eq("payment_token", token)
    .single();

  if (!invoice) notFound();

  const customer = invoice.customers as any;
  const company = invoice.companies as any;
  const lineItems = (invoice.invoice_line_items as any[]) ?? [];
  const amountDue = invoice.total - (invoice.amount_paid ?? 0);
  const isPaid = invoice.status === "paid" || amountDue <= 0;

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="mx-auto max-w-lg px-4 py-8">
        <div className="mb-6 text-center">
          <h1 className="text-lg font-semibold text-gray-900">
            {company.name}
          </h1>
          {company.phone && (
            <p className="text-sm text-gray-500">{company.phone}</p>
          )}
        </div>

        <div className="rounded-lg border bg-white shadow-sm">
          <div className="border-b px-6 py-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-500">
                  Invoice {invoice.invoice_number}
                </p>
                <p className="text-sm text-gray-500">
                  {customer.first_name} {customer.last_name}
                </p>
              </div>
              <div className="text-right">
                <p className="text-2xl font-bold">
                  ${amountDue.toFixed(2)}
                </p>
                <p className="text-xs text-gray-500">
                  {isPaid ? "Paid" : "Amount Due"}
                </p>
              </div>
            </div>
          </div>

          <div className="px-6 py-4 space-y-2">
            {lineItems.map((item: any, i: number) => (
              <div
                key={i}
                className="flex items-center justify-between text-sm"
              >
                <span className="text-gray-700">{item.description}</span>
                <span className="font-medium">
                  ${(item.unit_price * item.quantity).toFixed(2)}
                </span>
              </div>
            ))}

            <div className="border-t pt-2 mt-2 space-y-1">
              <div className="flex justify-between text-sm text-gray-500">
                <span>Subtotal</span>
                <span>${invoice.subtotal.toFixed(2)}</span>
              </div>
              {invoice.tax_amount > 0 && (
                <div className="flex justify-between text-sm text-gray-500">
                  <span>
                    Tax ({(invoice.tax_rate * 100).toFixed(1)}%)
                  </span>
                  <span>${invoice.tax_amount.toFixed(2)}</span>
                </div>
              )}
              <div className="flex justify-between font-semibold border-t pt-1">
                <span>Total</span>
                <span>${invoice.total.toFixed(2)}</span>
              </div>
              {invoice.amount_paid > 0 && (
                <div className="flex justify-between text-sm text-green-600">
                  <span>Paid</span>
                  <span>-${invoice.amount_paid.toFixed(2)}</span>
                </div>
              )}
            </div>
          </div>

          <div className="border-t px-6 py-4">
            {isPaid ? (
              <div className="flex flex-col items-center gap-2 py-4 text-green-600">
                <CheckCircle2 className="size-8" />
                <p className="font-medium">Payment Received</p>
                <p className="text-sm text-gray-500">
                  Thank you for your payment!
                </p>
              </div>
            ) : (
              <PaymentForm
                paymentToken={token}
                amount={amountDue}
                connectedAccountId={company.stripe_connect_account_id}
                companyName={company.name}
              />
            )}
          </div>
        </div>

        <p className="mt-4 text-center text-xs text-gray-400">
          Powered by PestDesk
        </p>
      </div>
    </div>
  );
}
