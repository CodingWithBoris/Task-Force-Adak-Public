/**
 * @file src/base/schemas/DepartmentMember.ts
 * @description Defines the department member Mongoose schema/model with persisted fields, defaults, and structure required by TF-A data workflows.
 */
import { Schema, model, Document } from "mongoose";

export interface IDepartmentMember extends Document {
  discordId: string;
  discordTag: string;
  displayName: string;
  department: string;
  subDepartment: string;
  rank: string;
  createdAt: Date;
  updatedAt: Date;
}

const DepartmentMemberSchema = new Schema<IDepartmentMember>(
  {
    discordId: { type: String, required: true, index: true },
    discordTag: { type: String, required: true },
    displayName: { type: String, required: true },
    department: { type: String, required: true },
    subDepartment: { type: String, default: "" },
    rank: { type: String, required: true },
  },
  {
    timestamps: true,
    versionKey: false,
  },
);

DepartmentMemberSchema.index(
  { discordId: 1, department: 1, subDepartment: 1 },
  { unique: true },
);

export default model<IDepartmentMember>("DepartmentMember", DepartmentMemberSchema);
