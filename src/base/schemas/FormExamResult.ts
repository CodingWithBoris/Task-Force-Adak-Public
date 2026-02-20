/**
 * @file src/base/schemas/FormExamResult.ts
 * @description Defines the form exam result Mongoose schema/model with persisted fields, defaults, and structure required by TF-A data workflows.
 */
import { Schema, model, Document } from "mongoose";

export interface IFormExamResult extends Document {
  formId: string;
  formName: string;
  responseRow: number;
  respondentName?: string;
  autoScore?: number;
  autoScoreMax?: number;
  aiScore?: number;
  aiMaxScore?: number;
  totalScore?: number;
  totalMax?: number;
  percent?: number;
  passed?: boolean;
  aiNotes?: string;
  responses?: Record<string, string>;
  createdAt: Date;
  updatedAt: Date;
}

const FormExamResultSchema = new Schema<IFormExamResult>(
  {
    formId: { type: String, required: true, index: true },
    formName: { type: String, required: true },
    responseRow: { type: Number, required: true },
    respondentName: { type: String },
    autoScore: { type: Number },
    autoScoreMax: { type: Number },
    aiScore: { type: Number },
    aiMaxScore: { type: Number },
    totalScore: { type: Number },
    totalMax: { type: Number },
    percent: { type: Number },
    passed: { type: Boolean },
    aiNotes: { type: String },
    responses: { type: Schema.Types.Mixed },
  },
  {
    timestamps: true,
    versionKey: false,
  },
);

export default model<IFormExamResult>("FormExamResult", FormExamResultSchema);
