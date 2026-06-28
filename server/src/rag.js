import { pipeline } from '@xenova/transformers';
import fs from 'fs';
import path from 'path';

const DB_FILE_PATH = path.join(process.cwd(), 'rag_embeddings_db.json');

let localBackupDB = [];
let embeddingPipeline = null;

if (fs.existsSync(DB_FILE_PATH)) {
  try {
    const rawData = fs.readFileSync(DB_FILE_PATH, 'utf8');
    localBackupDB = JSON.parse(rawData);
    console.log(`Database loaded from disk! ${localBackupDB.length} chunks recovered.`);
  } catch (err) {
    console.log("Error loading database file, starting fresh.");
    localBackupDB = [];
  }
}

async function getEmbeddingPipeline() {
  if (!embeddingPipeline) {
    console.log("Loading local HuggingFace embedding model...");
    embeddingPipeline = await pipeline('feature-extraction', 'Xenova/all-MiniLM-L6-v2');
  }
  return embeddingPipeline;
}

async function getEmbedding(text) {
  const extractor = await getEmbeddingPipeline();
  const output = await extractor(text, { pooling: 'mean', normalize: true });
  return Array.from(output.data);
}

function cosineSimilarity(vecA, vecB) {
  let dotProduct = 0.0;
  let normA = 0.0;
  let normB = 0.0;
  for (let i = 0; i < vecA.length; i++) {
    dotProduct += vecA[i] * vecB[i];
    normA += vecA[i] * vecA[i];
    normB += vecB[i] * vecB[i];
  }
  if (normA === 0 || normB === 0) return 0;
  return dotProduct / (Math.sqrt(normA) * Math.sqrt(normB));
}

export async function buildKnowledgeBase({ documentName, text }) {
  const chunks = chunkText(normalizeWhitespace(text));
  console.log(`Generating local embeddings for ${chunks.length} chunks...`);
  localBackupDB = []; 

  for (let i = 0; i < chunks.length; i++) {
    const chunkTextContent = chunks[i];
    const embedding = await getEmbedding(chunkTextContent);
    localBackupDB.push({
      id: `chunk_${i + 1}`,
      text: chunkTextContent,
      embedding: embedding,
      documentName: documentName
    });
  }
  console.log("All vector data has been successfully saved to the local structured runtime!");

  fs.writeFileSync(DB_FILE_PATH, JSON.stringify(localBackupDB, null, 2), 'utf8');
  return {
    documentName,
    chunksCount: chunks.length,
    uploadedAt: new Date().toISOString(),
  };
}

export async function retrieveRelevantChunks(question, limit = 4) {
  if (!localBackupDB || localBackupDB.length === 0) {
    console.log("Database is empty. Please upload a PDF first.");
    return [];
  }
  const questionEmbedding = await getEmbedding(question);
  const scoredItems = localBackupDB.map(item => {
    const score = cosineSimilarity(questionEmbedding, item.embedding);
    return {
      id: item.id,
      text: item.text,
      score: score,
      documentName: item.documentName
    };
  });
  return scoredItems.sort((a, b) => b.score - a.score).slice(0, limit);
}

export function answerFromContext(question, matches) {
  if (!matches || !matches.length) return 'I could not find a relevant answer.';
  return matches[0].text; 
}

function normalizeWhitespace(text) { return text.replace(/\s+/g, ' ').trim(); }
function chunkText(text, maxWords = 130, overlap = 28) {
  const words = text.split(' ');
  const chunks = [];
  for (let start = 0; start < words.length; start += maxWords - overlap) {
    const chunk = words.slice(start, start + maxWords).join(' ').trim();
    if (chunk) chunks.push(chunk);
  }
  return chunks;
}