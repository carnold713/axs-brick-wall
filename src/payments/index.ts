import type { PaymentProvider } from "./provider";
import { MockProvider } from "./mock";

export function getPaymentProvider(): PaymentProvider {
  const which = process.env.PAYMENT_PROVIDER ?? "mock";
  switch (which) {
    case "mock":
      return new MockProvider();
    // case "stripe": return new StripeProvider(); // post-testing, same interface
    default:
      throw new Error(`Unknown PAYMENT_PROVIDER: ${which}`);
  }
}
