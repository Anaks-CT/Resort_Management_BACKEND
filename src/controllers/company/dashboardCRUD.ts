import expressAsyncHandler from "express-async-handler";
import {
    bookingReportService,
    resortService,
    roomService,
    userService,
} from "../../container";

export const getAdminDashboardDetails = expressAsyncHandler(
    async (req, res) => {
        const [
            bookingDetails,
            revenueDetails,
            totalUsers,
            totalBooking,
            totalResort,
            resorts,
        ] = await Promise.all([
            bookingReportService.monthlyRevenue(),
            bookingReportService.resortRevenue(),
            userService.getNumberOfUsers(),
            bookingReportService.bookingCount(),
            resortService.getResortCount(),
            resortService.allResortDetails(),
        ]);

        res.status(200).json({
            message: "Dashboard details fetched succesfully",
            bookingRevenue: bookingDetails,
            resortRevenue: revenueDetails,
            userCount: totalUsers,
            bookingCount: totalBooking,
            resortCount: totalResort,
            allResorts: resorts?.map((item) => item.resortDetails.name),
        });
    }
);

export const getResortDashboardDetails = expressAsyncHandler(
    async (req, res) => {
        const { id: resortId } = req.params;

        const [roomOccupancy, totalUser, totalBooking, resortRevenue, monthlyRevenue] =
            await Promise.all([
                roomService.calculateResortRoomOccupancyRate(resortId),
                userService.getNumberOfUsers(),
                bookingReportService.bookingCount(resortId),
                bookingReportService.resortRevenue(resortId),
                bookingReportService.monthlyRevenue(resortId),
            ]);

        res.json({
            message: "Dashboard details fetched successfully",
            roomOccupancy,
            totalUser,
            totalBooking,
            resortRevenue: resortRevenue[0]?.totalRevenue,
            monthlyRevenue,
        });
    }
);
