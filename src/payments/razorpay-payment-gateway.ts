import Razorpay from "razorpay";
import { instance } from "../config/razorpay";
import ErrorResponse from "../error/errorResponse";
import { HmacSignatureVerifier } from "./hmac-signature-verifier";
import {
    CreateOrderInput,
    PaymentGateway,
    PaymentOrder,
    SignatureVerifier,
    VerifyPaymentInput,
} from "./payment-gateway";

/**
 * The Razorpay adapter. This is the only file that knows the provider's SDK.
 * The rest of the application talks to PaymentGateway.
 */
export class RazorpayPaymentGateway implements PaymentGateway {
    constructor(
        private readonly verifier: SignatureVerifier = new HmacSignatureVerifier(
            process.env.RAZORPAY_SECRET ?? ""
        ),
        private readonly client: Razorpay = instance
    ) {}

    async createOrder({ amount, currency, receipt }: CreateOrderInput): Promise<PaymentOrder> {
        const order = await this.client.orders.create({
            amount: Math.floor(amount * 100), // the provider wants the smallest currency unit
            currency,
            receipt,
            payment_capture: true,
        });

        if (!order) throw ErrorResponse.internalError("something went wrong");

        return {
            id: order.id,
            amount: Number(order.amount),
            currency: order.currency,
            receipt,
        };
    }

    verifyPayment({ orderId, paymentId, signature }: VerifyPaymentInput): boolean {
        return this.verifier.verify(orderId, paymentId, signature);
    }
}
