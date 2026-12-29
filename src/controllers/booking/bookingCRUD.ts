import expressAsyncHandler from "express-async-handler";
import {
    bookingHoldService,
    bookingService,
    roomService,
    userService,
} from "../../container";
import { toUserTier } from "../../domain/pricing/user-tier";
import { RequestWithUser } from "../../middlewares/auth-middlewares";

export const bookingConfirmationPart1 = expressAsyncHandler(
    async (req: RequestWithUser, res) => {
        const {
            destination: resort,
            roomDetail,
            date,
            applyPoints,
        } = req.body.bookingForm1Details;
        const stayDetails = req.body.stayDetails ?? [];

        await roomService.getAvailableRooms(resort, roomDetail, date);
        const roomNumberIds = await Promise.all(
            stayDetails.map((singleStayDetail: { roomId: string }) =>
                roomService.addDatesToRoom(date, singleStayDetail.roomId)
            )
        );

        const { points, type } = await userService.calculateUserPointsAndType(req.user._id);

        const { booking, pointsLeft } = await bookingService.createBooking({
            userId: req.user._id,
            resortId: resort.id,
            date,
            stayDetails,
            roomNumberIds,
            tier: toUserTier(type),
            userPoints: applyPoints ? points : undefined,
        });

        await userService.addBookingDetails(req.user._id, booking.id);
        const orderDetails = await bookingService.initializePayment(booking.amount.totalCost);

        if (pointsLeft) {
            await userService.updateUserPoints(req.user._id, pointsLeft);
        }

        // The unpaid-booking rule belongs to the booking service, not to the
        // controller: the controller only says "hold this booking".
        bookingHoldService.scheduleRelease({
            userId: req.user._id,
            booking,
            date,
        });

        res.json({
            message: "Booking confirmation part 1 successful",
            data: orderDetails,
            bookingId: booking.id,
        });
    }
);

export const verifyPayment = expressAsyncHandler(async (req, res) => {
    const { orderCreationId, razorpayPaymentId, razorpaySignature, bookingId } = req.body;

    await bookingService.verifyPayment(
        orderCreationId,
        razorpayPaymentId,
        razorpaySignature,
        bookingId
    );

    const booking = await bookingService.getBookingById(bookingId);
    await userService.updateMoneySpentandPoints(
        booking.userId,
        booking.amount.taxCost,
        booking.amount.totalCost,
        booking.amount.pointsUsed
    );

    res.status(200).json({ message: "Booking verified successfull" });
});

export const getBookingDetailsOfUser = expressAsyncHandler(
    async (req: RequestWithUser, res) => {
        const { _id: userId } = req.user;
        const bookingDetails = await bookingService.getBookingsForUser(userId);
        res.status(200).json({
            message: "Booking details fetched successfully",
            data: bookingDetails,
        });
    }
);

export const cancelBooking = expressAsyncHandler(
    async (req: RequestWithUser, res) => {
        const { _id: userId } = req.user;
        const { id: bookingId } = req.params;

        const booking = await bookingService.cancelBooking(bookingId);
        await userService.updateCancelBooking(userId, booking.amount);
        const bookingDetails = await bookingService.getBookingsForUser(userId);

        res.status(200).json({
            message: "Cancelation successfull",
            data: bookingDetails,
        });
    }
);

export const getResortBookings = expressAsyncHandler(
    async (req: RequestWithUser, res) => {
        const { id: resortId } = req.params;
        const bookingDetails = await bookingService.getBookingsForResort(resortId);
        res.status(200).json({
            message: "Booking details fetched successfully",
            data: bookingDetails,
        });
    }
);

export const searchSortedBookingDetails = expressAsyncHandler(
    async (req, res) => {
        const { id: resortId } = req.params;
        const { sortBy, sortOrder } = req.body;

        const searchResult = await bookingService.searchSortedBookings(
            resortId,
            sortBy,
            sortOrder
        );

        res.status(200).json({
            message: "Booking details fetched successfully",
            data: searchResult,
        });
    }
);
