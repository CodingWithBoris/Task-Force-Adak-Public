import { Schema, model, Document } from "mongoose";

export interface IFormAutoGradeState extends Document {
  formId: string;
  sheetId?: string;
  sheetName?: string;
  lastRow?: number;
  updatedAt: Date;
  createdAt: Date;
}

const FormAutoGradeStateSchema = new Schema<IFormAutoGradeState>(
  {
    formId: { type: String, required: true, unique: true, index: true },
    sheetId: { type: String },
    sheetName: { type: String },
    lastRow: { type: Number },
  },
  {
    timestamps: true,
    versionKey: false,
  },
);

export default model<IFormAutoGradeState>(
  "FormAutoGradeState",
  FormAutoGradeStateSchema,
);
