import { TierBenefit, TIER_BENEFITS, UserTier } from "./user-tier";

export interface PricingPolicy {
    /** Price of one room package for a member of `tier`. */
    packagePrice(baseCost: number, tier: UserTier): number;
}

/**
 * Discounts a package price by the tier's benefit.
 *
 * Before: `if (userType === "platinum") ... else if (userType === "diamond") ...`
 * inside BookingService. Adding a tier meant editing that method; now it means
 * editing TIER_BENEFITS (open for extension, closed for modification).
 */
export class TierPricingPolicy implements PricingPolicy {
    constructor(
        private readonly benefits: Readonly<Record<UserTier, TierBenefit>> = TIER_BENEFITS
    ) {}

    packagePrice(baseCost: number, tier: UserTier): number {
        // A tier that is not in the table is charged like a plain member.
        const { discountPercent } = this.benefits[tier] ?? this.benefits.member;
        return Math.floor(baseCost - (baseCost * discountPercent) / 100);
    }
}
