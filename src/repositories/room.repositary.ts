import { BaseRepository } from "./baseRepositary";
import { ObjectId } from "mongodb";
import roomModel from "../models/room.model";
import { IRoom } from "../interface/room.interface";
import { RoomBookingReader } from "./interfaces/room-repository.interface";

class RoomRespositary extends BaseRepository implements RoomBookingReader {
    constructor() {
        super(roomModel);
    }
    async findRoomTypeWithPackage(roomTypeId: string, packageId: string): Promise<IRoom | null> {
        return await roomModel.findOne({
            _id: roomTypeId,
            "packages._id": packageId,
        });
    }

    async getCountOfRoomByResortId(resortId: string) {
        return await roomModel.find({ resortId: resortId }).count();
    }

    async getRoomByResortIdRoomId(resortId: string, roomId: string) {
        return await roomModel.findOne({
            resortId: new ObjectId(resortId),
            _id: new ObjectId(roomId),
        });
    }

    async updateRoomDetailById(
        roomId: string,
        roomDetail: any,
        roomNumber: any
    ) {
        return await roomModel.updateOne(
            { _id: roomId },
            { $set: { ...roomDetail, roomNumbers: roomNumber } }
        );
    }

    async addDatesToRoom(
        roomTypeId: string | undefined,
        roomId: string | undefined,
        newDatesArray: string[]
    ) {
        return await roomModel.updateOne(
            { _id: roomTypeId, "roomNumbers._id": roomId },
            {
                $addToSet: {
                    "roomNumbers.$.unavailableDates": { $each: newDatesArray },
                },
            }
        );
    }

    async removeDatesFromRoom(
        roomTypeId: string | undefined,
        roomId: string | undefined,
        existingDatesArray: string[]
    ) {
        return await roomModel.updateOne(
            { _id: roomTypeId, "roomNumbers._id": roomId },
            {
                $pull: {
                    "roomNumbers.$.unavailableDates": {
                        $in: existingDatesArray,
                    },
                },
            }
        );
    }

    async changeRoomStatus(roomTypeId: string): Promise<IRoom | null> {
        return await roomModel.findOneAndUpdate(
            { _id: new ObjectId(roomTypeId) },
            [{ $set: { active: { $not: ["$active"] } } }],
            { new: true }
        );
    }
}

export default RoomRespositary;
