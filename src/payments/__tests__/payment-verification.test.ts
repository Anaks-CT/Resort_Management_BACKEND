import crypto from "crypto";
import Razorpay from "razorpay";
import { HmacSignatureVerifier } from "../hmac-signature-verifier";
import { RazorpayPaymentGateway } from "../razorpay-payment-gateway";

const SECRET = "test_razorpay_secret";

const sign = (orderId: string, paymentId: string) =>
    crypto.createHmac("sha256", SECRET).update(`${orderId}|${paymentId}`).digest("hex");

describe("HmacSignatureVerifier", () => {
    const verifier = new HmacSignatureVerifier(SECRET);

    it("accepts the signature the provider would send", () => {
        expect(verifier.verify("order_1", "pay_1", sign("order_1", "pay_1"))).toBe(true);
    });

    it("rejects a signature made for another order", () => {
        expect(verifier.verify("order_1", "pay_1", sign("order_2", "pay_1"))).toBe(false);
    });

    it("rejects a signature made with another secret", () => {
        const otherSignature = crypto
            .createHmac("sha256", "some_other_secret")
            .update("order_1|pay_1")
            .digest("hex");

        expect(verifier.verify("order_1", "pay_1", otherSignature)).toBe(false);
    });

    it("rejects empty input instead of throwing", () => {
        expect(verifier.verify("", "", "")).toBe(false);
        expect(verifier.verify("order_1", "pay_1", "")).toBe(false);
    });
});

describe("RazorpayPaymentGateway", () => {
    it("delegates signature checks to the injected verifier", () => {
        const verifier = { verify: jest.fn().mockReturnValue(true) };
        const gateway = new RazorpayPaymentGateway(verifier, {
            orders: { create: jest.fn() },
        } as unknown as Razorpay);

        expect(gateway.verifyPayment({ orderId: "o", paymentId: "p", signature: "s" })).toBe(true);
        expect(verifier.verify).toHaveBeenCalledWith("o", "p", "s");
    });

    it("asks the provider for the amount in paise and returns a plain order", async () => {
        const create = jest.fn().mockResolvedValue({
            id: "order_abc",
            amount: 122000,
            currency: "INR",
        });
        const gateway = new RazorpayPaymentGateway(
            { verify: jest.fn() },
            { orders: { create } } as unknown as Razorpay
        );

        const order = await gateway.createOrder({
            amount: 1220,
            currency: "INR",
            receipt: "receipt_order_1234",
        });

        expect(create).toHaveBeenCalledWith({
            amount: 122000,
            currency: "INR",
            receipt: "receipt_order_1234",
            payment_capture: true,
        });
        expect(order).toEqual({
            id: "order_abc",
            amount: 122000,
            currency: "INR",
            receipt: "receipt_order_1234",
        });
    });
});
