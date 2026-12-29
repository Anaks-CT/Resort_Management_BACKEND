import { PricingPolicy } from "./pricing-policy";
import { UserTier } from "./user-tier";

export interface RoomPackageCost {
    /** Package cost before the member discount. */
    packageCost: number;
}

export interface BookingAmountBreakdown {
    totalRoomCost: number;
    taxCost: number;
    totalCost: number;
    pointsUsed: number;
    pointsLeft: number;
}

/**
 * All the money arithmetic of a booking in one place: tier pricing, tax, the
 * loyalty-points rules and the minimum payable amount.
 *
 * Before: this lived inside BookingService.createBooking as a chain of nested
 * promise callbacks. It is pure now, so it can be unit tested without a database
 * and changed without touching persistence or payments.
 */
export class BookingPriceCalculator {
    /** Flat tax applied to the room subtotal. */
    static readonly TAX_PERCENT = 22;
    /** A booking never costs less than this, even when points cover everything. */
    static readonly MINIMUM_PAYABLE = 1000;

    constructor(private readonly policy: PricingPolicy) {}

    packagePrice(baseCost: number, tier: UserTier): number {
        return this.policy.packagePrice(baseCost, tier);
    }

    roomSubtotal(rooms: RoomPackageCost[], tier: UserTier): number {
        return rooms.reduce(
            (total, room) => total + this.packagePrice(room.packageCost, tier),
            0
        );
    }

    tax(roomSubtotal: number): number {
        return Math.floor((roomSubtotal * BookingPriceCalculator.TAX_PERCENT) / 100);
    }

    /**
     * Reproduces the pricing rules the project shipped with:
     * - the subtotal is the discounted package prices added up,
     * - tax is TAX_PERCENT of the subtotal, floored,
     * - points are applied to the total; if the total would fall under
     *   MINIMUM_PAYABLE the member pays the minimum and the difference is
     *   carried in `pointsLeft`,
     * - `pointsUsed` is the distance between the points spent and the points left.
     *
     * The rules are unchanged; only their home and their testability are new.
     */
    calculate(
        rooms: RoomPackageCost[],
        tier: UserTier,
        userPoints?: number
    ): BookingAmountBreakdown {
        const totalRoomCost = this.roomSubtotal(rooms, tier);
        const taxCost = this.tax(totalRoomCost);
        const currentTotal = totalRoomCost + taxCost;

        if (!userPoints) {
            return {
                totalRoomCost,
                taxCost,
                totalCost: currentTotal,
                pointsUsed: 0,
                pointsLeft: 0,
            };
        }

        if (
            currentTotal < userPoints ||
            userPoints > currentTotal - BookingPriceCalculator.MINIMUM_PAYABLE
        ) {
            const pointsLeft = userPoints - currentTotal;
            return {
                totalRoomCost,
                taxCost,
                totalCost: BookingPriceCalculator.MINIMUM_PAYABLE,
                pointsUsed: userPoints > pointsLeft ? userPoints - pointsLeft : pointsLeft - userPoints,
                pointsLeft,
            };
        }

        return {
            totalRoomCost,
            taxCost,
            totalCost: currentTotal - userPoints,
            pointsUsed: userPoints,
            pointsLeft: 0,
        };
    }
}
