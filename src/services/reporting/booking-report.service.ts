import ErrorResponse from "../../error/errorResponse";
import {
    BookingRevenueReader,
    RevenueRow,
} from "../../repositories/interfaces/booking-repository.interface";

/**
 * Revenue reporting, lifted out of BookingService.
 *
 * Before: BookingService both ran the booking lifecycle and answered dashboard
 * questions, so a change to a revenue report could break a checkout. Reporting
 * now has its own class and depends only on the reporting contract.
 */
export default class BookingReportService {
    constructor(private readonly bookings: BookingRevenueReader) {}

    async resortRevenue(resortId?: string): Promise<RevenueRow[]> {
        return this.bookings.revenueByResort(resortId);
    }

    async monthlyRevenue(resortId?: string): Promise<RevenueRow[]> {
        const rows = await this.bookings.monthlyRevenue(resortId);
        if (!rows) {
            throw ErrorResponse.internalError(
                "Cannot find booking details, please try again"
            );
        }

        const yearMonths = Array.from({ length: 12 }, (_, index) =>
            String(index + 1).padStart(2, "0")
        );

        return yearMonths.map(
            (month) =>
                rows.find((row) => row._id.endsWith(`-${month}`)) ?? {
                    _id: `2023-${month}`,
                    totalBookings: 0,
                    totalRevenue: 0,
                }
        );
    }

    async bookingCount(resortId?: string): Promise<number> {
        return this.bookings.countBookings(resortId);
    }
}
