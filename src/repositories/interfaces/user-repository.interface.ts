import { IUser } from "../../interface/user.interface";

/** What the booking flow needs to know about a member. */
export interface BookingUserReader {
    findUser(userId: string): Promise<IUser | null>;
}
