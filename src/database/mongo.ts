import mongoose from "mongoose";
import AiIndexGuard from "../ai/services/AiIndexGuard";

export async function connectMongo(uri: string) {
  await mongoose.connect(uri);
  await AiIndexGuard.assertVectorIndex();
}
