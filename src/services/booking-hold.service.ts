import BookingService from "./booking.service";
import { BookingSummary } from "../mappers/booking.mapper";

export interface RoomDateReleaser {
    removeDatesFromRoom(
        roomTypeId: string,
        roomId: string,
        date: { startDate: Date; endDate: Date }
    ): Promise<void>;
}

export interface BookingUserUpdater {
    updateMemberDetails(userId: string): Promise<void>;
    removeBookingDetails(userId: string, bookingId: string): Promise<void>;
}

export interface ScheduleReleaseInput {
    userId: string;
    booking: BookingSummary;
    date: { startDate: Date; endDate: Date };
    holdMs?: number;
}

export type Timer = (callback: () => void, ms: number) => void;

/**
 * The "unpaid bookings expire" rule.
 *
 * Before: the booking controller called setTimeout, then talked to three
 * services and released the room dates itself. The rule lived in the HTTP layer,
 * could not be tested, and ran its side effects in a floating callback. It now
 * lives here, its collaborators are injected, and the timer can be faked.
 */
export default class BookingHoldService {
    static readonly DEFAULT_HOLD_MS = 30_000;

    constructor(
        private readonly bookings: BookingService,
        private readonly rooms: RoomDateReleaser,
        private readonly users: BookingUserUpdater,
        private readonly timer: Timer = (callback, ms) => {
            setTimeout(callback, ms);
        }
    ) {}

    scheduleRelease(input: ScheduleReleaseInput): void {
        const holdMs = input.holdMs ?? BookingHoldService.DEFAULT_HOLD_MS;
        this.timer(() => {
            void this.release(input);
        }, holdMs);
    }

    async release(input: ScheduleReleaseInput): Promise<void> {
        const dropped = await this.bookings.releaseUnpaidBooking(input.booking.id);
        await this.users.updateMemberDetails(input.userId);
        if (!dropped) return;

        await this.users.removeBookingDetails(input.userId, input.booking.id);
        await Promise.all(
            input.booking.roomDetail.map((room) =>
                this.rooms.removeDatesFromRoom(room.roomTypeId, room.roomId, input.date)
            )
        );
    }
}
