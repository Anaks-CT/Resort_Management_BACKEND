import expressAsyncHandler from "express-async-handler";
import {
    bookingReportService,
    managerService,
    roomService,
    userService,
} from "../../container";
import { RequestWithUser } from "../../middlewares/auth-middlewares";

export const getManagerDashboardDetails = expressAsyncHandler(
    async (req: RequestWithUser, res) => {
        const { _id: managerId } = req.user;
        const managerDetail = await managerService.getManagerById(managerId);
        const resortId = managerDetail.resortId.toString();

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
