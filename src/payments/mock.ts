import type { PaymentProvider, PaymentIntentInput, PaymentResult } from "./provider";

/** Launch provider: records a completed pledge. No charge, no card fields. */
export class MockProvider implements PaymentProvider {
  readonly name = "mock";

  async createPayment(input: PaymentIntentInput): Promise<PaymentResult> {
    return {
      status: "PLEDGED",
      provider: this.name,
      providerRef: `mock_${input.idempotencyKey.slice(0, 12)}`,
      redirectUrl: null,
    };
  }
}
