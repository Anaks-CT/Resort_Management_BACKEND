export interface BookingRoomLine {
    roomTypeId: string;
    roomName: string;
    roomNumber: string;
    roomId: string;
    packageName: string;
    packageCost: number;
}

export interface BookingAmount {
    totalRoomCost: number;
    taxCost: number;
    pointsUsed: number;
    totalCost: number;
}

export interface IBooking {
    _doc?: any;
    _id?: string;
    userId: string;
    resortId: string;
    BookingDate?: Date;
    checkInDate: Date;
    checkOutDate: Date;
    roomDetail: BookingRoomLine[];
    amount: BookingAmount;
    status?: boolean;
    paymentSuccess?: boolean;
}

export interface IBookingForm1 {
    destination: {
        name: string;
        id: string;
    };
    roomDetail: number[];
    date: {
        startDate: Date;
        endDate: Date;
        key: string;
    };
}

export interface RevenueReport {
    _id: string;
    totalBookings: number;
    totalRevenue: number;
}
