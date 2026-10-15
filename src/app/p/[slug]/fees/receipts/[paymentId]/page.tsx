import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PageHeader } from "@/components/shell/page-header";
import { ReceiptActions } from "@/components/fees/receipt-actions";
import { getReceipt } from "@/lib/data/fees";
import { getUser } from "@/lib/auth/permissions";
import { formatMoney } from "@/lib/fees/money";
import { methodLabel, receiptLabel } from "@/lib/fees/periods";
import { receiptText, shortDate } from "@/lib/fees/whatsapp";
import { portalHref } from "@/lib/portal-nav";
import { uuid } from "@/lib/validation";
import { BRAND } from "@/lib/brand";
import { portalContext } from "../../../portal-context";

export const metadata: Metadata = { title: "Receipt" };

type Props = { params: Promise<{ slug: string; paymentId: string }> };

/**
 * One numbered receipt. Readable by the student it belongs to and the
 * classroom's teachers (RLS); anyone else gets "not found". Prints on its own,
 * without the app around it.
 */
export default async function ReceiptPage({ params }: Props) {
  const { slug, paymentId } = await params;
  if (!uuid.safeParse(paymentId).success) notFound();
  const [ctx, user] = await Promise.all([portalContext(slug), getUser()]);
  const receipt = user ? await getReceipt(ctx.portal.id, paymentId) : null;
  if (!receipt) notFound();

  const { payment, due } = receipt;
  const number = receiptLabel(payment.receiptNo);
  const amount = formatMoney(payment.amountMinor, due.currency);
  const isVoid = payment.status === "void";
  const rows: [string, string][] = [
    ["Received from", receipt.studentName],
    ["For", due.label],
    ["Amount", amount],
    ["Paid by", `${methodLabel(payment.method)}${payment.reference ? ` (ref ${payment.reference})` : ""}`],
    ["Paid on", shortDate(payment.paidOn)],
    ...(receipt.receivedBy ? ([["Confirmed by", receipt.receivedBy]] as [string, string][]) : []),
  ];

  return (
    <div className="mx-auto max-w-xl">
      {/* Print just the receipt, not the app around it. */}
      <style>{`@media print { body * { visibility: hidden !important; } #receipt, #receipt * { visibility: visible !important; } #receipt { position: absolute; inset: 0 auto auto 0; width: 100%; border: 0; box-shadow: none; } }`}</style>
      <PageHeader crumbs={ctx.crumbs([{ label: "Fees", href: portalHref(slug, "fees") }, { label: number }])} section="fees" title={`Receipt ${number}`} />

      <section id="receipt" className="relative overflow-hidden rounded-lg border bg-card p-6" aria-label={`Receipt ${number}`}>
        {isVoid ? (
          <p className="absolute right-4 top-4 rotate-6 rounded border-2 border-danger px-2 py-0.5 text-sm font-bold uppercase tracking-widest text-danger">
            Void
          </p>
        ) : null}
        <p className="text-[12px] font-semibold uppercase tracking-wider text-muted-foreground">{ctx.portal.name}</p>
        <h2 className="mt-1 text-xl font-bold">Payment receipt</h2>
        <p className="tabular text-sm text-muted-foreground">{number}</p>

        <dl className="mt-5 divide-y border-y">
          {rows.map(([k, v]) => (
            <div key={k} className="flex justify-between gap-4 py-2.5 text-[14px]">
              <dt className="text-muted-foreground">{k}</dt>
              <dd className={k === "Amount" ? "tabular text-lg font-bold" : "text-right font-medium"}>{v}</dd>
            </div>
          ))}
        </dl>
        {isVoid && payment.note ? <p className="mt-3 text-[13px] text-danger">Voided: {payment.note}</p> : null}
        <p className="mt-4 text-[12px] text-muted-foreground">Issued by {ctx.portal.name} on {BRAND.name}.</p>
      </section>

      <div className="mt-4">
        <ReceiptActions
          portalId={ctx.portal.id}
          paymentId={payment.id}
          shareText={receiptText({ receipt: number, classroom: ctx.portal.name, studentName: receipt.studentName, label: due.label, amount, paidOn: payment.paidOn })}
          canVoid={ctx.isAdmin && !isVoid}
        />
      </div>
    </div>
  );
}
