import BookingHoldService from "../booking-hold.service";
import BookingService from "../booking.service";
import { BookingSummary } from "../../mappers/booking.mapper";

const booking: BookingSummary = {
    id: "booking_1",
    userId: "user_1",
    resortId: "resort_1",
    resortName: "TRINITY",
    userName: "Test Member",
    phone: "9999999999",
    email: "member@example.com",
    checkInDate: new Date("2026-01-10"),
    checkOutDate: new Date("2026-01-12"),
    roomDetail: [
        {
            roomTypeId: "room_type_1",
            roomName: "Deluxe",
            roomNumber: "101A",
            roomId: "room_number_1",
            packageName: "Breakfast",
            packageCost: 1000,
        },
    ],
    amount: { totalRoomCost: 1000, taxCost: 220, pointsUsed: 0, totalCost: 1220 },
    status: true,
    paymentSuccess: false,
};

const date = { startDate: new Date("2026-01-10"), endDate: new Date("2026-01-12") };

const buildHold = (dropped: boolean) => {
    const bookings = {
        releaseUnpaidBooking: jest.fn().mockResolvedValue(dropped),
    } as unknown as BookingService;
    const rooms = { removeDatesFromRoom: jest.fn().mockResolvedValue(undefined) };
    const users = {
        updateMemberDetails: jest.fn().mockResolvedValue(undefined),
        removeBookingDetails: jest.fn().mockResolvedValue(undefined),
    };
    const timers: { callback: () => void; ms: number }[] = [];
    const timer = (callback: () => void, ms: number) => {
        timers.push({ callback, ms });
    };
    const hold = new BookingHoldService(bookings, rooms, users, timer);

    return { hold, bookings, rooms, users, timers };
};

describe("BookingHoldService", () => {
    it("waits the hold time before doing anything", () => {
        const { hold, bookings, timers } = buildHold(true);

        hold.scheduleRelease({ userId: "user_1", booking, date });

        expect(timers).toHaveLength(1);
        expect(timers[0].ms).toBe(BookingHoldService.DEFAULT_HOLD_MS);
        expect(bookings.releaseUnpaidBooking).not.toHaveBeenCalled();
    });

    it("honours a custom hold time", () => {
        const { hold, timers } = buildHold(true);

        hold.scheduleRelease({ userId: "user_1", booking, date, holdMs: 5000 });

        expect(timers[0].ms).toBe(5000);
    });

    it("releases the room dates and forgets the booking when it is still unpaid", async () => {
        const { hold, bookings, rooms, users } = buildHold(true);

        await hold.release({ userId: "user_1", booking, date });

        expect(bookings.releaseUnpaidBooking).toHaveBeenCalledWith("booking_1");
        expect(users.removeBookingDetails).toHaveBeenCalledWith("user_1", "booking_1");
        expect(rooms.removeDatesFromRoom).toHaveBeenCalledWith("room_type_1", "room_number_1", date);
    });

    it("keeps the booking and its dates when the payment landed in time", async () => {
        const { hold, rooms, users } = buildHold(false);

        await hold.release({ userId: "user_1", booking, date });

        expect(users.updateMemberDetails).toHaveBeenCalledWith("user_1");
        expect(users.removeBookingDetails).not.toHaveBeenCalled();
        expect(rooms.removeDatesFromRoom).not.toHaveBeenCalled();
    });
});
