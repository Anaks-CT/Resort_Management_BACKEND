import { BookingPriceCalculator } from "../booking-price-calculator";
import { TierPricingPolicy } from "../pricing-policy";
import { TierBenefit, UserTier } from "../user-tier";

describe("TierPricingPolicy", () => {
    const policy = new TierPricingPolicy();

    it("charges the full price to a member", () => {
        expect(policy.packagePrice(1000, "member")).toBe(1000);
    });

    it("takes 5% off for platinum", () => {
        expect(policy.packagePrice(1000, "platinum")).toBe(950);
    });

    it("takes 15% off for diamond", () => {
        expect(policy.packagePrice(1000, "diamond")).toBe(850);
    });

    it("falls back to the member price for an unknown tier", () => {
        expect(policy.packagePrice(1000, "vip" as UserTier)).toBe(1000);
    });

    it("supports a new tier without a code change in the policy", () => {
        const benefits: Record<UserTier, TierBenefit> = {
            member: { discountPercent: 0 },
            platinum: { discountPercent: 5 },
            diamond: { discountPercent: 15 },
        };
        const extended = { ...benefits, gold: { discountPercent: 25 } } as Record<UserTier, TierBenefit>;

        expect(new TierPricingPolicy(extended).packagePrice(1000, "gold" as UserTier)).toBe(750);
    });
});

describe("BookingPriceCalculator", () => {
    const calculator = new BookingPriceCalculator(new TierPricingPolicy());

    it("adds the discounted package prices", () => {
        const rooms = [{ packageCost: 1000 }, { packageCost: 2000 }];

        expect(calculator.roomSubtotal(rooms, "member")).toBe(3000);
        expect(calculator.roomSubtotal(rooms, "platinum")).toBe(2850);
        expect(calculator.roomSubtotal(rooms, "diamond")).toBe(2550);
    });

    it("takes 22% tax on the subtotal, rounded down", () => {
        expect(calculator.tax(1000)).toBe(220);
        expect(calculator.tax(999)).toBe(219);
    });

    it("charges subtotal plus tax when no points are used", () => {
        const amount = calculator.calculate([{ packageCost: 1000 }], "member");

        expect(amount).toEqual({
            totalRoomCost: 1000,
            taxCost: 220,
            totalCost: 1220,
            pointsUsed: 0,
            pointsLeft: 0,
        });
    });

    it("subtracts points from the total", () => {
        const amount = calculator.calculate([{ packageCost: 1000 }], "member", 200);

        expect(amount.totalCost).toBe(1020);
        expect(amount.pointsUsed).toBe(200);
        expect(amount.pointsLeft).toBe(0);
    });

    it("never drops below the minimum payable and carries the rest as points left", () => {
        const amount = calculator.calculate([{ packageCost: 1000 }], "member", 500);

        expect(amount.totalCost).toBe(1000);
        expect(amount.pointsLeft).toBe(-720);
        expect(amount.pointsUsed).toBe(1220);
    });

    it("keeps the shipped rules when a tier discount meets points", () => {
        // 850 after the diamond discount + 187 tax = 1037; 100 points would leave
        // 937, which is under the 1000 minimum, so the member pays the minimum.
        const amount = calculator.calculate([{ packageCost: 1000 }], "diamond", 100);

        expect(amount.totalRoomCost).toBe(850);
        expect(amount.taxCost).toBe(187);
        expect(amount.totalCost).toBe(1000);
        expect(amount.pointsUsed).toBe(1037);
        expect(amount.pointsLeft).toBe(-937);
    });
});
