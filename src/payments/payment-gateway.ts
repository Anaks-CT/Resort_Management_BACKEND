/**
 * What the booking flow needs from a payment provider, and nothing more.
 *
 * Before: BookingService imported the Razorpay SDK singleton and computed the
 * HMAC signature itself, so the business rule "a booking is only confirmed when
 * the provider's signature checks out" could only run against the real gateway.
 * Now the flow depends on this interface and the gateway is injected.
 */
export interface PaymentOrder {
    id: string;
    amount: number;
    currency: string;
    receipt: string;
}

export interface CreateOrderInput {
    /** Amount in major currency units (rupees). */
    amount: number;
    currency: string;
    receipt: string;
}

export interface VerifyPaymentInput {
    orderId: string;
    paymentId: string;
    signature: string;
}

export interface PaymentGateway {
    createOrder(input: CreateOrderInput): Promise<PaymentOrder>;
    verifyPayment(input: VerifyPaymentInput): boolean;
}

/** Verifies that a payment notification really came from the provider. */
export interface SignatureVerifier {
    verify(orderId: string, paymentId: string, signature: string): boolean;
}
