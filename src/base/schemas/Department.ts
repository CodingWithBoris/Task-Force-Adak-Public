/**
 * @file src/base/schemas/Department.ts
 * @description Defines the department Mongoose schema/model with persisted fields, defaults, and structure required by TF-A data workflows.
 */
import { Schema, model, Document } from "mongoose";

export interface ISubDepartmentMember {
  userId: string;
  rank: string;
}

export interface ISubDepartment {
  name: string;
  members: ISubDepartmentMember[];
}

export interface IDepartment extends Document {
  name: string;
  discordRoleId: string;
  leadRoleId: string;
  subDepartments: ISubDepartment[];
}

const SubDepartmentMemberSchema = new Schema<ISubDepartmentMember>(
  {
    userId: { type: String, required: true },
    rank: { type: String, required: true },
  },
  { _id: false },
);

const SubDepartmentSchema = new Schema<ISubDepartment>(
  {
    name: { type: String, required: true },
    members: { type: [SubDepartmentMemberSchema], default: [] },
  },
  { _id: false },
);

const DepartmentSchema = new Schema<IDepartment>(
  {
    name: { type: String, required: true, unique: true },
    discordRoleId: { type: String, required: true },
    leadRoleId: { type: String, required: true },
    subDepartments: { type: [SubDepartmentSchema], default: [] },
  },
  { timestamps: true },
);

export default model<IDepartment>("Department", DepartmentSchema);
