import { ObjectId } from "mongodb";
import bookingModel from "../models/booking.model";
import { BookingSummary, toBookingSummary } from "../mappers/booking.mapper";
import {
    BookingDraft,
    BookingReader,
    BookingRevenueReader,
    BookingSort,
    BookingWriter,
    RevenueRow,
} from "./interfaces/booking-repository.interface";

/**
 * The Mongo implementation of the booking store.
 *
 * It implements only the three contracts the booking flow uses (read, write,
 * reporting). It no longer extends the generic BaseRepository, so it cannot
 * inherit the ten unrelated methods every other repository carries, and the
 * mapping from documents to API shapes happens here instead of inside the
 * service.
 */
class BookingRepositary implements BookingReader, BookingWriter, BookingRevenueReader {
    async findById(bookingId: string): Promise<BookingSummary | null> {
        const booking = await bookingModel.findById(bookingId);
        return booking ? toBookingSummary(booking) : null;
    }

    async findByUser(userId: string): Promise<BookingSummary[]> {
        const bookings = await bookingModel
            .find({ userId, paymentSuccess: true })
            .sort({ createdAt: -1 })
            .populate("resortId")
            .populate("userId");
        return bookings.map(toBookingSummary);
    }

    async findByResort(resortId: string): Promise<BookingSummary[]> {
        const bookings = await bookingModel
            .find({ resortId, paymentSuccess: true })
            .sort({ createdAt: -1 })
            .populate("resortId")
            .populate("userId");
        return bookings.map(toBookingSummary);
    }

    async findSortedForResort(resortId: string, sort: BookingSort): Promise<BookingSummary[]> {
        const query = bookingModel.find({ resortId });
        if (sort.direction && sort.field) {
            query.sort({ [sort.field]: sort.direction });
        }
        const bookings = await query.populate("resortId").populate("userId");
        return bookings.map(toBookingSummary);
    }

    async createBooking(draft: BookingDraft): Promise<BookingSummary> {
        const booking = await bookingModel.create(draft);
        return toBookingSummary(booking);
    }

    async markPaymentSuccessful(bookingId: string): Promise<boolean> {
        const result = await bookingModel.updateOne(
            { _id: new ObjectId(bookingId) },
            { $set: { paymentSuccess: true } }
        );
        return result.modifiedCount > 0;
    }

    async cancelBooking(bookingId: string): Promise<boolean> {
        const result = await bookingModel.updateOne(
            { _id: new ObjectId(bookingId) },
            { $set: { status: false } }
        );
        return result.modifiedCount > 0;
    }

    async deleteBooking(bookingId: string): Promise<boolean> {
        const result = await bookingModel.deleteOne({ _id: new ObjectId(bookingId) });
        return result.deletedCount > 0;
    }

    async revenueByResort(resortId?: string): Promise<RevenueRow[]> {
        const match = resortId ? [{ $match: { resortId } }] : [];
        return (await bookingModel.aggregate([
            ...match,
            { $match: { paymentSuccess: true } },
            {
                $group: {
                    _id: "$resortId",
                    totalRevenue: { $sum: "$amount.totalCost" },
                },
            },
        ])) as RevenueRow[];
    }

    async monthlyRevenue(resortId?: string): Promise<RevenueRow[]> {
        const currentYear = new Date().getFullYear();
        return (await bookingModel.aggregate([
            {
                $match: {
                    $and: [
                        resortId ? { resortId } : {},
                        { createdAt: { $gte: new Date(`${currentYear}-01-01T00:00:00.000Z`) } },
                        { createdAt: { $lt: new Date(`${currentYear + 1}-01-01T00:00:00.000Z`) } },
                    ],
                },
            },
            {
                $group: {
                    _id: { $dateToString: { format: "%Y-%m", date: "$createdAt" } },
                    totalBookings: { $sum: 1 },
                    totalRevenue: { $sum: "$amount.totalCost" },
                },
            },
        ])) as RevenueRow[];
    }

    async countBookings(resortId?: string): Promise<number> {
        return bookingModel.countDocuments(resortId ? { resortId } : {});
    }
}

export default BookingRepositary;
