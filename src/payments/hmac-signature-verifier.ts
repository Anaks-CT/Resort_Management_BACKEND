import crypto from "crypto";
import { SignatureVerifier } from "./payment-gateway";

/**
 * Razorpay signs `<orderId>|<paymentId>` with the account secret using HMAC-SHA256.
 * Pure and side-effect free, so it can be tested without a network call.
 */
export class HmacSignatureVerifier implements SignatureVerifier {
    constructor(private readonly secret: string) {}

    verify(orderId: string, paymentId: string, signature: string): boolean {
        if (!this.secret || !orderId || !paymentId || !signature) return false;

        const expected = crypto
            .createHmac("sha256", this.secret)
            .update(`${orderId}|${paymentId}`)
            .digest("hex");

        const expectedBuffer = Buffer.from(expected, "utf8");
        const actualBuffer = Buffer.from(signature, "utf8");

        return (
            expectedBuffer.length === actualBuffer.length &&
            crypto.timingSafeEqual(expectedBuffer, actualBuffer)
        );
    }
}
