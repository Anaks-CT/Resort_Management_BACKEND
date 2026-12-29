import { BookingPriceCalculator } from "../domain/pricing/booking-price-calculator";
import { UserTier } from "../domain/pricing/user-tier";
import ErrorResponse from "../error/errorResponse";
import { BookingRoomLine } from "../interface/booking.interface";
import { BookingSummary } from "../mappers/booking.mapper";
import { PaymentGateway, PaymentOrder } from "../payments/payment-gateway";
import {
    BookingReader,
    BookingSort,
    BookingWriter,
} from "../repositories/interfaces/booking-repository.interface";
import { RoomBookingReader } from "../repositories/interfaces/room-repository.interface";
import { BookingUserReader } from "../repositories/interfaces/user-repository.interface";

/** One room in a checkout form. */
export interface StayDetail {
    roomId: string;
    packageId: string;
}

export interface CreateBookingInput {
    userId: string;
    resortId: string;
    date: { startDate: Date; endDate: Date };
    stayDetails: StayDetail[];
    roomNumberIds: string[];
    tier: UserTier;
    userPoints?: number;
}

export interface CreatedBooking {
    booking: BookingSummary;
    pointsLeft: number;
}

interface ResolvedStay {
    roomTypeId: string;
    roomName: string;
    roomNumber: string;
    roomId: string;
    packageName: string;
    packageCost: number;
}

/** Which booking field each sort option in the admin UI maps to. */
const SORT_FIELDS: Readonly<Record<string, string>> = {
    "Booking Date": "BookingDate",
    "CheckIn Date": "checkInDate",
    "CheckOut Date": "checkOutDate",
    Status: "status",
    Amount: "amount.totalCost",
};

const SORT_DIRECTIONS: Readonly<Record<string, 1 | -1>> = {
    asc: 1,
    des: -1,
};

/**
 * The booking use cases.
 *
 * Before, this class priced rooms, computed tax and points, talked to Razorpay,
 * verified payment signatures, ran revenue reports and reshaped Mongo documents
 * for the API. It now delegates each of those to a collaborator it receives:
 * pricing to BookingPriceCalculator, payments to PaymentGateway, reporting to
 * BookingReportService, shaping to toBookingSummary.
 */
export default class BookingService {
    constructor(
        private readonly bookings: BookingReader & BookingWriter,
        private readonly users: BookingUserReader,
        private readonly rooms: RoomBookingReader,
        private readonly pricing: BookingPriceCalculator,
        private readonly payments: PaymentGateway
    ) {}

    async createBooking(input: CreateBookingInput): Promise<CreatedBooking> {
        const user = await this.users.findUser(input.userId);
        if (!user) {
            throw ErrorResponse.unauthorized("Authorization Error. Please try again later");
        }

        const stays = await Promise.all(
            input.stayDetails.map((stay, index) =>
                this.resolveStay(stay, input.roomNumberIds[index])
            )
        );

        const amount = this.pricing.calculate(
            stays.map((stay) => ({ packageCost: stay.packageCost })),
            input.tier,
            input.userPoints
        );

        const roomDetail: BookingRoomLine[] = stays.map((stay) => ({
            roomTypeId: stay.roomTypeId,
            roomName: stay.roomName,
            roomNumber: stay.roomNumber,
            roomId: stay.roomId,
            packageName: stay.packageName,
            packageCost: this.pricing.packagePrice(stay.packageCost, input.tier),
        }));

        const booking = await this.bookings.createBooking({
            userId: input.userId,
            resortId: input.resortId,
            checkInDate: input.date.startDate,
            checkOutDate: input.date.endDate,
            roomDetail,
            amount: {
                totalRoomCost: amount.totalRoomCost,
                taxCost: amount.taxCost,
                pointsUsed: amount.pointsUsed,
                totalCost: amount.totalCost,
            },
        });

        return { booking, pointsLeft: amount.pointsLeft };
    }

    async initializePayment(totalAmount: number): Promise<PaymentOrder> {
        const receiptId = Math.floor(Math.random() * (9999 - 1000 + 1)) + 1000;
        return this.payments.createOrder({
            amount: totalAmount,
            currency: "INR",
            receipt: `receipt_order_${receiptId}`,
        });
    }

    async verifyPayment(
        orderCreationId: string,
        razorpayPaymentId: string,
        razorpaySignature: string,
        bookingId: string
    ): Promise<void> {
        const isGenuine = this.payments.verifyPayment({
            orderId: orderCreationId,
            paymentId: razorpayPaymentId,
            signature: razorpaySignature,
        });

        if (!isGenuine) throw ErrorResponse.badRequest("Transcation is not legit");

        const paid = await this.bookings.markPaymentSuccessful(bookingId);
        if (!paid) {
            throw ErrorResponse.internalError(
                "An Error occured, if your money is been debited, please contact us"
            );
        }
    }

    async getBookingById(bookingId: string): Promise<BookingSummary> {
        const booking = await this.bookings.findById(bookingId);
        if (!booking) throw ErrorResponse.notFound("Cannot find booking details");
        return booking;
    }

    async cancelBooking(bookingId: string): Promise<BookingSummary> {
        const booking = await this.getBookingById(bookingId);
        if (!booking.status) throw ErrorResponse.conflict("Booking is already canceled");

        const cancelled = await this.bookings.cancelBooking(bookingId);
        if (!cancelled) {
            throw ErrorResponse.internalError(
                "Couldn't cancel booking, please contact TRINITY helping desk"
            );
        }
        return booking;
    }

    /** Drops an unpaid booking; returns false when the booking had already been paid. */
    async releaseUnpaidBooking(bookingId: string): Promise<boolean> {
        const booking = await this.bookings.findById(bookingId);
        if (!booking) throw ErrorResponse.internalError("Cannot find the booking details");
        if (booking.paymentSuccess) return false;

        await this.bookings.deleteBooking(bookingId);
        return true;
    }

    async searchSortedBookings(
        resortId: string,
        sortBy: string,
        sortOrder: string
    ): Promise<BookingSummary[]> {
        const sort: BookingSort = {
            field: SORT_FIELDS[sortBy] ?? null,
            direction: SORT_DIRECTIONS[sortOrder] ?? null,
        };
        return this.bookings.findSortedForResort(resortId, sort);
    }

    async getBookingsForUser(userId: string): Promise<BookingSummary[]> {
        return this.bookings.findByUser(userId);
    }

    async getBookingsForResort(resortId: string): Promise<BookingSummary[]> {
        return this.bookings.findByResort(resortId);
    }

    private async resolveStay(stay: StayDetail, roomNumberId: string): Promise<ResolvedStay> {
        const room = await this.rooms.findRoomTypeWithPackage(stay.roomId, stay.packageId);
        if (!room) throw ErrorResponse.notFound("Cannot find room Details");

        const packageDetails = room.packages.find(
            (pkg) => String(pkg._id) === String(stay.packageId)
        );
        if (!packageDetails) throw ErrorResponse.notFound("Cannot find package details");

        const roomNumber = room.roomNumbers.find(
            (number) => String(number._id) === String(roomNumberId)
        );
        if (!roomNumber) throw ErrorResponse.notFound("Cannot find room Details");

        return {
            roomTypeId: String(room._id ?? ""),
            roomName: room.name,
            roomNumber: roomNumber.number,
            roomId: String(roomNumber._id ?? ""),
            packageName: packageDetails.packageName,
            packageCost: packageDetails.cost,
        };
    }
}
