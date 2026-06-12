/**
 * PaymentProvider — the seam where Stripe drops in post-testing.
 *
 * At launch the MockProvider records a completed "pledge" with no charge and
 * no card fields anywhere. A StripeProvider will implement this same interface
 * (createPayment -> Checkout session; webhook flips status to PAID).
 */

export type PaymentStatus = "PLEDGED" | "PAID" | "FAILED";

export interface PaymentIntentInput {
  amountCents: number;
  /** Display context only — never sent to a real processor at launch. */
  description: string;
  idempotencyKey: string;
}

export interface PaymentResult {
  status: PaymentStatus;
  provider: string;
  providerRef: string | null;
  /** If a provider needs a redirect (Stripe Checkout), it returns a URL. */
  redirectUrl: string | null;
}

export interface PaymentProvider {
  readonly name: string;
  createPayment(input: PaymentIntentInput): Promise<PaymentResult>;
}
