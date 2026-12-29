/**
 * Membership tiers and the benefit each one carries.
 *
 * The tier lives in data, not in control flow: adding a tier (say "gold") means
 * adding one entry below, and no service, controller or test has to change.
 */
export type UserTier = "member" | "platinum" | "diamond";

export interface TierBenefit {
    /** Percentage taken off the package price, e.g. 5 for 5%. */
    readonly discountPercent: number;
}

export const TIER_BENEFITS: Readonly<Record<UserTier, TierBenefit>> = {
    member: { discountPercent: 0 },
    platinum: { discountPercent: 5 },
    diamond: { discountPercent: 15 },
};

export const USER_TIERS = Object.keys(TIER_BENEFITS) as UserTier[];

export const isUserTier = (value: unknown): value is UserTier =>
    typeof value === "string" && USER_TIERS.includes(value as UserTier);

/** A missing or unknown tier is treated as the base "member" tier. */
export const toUserTier = (value: unknown): UserTier =>
    isUserTier(value) ? value : "member";
