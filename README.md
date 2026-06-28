# Voice RAG Assistant

Voice RAG pipeline:

```text
Voice -> Text -> Retrieval -> LLM -> Voice Response
```

## Run

```bash
npm run install:all
npm run sample
npm run dev
```

Client: `http://localhost:5173`

Server: `http://localhost:5000`

## Optional OpenAI LLM

The app works without an API key using a local grounded-answer fallback. To use OpenAI for the final answer:

```bash
cd server
copy .env.example .env
```

Add your `OPENAI_API_KEY`, then restart the server.
