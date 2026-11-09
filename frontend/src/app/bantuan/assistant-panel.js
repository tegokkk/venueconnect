'use client';

import { useId, useState } from 'react';
import Link from 'next/link';
import { Send, Sparkles, RotateCcw, AlertCircle, Bot, User } from 'lucide-react';
import { apiClient } from '@/lib/api-client';

const suggestions = [
  'Gedung berkapasitas 100 - 300 orang',
  'Bagaimana alur peminjaman mahasiswa?',
  'Berapa patokan tarif sewa luar kampus?',
  'Cara mengecek jadwal kosong'
];

export default function AssistantPanel({ instanceId = 'default' }) {
  const questionId = useId();
  const [question, setQuestion] = useState('');
  const [messages, setMessages] = useState([]);
  const [error, setError] = useState('');
  const [isSending, setIsSending] = useState(false);
  const [retryMessage, setRetryMessage] = useState('');

  async function sendMessage(message, appendToLog) {
    if (!message || isSending) return;

    if (appendToLog) setMessages((current) => [...current, { role: 'user', text: message }]);
    setQuestion('');
    setError('');
    setRetryMessage('');
    setIsSending(true);

    try {
      const result = await apiClient.post('/assistant', { message });
      const answer = result?.data?.answer;
      if (typeof answer !== 'string' || !answer.trim()) throw new Error('Respons asisten kosong.');
      setMessages((current) => [...current, { role: 'assistant', text: answer }]);
    } catch (requestError) {
      setRetryMessage(message);
      setError(
        requestError.status === 503
          ? 'Asisten AI belum diaktifkan pada lingkungan ini. Silakan gunakan katalog gedung dan kalender jadwal.'
          : requestError.status === 429
          ? requestError.message
          : requestError.status === 400
          ? requestError.message
          : 'Jawaban belum dapat dimuat. Coba lagi beberapa saat atau gunakan katalog dan jadwal umum.'
      );
    } finally {
      setIsSending(false);
    }
  }

  function sendQuestion(event) {
    event.preventDefault();
    void sendMessage(question.trim(), true);
  }

  const sectionLabel =
    instanceId === 'widget'
      ? 'Percakapan jendela asisten VenueConnect'
      : 'Percakapan halaman bantuan asisten VenueConnect';

  return (
    <section aria-label={sectionLabel} className="flex flex-col bg-white">
      {/* Disclaimer subheader */}
      <div className="border-b border-[#E1E5E1] bg-[#F4F5F2] px-4 py-3 text-xs text-[#626A6C]">
        <p className="leading-relaxed">
          Tanyakan seputar fasilitas, syarat peminjaman, atau tarif sewa katalog. Jangan mencantumkan kata sandi atau data rahasia.
        </p>
      </div>

      {/* Messages / Suggestions stream */}
      <div role="log" aria-label="Riwayat percakapan asisten" aria-live="polite" className="min-h-48 space-y-3.5 p-4">
        {messages.length === 0 ? (
          <div>
            <p className="mb-2.5 flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#626A6C]">
              <Sparkles size={13} className="text-[#245C4D]" aria-hidden="true" />
              <span>Contoh Pertanyaan:</span>
            </p>
            <div className="flex flex-col gap-2">
              {suggestions.map((suggestion) => (
                <button
                  key={suggestion}
                  type="button"
                  onClick={() => sendMessage(suggestion, true)}
                  className="flex min-h-11 items-center justify-between rounded-[12px] border border-[#E1E5E1] bg-[#F4F5F2] px-3.5 py-2.5 text-left text-xs font-semibold text-[#17191B] transition-colors hover:border-[#17191B] hover:bg-white"
                >
                  <span>{suggestion}</span>
                  <span className="text-[#626A6C]" aria-hidden="true">→</span>
                </button>
              ))}
            </div>
          </div>
        ) : (
          messages.map((message, index) => (
            <div
              key={`${message.role}-${index}`}
              className={`flex gap-2.5 ${message.role === 'user' ? 'justify-end' : 'justify-start'}`}
            >
              {message.role === 'assistant' && (
                <div className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-[#17191B] text-white">
                  <Bot size={16} aria-hidden="true" />
                </div>
              )}
              <div
                className={`max-w-[85%] rounded-[16px] px-4 py-2.5 text-sm leading-relaxed ${
                  message.role === 'user'
                    ? 'rounded-tr-none bg-[#17191B] text-white'
                    : 'rounded-tl-none border border-[#E1E5E1] bg-[#F4F5F2] text-[#17191B]'
                }`}
              >
                <p className="whitespace-pre-wrap">{message.text}</p>
              </div>
              {message.role === 'user' && (
                <div className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-[#E1E5E1] text-[#17191B]">
                  <User size={16} aria-hidden="true" />
                </div>
              )}
            </div>
          ))
        )}

        {isSending && (
          <div className="flex items-center gap-2 text-xs font-medium text-[#626A6C]">
            <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-[#17191B] border-t-transparent" aria-hidden="true" />
            <span>Asisten sedang merangkum jawaban...</span>
          </div>
        )}

        {error && (
          <div role="alert" className="rounded-[14px] border border-[#854D0E]/30 bg-[#FEF3C7] p-3.5 text-xs text-[#854D0E]">
            <div className="flex items-start gap-2">
              <AlertCircle size={15} className="mt-0.5 shrink-0 text-[#854D0E]" aria-hidden="true" />
              <p className="leading-relaxed">{error}</p>
            </div>
            <div className="mt-3 flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={isSending}
                onClick={() => void sendMessage(retryMessage, false)}
                className="inline-flex min-h-9 items-center gap-1.5 rounded-full border border-[#854D0E]/40 bg-white px-3.5 py-1.5 text-xs font-semibold text-[#854D0E] hover:bg-[#FEF3C7]"
              >
                <RotateCcw size={12} aria-hidden="true" /> Coba lagi
              </button>
              <Link href="/gedung" className="inline-flex min-h-9 items-center px-2 text-xs font-semibold text-[#17191B] underline">
                Buka katalog
              </Link>
              <Link href="/jadwal" className="inline-flex min-h-9 items-center px-2 text-xs font-semibold text-[#17191B] underline">
                Lihat jadwal
              </Link>
            </div>
          </div>
        )}
      </div>

      {/* Input Form */}
      <form onSubmit={sendQuestion} className="border-t border-[#E1E5E1] p-3 sm:p-4">
        <div className="flex items-end gap-2">
          <div className="min-w-0 flex-1">
            <label htmlFor={questionId} className="sr-only">Tulis pertanyaan untuk asisten</label>
            <textarea
              id={questionId}
              value={question}
              onChange={(event) => setQuestion(event.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  if (question.trim() && !isSending) {
                    void sendMessage(question.trim(), true);
                  }
                }
              }}
              maxLength={1200}
              rows={2}
              placeholder="Tulis pertanyaan (tekan Enter untuk mengirim)..."
              className="w-full resize-none rounded-[12px] border border-[#E1E5E1] bg-white p-3 text-sm text-[#17191B] placeholder:text-[#626A6C]"
            />
          </div>
          <button
            type="submit"
            disabled={!question.trim() || isSending}
            aria-label="Kirim pertanyaan"
            className="inline-flex min-h-11 min-w-11 h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#17191B] text-white transition-colors hover:bg-[#2F3336] disabled:cursor-not-allowed disabled:bg-[#E1E5E1] disabled:text-[#626A6C]"
          >
            <Send size={16} aria-hidden="true" />
          </button>
        </div>
      </form>
    </section>
  );
}
