import { BookingAmount, BookingRoomLine } from "../../interface/booking.interface";
import { BookingSummary } from "../../mappers/booking.mapper";

export interface BookingDraft {
    userId: string;
    resortId: string;
    checkInDate: Date;
    checkOutDate: Date;
    roomDetail: BookingRoomLine[];
    amount: BookingAmount;
}

export interface BookingSort {
    field: string | null;
    direction: 1 | -1 | null;
}

/**
 * The read contract the booking flow actually uses. Separate from the write
 * contract and from the reporting queries, so a service that only lists bookings
 * cannot accidentally cancel one (interface segregation).
 */
export interface BookingReader {
    findById(bookingId: string): Promise<BookingSummary | null>;
    findByUser(userId: string): Promise<BookingSummary[]>;
    findByResort(resortId: string): Promise<BookingSummary[]>;
    findSortedForResort(resortId: string, sort: BookingSort): Promise<BookingSummary[]>;
}

export interface BookingWriter {
    createBooking(draft: BookingDraft): Promise<BookingSummary>;
    markPaymentSuccessful(bookingId: string): Promise<boolean>;
    cancelBooking(bookingId: string): Promise<boolean>;
    deleteBooking(bookingId: string): Promise<boolean>;
}

export interface RevenueRow {
    _id: string;
    totalBookings: number;
    totalRevenue: number;
}

/** Reporting queries, kept apart from the CRUD contract. */
export interface BookingRevenueReader {
    revenueByResort(resortId?: string): Promise<RevenueRow[]>;
    monthlyRevenue(resortId?: string): Promise<RevenueRow[]>;
    countBookings(resortId?: string): Promise<number>;
}
