import { BookingAmount, BookingRoomLine } from "../interface/booking.interface";

/** A booking as the API returns it: ids, joined names, no database internals. */
export interface BookingSummary {
    id: string;
    userId: string;
    resortId: string;
    resortName: string;
    userName: string;
    phone: string;
    email: string;
    checkInDate: Date | null;
    checkOutDate: Date | null;
    roomDetail: BookingRoomLine[];
    amount: BookingAmount;
    status: boolean;
    paymentSuccess: boolean;
}

const asRecord = (value: unknown): Record<string, any> =>
    value && typeof value === "object" ? (value as Record<string, any>) : {};

/**
 * Turns a booking document (populated or not) into a BookingSummary.
 *
 * Before: BookingService and the booking controller each destructured
 * `_doc: { ... }` themselves, twice, in two different shapes. The shape now has
 * one owner, and it is pure, so it can be tested without Mongoose.
 */
export const toBookingSummary = (booking: unknown): BookingSummary => {
    const raw = asRecord(booking);
    const source = raw._doc ? asRecord(raw._doc) : raw;
    const resort = asRecord(source.resortId);
    const resortDetails = asRecord(resort.resortDetails);
    const user = asRecord(source.userId);
    const amount = asRecord(source.amount);
    const roomDetail = Array.isArray(source.roomDetail) ? source.roomDetail : [];

    return {
        id: String(source._id ?? ""),
        userId: String(user._id ?? source.userId ?? ""),
        resortId: String(resort._id ?? source.resortId ?? ""),
        resortName: String(resortDetails.name ?? ""),
        userName: String(user.name ?? ""),
        phone: user.phone === undefined || user.phone === null ? "" : String(user.phone),
        email: String(user.email ?? ""),
        checkInDate: source.checkInDate ? new Date(source.checkInDate) : null,
        checkOutDate: source.checkOutDate ? new Date(source.checkOutDate) : null,
        roomDetail: roomDetail.map((line: any) => ({
            roomTypeId: String(line?.roomTypeId ?? ""),
            roomName: String(line?.roomName ?? ""),
            roomNumber: String(line?.roomNumber ?? ""),
            roomId: String(line?.roomId ?? ""),
            packageName: String(line?.packagename ?? line?.packageName ?? ""),
            packageCost: Number(line?.packageCost ?? 0),
        })),
        amount: {
            totalRoomCost: Number(amount.totalRoomCost ?? amount.roomCost ?? 0),
            taxCost: Number(amount.taxCost ?? 0),
            pointsUsed: Number(amount.pointsUsed ?? 0),
            totalCost: Number(amount.totalCost ?? 0),
        },
        status: source.status === undefined ? true : Boolean(source.status),
        paymentSuccess: Boolean(source.paymentSuccess),
    };
};
