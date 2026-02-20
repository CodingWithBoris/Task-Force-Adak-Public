/**
 * @file src/base/schemas/CaseRecord.ts
 * @description Defines the case record Mongoose schema/model with persisted fields, defaults, and structure required by TF-A data workflows.
 */
// src/base/schemas/CaseRecord.ts
import { Schema, model, Document } from "mongoose";

// Define an interface for an individual infraction
export interface IInfraction {
    rule: string;         // The rule that was broken
    count: number;        // How many times this rule has been broken
    description?: string; // Optional additional details about the infraction
    timestamp: Date;      // When this infraction was recorded
}

// Define an interface for the case record document
export interface ICaseRecord extends Document {
    userId: string;                  // The user's Discord ID
    recordChannelId: string;         // The forum channel/thread ID representing this case record
    infractions: IInfraction[];      // Array of infraction details
    createdAt: Date;
    updatedAt: Date;
}

// Create the schema for an infraction
const InfractionSchema = new Schema<IInfraction>(
    {
        rule:       { type: String, required: true },
        count:      { type: Number, default: 0, required: true },
        description:{ type: String },
        timestamp:  { type: Date, default: Date.now }
    },
    { _id: false }
);

// Create the main case record schema
const CaseRecordSchema = new Schema<ICaseRecord>(
    {
        userId: { type: String, required: true, unique: true },
        recordChannelId: { type: String, default: "" },  // allow empty until thread is created
        infractions: { type: [InfractionSchema], default: [] }
    },
    {
        timestamps: true
    }
);

// Export the model for use in your bot's code
export default model<ICaseRecord>("CaseRecord", CaseRecordSchema);
