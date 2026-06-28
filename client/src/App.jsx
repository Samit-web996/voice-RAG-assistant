import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Bot,
  FileText,
  Loader2,
  Mic,
  MicOff,
  Send,
  Sparkles,
  Upload,
  Volume2,
  VolumeX,
} from 'lucide-react';

const API_BASE = import.meta.env.VITE_API_BASE || 'http://localhost:5000';

export default function App() {
  const [question, setQuestion] = useState('');
  const [answer, setAnswer] = useState('');
  const [sources, setSources] = useState([]);
  const [documentInfo, setDocumentInfo] = useState(null);
  const [isUploading, setIsUploading] = useState(false);
  const [isAsking, setIsAsking] = useState(false);
  const [isListening, setIsListening] = useState(false);
  const [voiceEnabled, setVoiceEnabled] = useState(true);
  const [notice, setNotice] = useState('');
  const recognitionRef = useRef(null);

  const speechSupported = useMemo(
    () => typeof window !== 'undefined' && ('SpeechRecognition' in window || 'webkitSpeechRecognition' in window),
    []
  );
  const synthSupported = useMemo(() => typeof window !== 'undefined' && 'speechSynthesis' in window, []);

  useEffect(() => {
    fetch(`${API_BASE}/api/health`)
      .then((res) => res.json())
      .then((data) => {
        if (data.documentName) {
          setDocumentInfo({ name: data.documentName, chunks: data.chunks });
        }
      })
      .catch(() => setNotice('Backend is not reachable. Start the Node server first.'));
  }, []);

  useEffect(() => {
    if (!speechSupported) return;
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    const recognition = new SpeechRecognition();
    recognition.lang = 'en-IN';
    recognition.interimResults = false;
    recognition.continuous = false;
    recognition.onresult = (event) => {
      const transcript = event.results?.[0]?.[0]?.transcript || '';
      setQuestion(transcript);
      setIsListening(false);
    };
    recognition.onerror = () => {
      setNotice('Voice input failed. Please type the question or try again.');
      setIsListening(false);
    };
    recognition.onend = () => setIsListening(false);
    recognitionRef.current = recognition;
  }, [speechSupported]);

  async function handleUpload(event) {
    const file = event.target.files?.[0];
    if (!file) return;

    const formData = new FormData();
    formData.append('document', file);
    setIsUploading(true);
    setNotice('');

    try {
      const response = await fetch(`${API_BASE}/api/upload`, {
        method: 'POST',
        body: formData,
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Upload failed.');
      setDocumentInfo({ name: data.documentName, chunks: data.chunks, preview: data.preview });
      setAnswer('');
      setSources([]);
      setNotice('PDF uploaded and indexed. Ask a question now.');
    } catch (error) {
      setNotice(error.message);
    } finally {
      setIsUploading(false);
      event.target.value = '';
    }
  }

  async function askQuestion(event) {
    event?.preventDefault();
    if (!question.trim() || isAsking) return;

    setIsAsking(true);
    setNotice('');
    setAnswer('');
    setSources([]);

    try {
      const response = await fetch(`${API_BASE}/api/chat`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ question }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Could not answer.');
      setAnswer(data.answer);
      setSources(data.sources || []);
      if (voiceEnabled && synthSupported) speak(data.answer);
    } catch (error) {
      setNotice(error.message);
    } finally {
      setIsAsking(false);
    }
  }

  function toggleListening() {
    if (!speechSupported) {
      setNotice('Speech recognition is not supported in this browser. Chrome or Edge works best.');
      return;
    }

    if (isListening) {
      recognitionRef.current?.stop();
      setIsListening(false);
      return;
    }

    setNotice('');
    setIsListening(true);
    recognitionRef.current?.start();
  }

  function speak(text) {
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text.replace(/\n/g, ' '));
    utterance.lang = 'en-IN';
    utterance.rate = 0.98;
    window.speechSynthesis.speak(utterance);
  }

  function stopVoice() {
    if (synthSupported) window.speechSynthesis.cancel();
    setVoiceEnabled(false);
  }

  return (
    <main className="min-h-screen bg-[#f6f7fb] text-slate-950">
      <section className="mx-auto flex min-h-screen w-full max-w-7xl flex-col px-4 py-5 sm:px-6 lg:px-8">
        <header className="flex flex-col gap-4 border-b border-slate-200 pb-5 md:flex-row md:items-center md:justify-between">
          <div className="flex items-center gap-3">
            <div className="grid h-11 w-11 place-items-center rounded-lg bg-slate-950 text-white shadow-soft">
              <Bot size={22} />
            </div>
            <div>
              <h1 className="text-2xl font-semibold tracking-normal sm:text-3xl">Voice RAG Assistant</h1>
              <p className="text-sm text-slate-600">Speak, retrieve from PDF, answer, and listen back.</p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg bg-white px-4 py-2.5 text-sm font-medium text-slate-800 shadow-sm ring-1 ring-slate-200 transition hover:bg-slate-50">
              {isUploading ? <Loader2 className="animate-spin" size={17} /> : <Upload size={17} />}
              Upload PDF
              <input className="hidden" type="file" accept="application/pdf" onChange={handleUpload} />
            </label>
            <button
              className="inline-flex items-center gap-2 rounded-lg bg-white px-3 py-2.5 text-sm font-medium text-slate-800 shadow-sm ring-1 ring-slate-200 transition hover:bg-slate-50"
              onClick={() => (voiceEnabled ? stopVoice() : setVoiceEnabled(true))}
              type="button"
            >
              {voiceEnabled ? <Volume2 size={17} /> : <VolumeX size={17} />}
              Voice
            </button>
          </div>
        </header>

        <div className="grid flex-1 gap-5 py-5 lg:grid-cols-[0.9fr_1.4fr]">
          <aside className="space-y-5">
            <section className="rounded-lg bg-white p-5 shadow-sm ring-1 ring-slate-200">
              <div className="mb-4 flex items-center justify-between gap-3">
                <div>
                  <h2 className="text-base font-semibold">Knowledge Base</h2>
                  <p className="text-sm text-slate-600">Upload the sample PDF or your own document.</p>
                </div>
                <FileText className="text-cyan-700" size={22} />
              </div>

              {documentInfo ? (
                <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-4">
                  <p className="text-sm font-semibold text-emerald-950">{documentInfo.name}</p>
                  <p className="mt-1 text-sm text-emerald-800">{documentInfo.chunks} searchable chunks indexed</p>
                </div>
              ) : (
                <div className="rounded-lg border border-dashed border-slate-300 bg-slate-50 p-4 text-sm text-slate-600">
                  No PDF indexed yet. Use `server/samples/voice-rag-company-faq.pdf` after generating the sample.
                </div>
              )}
            </section>

            <section className="rounded-lg bg-slate-950 p-5 text-white shadow-soft">
              <div className="mb-4 flex items-center gap-2">
                <Sparkles className="text-amber-300" size={20} />
                <h2 className="text-base font-semibold">Pipeline</h2>
              </div>
              <div className="grid gap-2 text-sm text-slate-200">
                {['Voice to Text', 'PDF Retrieval', 'LLM Answer', 'Voice Response'].map((item, index) => (
                  <div key={item} className="flex items-center gap-3 rounded-lg bg-white/8 px-3 py-2 ring-1 ring-white/10">
                    <span className="grid h-6 w-6 place-items-center rounded-md bg-cyan-400 text-xs font-bold text-slate-950">
                      {index + 1}
                    </span>
                    {item}
                  </div>
                ))}
              </div>
            </section>
          </aside>

          <section className="flex min-h-[620px] flex-col rounded-lg bg-white shadow-soft ring-1 ring-slate-200">
            <div className="border-b border-slate-200 p-4 sm:p-5">
              <form className="flex flex-col gap-3 sm:flex-row" onSubmit={askQuestion}>
                <div className="flex flex-1 items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 focus-within:border-cyan-600 focus-within:bg-white">
                  <button
                    className={`grid h-10 w-10 shrink-0 place-items-center rounded-lg transition ${
                      isListening ? 'bg-rose-600 text-white' : 'bg-slate-950 text-white hover:bg-slate-800'
                    }`}
                    onClick={toggleListening}
                    title={isListening ? 'Stop listening' : 'Start voice input'}
                    type="button"
                  >
                    {isListening ? <MicOff size={18} /> : <Mic size={18} />}
                  </button>
                  <input
                    className="h-10 min-w-0 flex-1 bg-transparent text-sm outline-none placeholder:text-slate-400"
                    onChange={(event) => setQuestion(event.target.value)}
                    placeholder="Ask: What is the refund policy?"
                    value={question}
                  />
                </div>
                <button
                  className="inline-flex h-14 items-center justify-center gap-2 rounded-lg bg-cyan-700 px-5 text-sm font-semibold text-white transition hover:bg-cyan-800 disabled:cursor-not-allowed disabled:bg-slate-300"
                  disabled={isAsking || !question.trim()}
                  type="submit"
                >
                  {isAsking ? <Loader2 className="animate-spin" size={18} /> : <Send size={18} />}
                  Ask
                </button>
              </form>
              {notice && <p className="mt-3 rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-900">{notice}</p>}
            </div>

            <div className="grid flex-1 gap-4 p-4 sm:p-5 xl:grid-cols-[1fr_0.85fr]">
              <article className="flex min-h-[360px] flex-col rounded-lg border border-slate-200 bg-slate-50 p-5">
                <div className="mb-4 flex items-center gap-2 text-sm font-semibold text-slate-700">
                  <Bot size={18} />
                  Assistant Answer
                </div>
                <div className="flex-1 whitespace-pre-wrap text-base leading-7 text-slate-900">
                  {isAsking ? (
                    <div className="flex items-center gap-2 text-slate-600">
                      <Loader2 className="animate-spin" size={18} />
                      Retrieving relevant context...
                    </div>
                  ) : (
                    answer || 'Upload a PDF, speak or type a question, then the answer will appear here.'
                  )}
                </div>
              </article>

              <article className="rounded-lg border border-slate-200 p-5">
                <h2 className="mb-3 text-sm font-semibold text-slate-700">Retrieved Sources</h2>
                <div className="space-y-3">
                  {sources.length ? (
                    sources.map((source) => (
                      <div key={source.id} className="rounded-lg bg-slate-50 p-3 text-sm ring-1 ring-slate-200">
                        <div className="mb-2 flex items-center justify-between gap-3">
                          <span className="font-semibold text-slate-800">Chunk {source.id}</span>
                          <span className="rounded-md bg-cyan-50 px-2 py-1 text-xs font-semibold text-cyan-800">
                            {source.score}
                          </span>
                        </div>
                        <p className="line-clamp-6 leading-6 text-slate-600">{source.text}</p>
                      </div>
                    ))
                  ) : (
                    <p className="rounded-lg bg-slate-50 p-4 text-sm leading-6 text-slate-600 ring-1 ring-slate-200">
                      The backend will show the PDF chunks used to answer your question.
                    </p>
                  )}
                </div>
              </article>
            </div>
          </section>
        </div>
      </section>
    </main>
  );
}
