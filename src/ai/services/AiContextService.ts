import AiDocumentModel from "../models/aiDocument.models";
import AiEmbeddingService from "./AiEmbeddingService";
import { chunkText } from "../utils/textChunker";

export default class AiContextService {
  static async ingestDocument(
    title: string,
    content: string,
    source?: string,
    tags?: string[],
  ): Promise<void> {
    const chunks = chunkText(content);

    await Promise.all(
      chunks.map(async (chunk) => {
        const embedding = await AiEmbeddingService.embed(chunk);
        await AiDocumentModel.create({
          title,
          content: chunk,
          source,
          tags,
          embedding,
        });
      }),
    );
  }
}
