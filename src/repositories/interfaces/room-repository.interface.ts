import { IRoom } from "../../interface/room.interface";

/** What the booking flow needs to know about rooms: one room type with its packages. */
export interface RoomBookingReader {
    findRoomTypeWithPackage(roomTypeId: string, packageId: string): Promise<IRoom | null>;
}
