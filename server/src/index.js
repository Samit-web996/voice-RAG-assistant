import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import multer from 'multer';
import fs from 'fs';
import pdfParse from 'pdf-parse';
import Groq from 'groq-sdk';
import {
  buildKnowledgeBase,
  answerFromContext,
  retrieveRelevantChunks,
} from './rag.js';

const app = express();
const port = process.env.PORT || 5000;

// Configure multi-part file uploads using disk storage
const storage = multer.diskStorage({
  destination: function (req, file, cb) {
    cb(null, 'uploads/'); 
  },
  filename: function (req, file, cb) {
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
    cb(null, uniqueSuffix + '-' + file.originalname);
  }
});

const upload = multer({
  storage: storage,
  limits: { fileSize: 8 * 1024 * 1024 }, // 8 MB structural upload limit
});

let knowledgeBase = {
  documentName: null,
  chunks: [],
  uploadedAt: null,
};

// Initialize Groq SDK client if API key exists in environment
const ai = process.env.GROQ_API_KEY
  ? new Groq({ apiKey: process.env.GROQ_API_KEY })
  : null;

app.use(cors({ origin: process.env.CLIENT_ORIGIN || 'http://localhost:5173' }));
app.use(express.json({ limit: '1mb' }));

// Server API health monitoring checkpoint
app.get('/api/health', (_req, res) => {
  res.json({
    ok: true,
    documentName: knowledgeBase.documentName,
    chunks: knowledgeBase.chunksCount,
    llm: ai ? 'groq' : 'local-grounded-fallback',
  });
});

// Document processing endpoint to extract and chunk PDF contents
app.post('/api/upload', upload.single('document'), async (req, res, next) => {
  try {
    if (!req.file) {
      return res.status(400).json({ error: 'Please upload a PDF document.' });
    }

    if (req.file.mimetype !== 'application/pdf') {
      return res.status(400).json({ error: 'Only PDF files are supported.' });
    }
    const fileBuffer = fs.readFileSync(req.file.path);

    const parsed = await pdfParse(fileBuffer);
    const text = parsed.text?.trim();

    if (!text) {
      return res.status(422).json({ error: 'No readable text found in this PDF.' });
    }

    knowledgeBase = await buildKnowledgeBase({
      documentName: req.file.originalname,
      text,
    });

    res.json({
      message: 'PDF indexed successfully.',
      documentName: knowledgeBase.documentName,
      chunks: knowledgeBase.chunksCount,
      preview: text.slice(0, 320),
    });
  } catch (error) {
    next(error);
  }
});

// RAG query search endpoint to extract context chunks and get structural answers
app.post('/api/chat', async (req, res, next) => {
  try {
    const question = String(req.body?.question || '').trim();
    if (!question) {
      return res.status(400).json({ error: 'Question is required.' });
    }

    // No need to pass a ChromaDB connection instance; direct string search executes locally
    const matches = await retrieveRelevantChunks(question, 4);
    const context = matches.map((match) => match.text).join('\n\n');
    
    const answer = ai
      ? await answerWithGroq(question, context)
      : answerFromContext(question, matches);

    res.json({
      answer,
      sources: matches.map((match) => ({
        id: match.id,
        score: Number(match.score.toFixed(4)),
        text: match.text,
      })),
      documentName: knowledgeBase.documentName,
      mode: ai ? 'groq' : 'local-grounded-fallback',
    });
  } catch (error) {
    next(error);
  }
});

// Generate dynamic context responses using the structural Llama-3 inference model
async function answerWithGroq(question, context) {
  const chatCompletion = await ai.chat.completions.create({
    messages: [
      {
        role: 'system',
        content: 'You are a helpful RAG assistant. Answer only from the provided context. If the answer is missing, say that the PDF does not contain enough information.',
      },
      {
        role: 'user',
        content: `Context:\n${context}\n\nQuestion: ${question}`,
      },
    ],
    model: 'llama-3.1-8b-instant', 
    temperature: 0.2,
  });

  return chatCompletion.choices[0]?.message?.content?.trim() || 'No answer generated.';
}

// Global server application error catch-all routing layer
app.use((error, _req, res, _next) => {
  console.error(error);
  res.status(500).json({
    error: error.message || 'Something went wrong.',
  });
});

app.listen(port, () => {
  console.log(`Voice RAG server running on http://localhost:${port}`);
});