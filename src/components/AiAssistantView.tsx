import React, { useEffect, useRef, useState } from 'react';
import { ArrowRight, Bot, Info, RotateCcw, Send, User } from 'lucide-react';
import { motion } from 'motion/react';
import {
  ChatMessage,
  Product,
  StockMovement,
  Warehouse,
  WarehouseStock,
} from '../types/inventory';
import { formatDateTime } from '../utils/formatters';
import { generateDemoAssistantReply } from '../utils/inventoryLogic';
import { PageHeader } from './PageHeader';
import ShapeGrid from './reactbits/ShapeGrid';

interface AiAssistantViewProps {
  products: Product[];
  movements: StockMovement[];
  warehouses: Warehouse[];
  warehouseStocks: WarehouseStock[];
  selectedWarehouseId: string;
  isDark: boolean;
}

const SUGGESTED_QUESTIONS = [
  'Compare stock across warehouses',
  'Which products are low in stock?',
  'How many notebooks are available?',
  'Summarize recent stock movements.',
];

function createInitialGreeting(): ChatMessage {
  return {
    id: 'msg-welcome',
    role: 'assistant',
    content:
      'Hello! This is the AI Inventory Assistant frontend interface. Ask a question about your multi-warehouse stock or pick a suggested prompt to preview simulated demo responses.',
    timestamp: new Date().toISOString(),
    isDemoResponse: true,
  };
}

export function AiAssistantView({
  products,
  movements,
  warehouses,
  warehouseStocks,
  selectedWarehouseId,
  isDark,
}: AiAssistantViewProps) {
  const [messages, setMessages] = useState<ChatMessage[]>(() => [createInitialGreeting()]);
  const [input, setInput] = useState('');
  const [inputError, setInputError] = useState<string | null>(null);
  const [pauseGrid, setPauseGrid] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement | null>(null);

  const selectedWarehouse = warehouses.find((w) => w.id === selectedWarehouseId) ?? null;

  useEffect(() => {
    const mqReduce = window.matchMedia('(prefers-reduced-motion: reduce)');
    const mqMobile = window.matchMedia('(max-width: 639px)');
    const sync = () => setPauseGrid(mqReduce.matches || mqMobile.matches);
    sync();
    mqReduce.addEventListener('change', sync);
    mqMobile.addEventListener('change', sync);
    return () => {
      mqReduce.removeEventListener('change', sync);
      mqMobile.removeEventListener('change', sync);
    };
  }, []);

  const sendPrompt = (promptText: string) => {
    const trimmed = promptText.trim();
    if (!trimmed) {
      setInputError('Please enter a question about your inventory before sending.');
      return;
    }
    setInputError(null);

    const now = new Date().toISOString();
    const userMsg: ChatMessage = {
      id: `user-${Date.now()}`,
      role: 'user',
      content: trimmed,
      timestamp: now,
    };

    const replyData = generateDemoAssistantReply(
      trimmed,
      products,
      movements,
      warehouses,
      warehouseStocks,
      selectedWarehouseId
    );
    const assistantMsg: ChatMessage = {
      id: `assistant-${Date.now() + 1}`,
      role: 'assistant',
      content: replyData.content,
      highlights: replyData.highlights,
      isDemoResponse: true,
      timestamp: new Date().toISOString(),
    };

    setMessages((prev) => [...prev, userMsg, assistantMsg]);
    setInput('');

    setTimeout(() => {
      messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }, 50);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    sendPrompt(input);
  };

  return (
    <div className="space-y-6">
      <PageHeader
        contextLabel={
          selectedWarehouse
            ? `Scoped to ${selectedWarehouse.name} (${selectedWarehouse.code})`
            : 'All Warehouses · Consolidated Assistant Context'
        }
        title="AI Inventory Assistant"
        subtitle="Multi-warehouse conversational lookup interface · Frontend prototype preview"
        rightSlot={
          <button
            type="button"
            onClick={() => {
              setMessages([createInitialGreeting()]);
              setInputError(null);
            }}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Reset Conversation</span>
          </button>
        }
      />

      <div className="bg-blue-50/70 dark:bg-blue-950/40 border border-blue-200/80 dark:border-blue-800/70 rounded-xl px-4 py-3 flex items-start gap-3 text-sm text-slate-700 dark:text-slate-300">
        <Info className="w-4 h-4 text-blue-600 dark:text-blue-400 shrink-0 mt-0.5" />
        <div>
          <span className="font-medium text-slate-900 dark:text-slate-100">
            Demo Mode (Frontend Simulation):
          </span>{' '}
          Responses are deterministic simulated replies computed locally from your multi-warehouse
          sample dataset.
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
        <section className="relative overflow-hidden lg:col-span-2 min-w-0 w-full bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-xl shadow-[0_1px_2px_rgba(15,23,42,0.04)] flex flex-col h-[520px] sm:h-[560px]">
          <div className="pointer-events-none absolute inset-0 z-0" aria-hidden="true">
            <ShapeGrid
              shape="square"
              cellSize={36}
              lineWidth={1}
              direction="diagonal"
              speed={0.2}
              lineColor={isDark ? 'rgba(148, 163, 184, 0.1)' : 'rgba(148, 163, 184, 0.14)'}
              hoverColor={isDark ? 'rgba(59, 130, 246, 0.32)' : 'rgba(37, 99, 235, 0.25)'}
              hoverFillColor={isDark ? 'rgba(59, 130, 246, 0.08)' : 'rgba(37, 99, 235, 0.05)'}
              fillOpacity={0.6}
              glow={0}
              fade={0.35}
              clickCascade={false}
              intro={false}
              paused={pauseGrid}
              opacity={0.75}
            />
          </div>

          <div className="relative z-10 px-4 sm:px-5 py-3.5 border-b border-slate-200/80 dark:border-slate-800 bg-white/90 dark:bg-slate-900/90 backdrop-blur-xs flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-8 h-8 rounded-lg bg-[#0B1220] text-white flex items-center justify-center shrink-0 shadow-xs">
                <Bot className="w-4 h-4 text-blue-400" />
              </div>
              <div className="min-w-0">
                <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                  Inventory Assistant
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                  {selectedWarehouse ? selectedWarehouse.name : 'All Warehouses'}
                </p>
              </div>
            </div>
            <span className="text-xs font-mono text-slate-500 dark:text-slate-400 whitespace-nowrap shrink-0">
              Prototype UI
            </span>
          </div>

          <div className="relative z-10 flex-1 min-h-0 overflow-y-auto p-4 sm:p-5 space-y-5">
            {messages.map((msg) => {
              const isUser = msg.role === 'user';
              return (
                <motion.div
                  key={msg.id}
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
                  className={`flex gap-2.5 sm:gap-3 ${isUser ? 'justify-end' : 'justify-start'}`}
                >
                  {!isUser && (
                    <div className="w-8 h-8 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 shadow-2xs flex items-center justify-center shrink-0 mt-0.5">
                      <Bot className="w-4 h-4 text-slate-700 dark:text-slate-300" />
                    </div>
                  )}

                  <div
                    className={`max-w-[85%] min-w-0 rounded-xl px-3.5 sm:px-4 py-3 text-sm ${
                      isUser
                        ? 'bg-blue-600 text-white shadow-[0_2px_8px_rgba(37,99,235,0.22)]'
                        : 'bg-slate-50/95 dark:bg-slate-800/95 border border-slate-200/70 dark:border-slate-700 text-slate-800 dark:text-slate-200 shadow-2xs'
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-0.5 mb-1.5 text-xs">
                      <span
                        className={`font-medium ${
                          isUser ? 'text-blue-100' : 'text-slate-600 dark:text-slate-400'
                        }`}
                      >
                        {isUser ? 'You' : 'Demo Response · Simulated Assistant'}
                      </span>
                      <span
                        className={`font-mono tabular-nums ${
                          isUser ? 'text-blue-100' : 'text-slate-400 dark:text-slate-500'
                        }`}
                      >
                        {formatDateTime(msg.timestamp)}
                      </span>
                    </div>

                    <p className="whitespace-pre-line leading-relaxed break-words">{msg.content}</p>

                    {msg.highlights && msg.highlights.length > 0 && (
                      <div className="mt-3 pt-3 border-t border-slate-200/80 dark:border-slate-700 grid grid-cols-2 sm:grid-cols-3 gap-3">
                        {msg.highlights.map((h) => (
                          <div key={h.label} className="min-w-0">
                            <div className="text-[11px] text-slate-500 dark:text-slate-400">
                              {h.label}
                            </div>
                            <div className="text-sm font-mono tabular-nums font-semibold text-slate-900 dark:text-slate-100 mt-0.5">
                              {h.value}
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  {isUser && (
                    <div className="w-8 h-8 rounded-lg bg-blue-50 dark:bg-blue-950/60 border border-blue-200 dark:border-blue-800 flex items-center justify-center shrink-0 mt-0.5">
                      <User className="w-4 h-4 text-blue-700 dark:text-blue-300" />
                    </div>
                  )}
                </motion.div>
              );
            })}
            <div ref={messagesEndRef} />
          </div>

          <form
            onSubmit={handleSubmit}
            className="relative z-10 p-3 sm:p-4 border-t border-slate-200/80 dark:border-slate-800 bg-slate-50/95 dark:bg-slate-900/95 backdrop-blur-xs"
          >
            <div className="flex items-center gap-2 sm:gap-2.5">
              <label htmlFor="assistant-chat-input" className="sr-only">
                Ask a question about inventory
              </label>
              <input
                id="assistant-chat-input"
                type="text"
                value={input}
                onChange={(e) => {
                  setInput(e.target.value);
                  if (inputError) setInputError(null);
                }}
                placeholder="Ask about warehouses, low-stock items, or movements..."
                className={`flex-1 min-w-0 px-3 sm:px-3.5 py-2.5 text-sm bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 border rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600 ${
                  inputError ? 'border-red-500' : 'border-slate-300 dark:border-slate-700'
                }`}
              />
              <button
                type="submit"
                className="inline-flex items-center gap-1.5 sm:gap-2 px-3 sm:px-4 py-2.5 text-sm font-medium text-white bg-blue-600 rounded-lg shadow-[0_1px_2px_rgba(37,99,235,0.28)] hover:bg-blue-700 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
              >
                <Send className="w-4 h-4" />
                <span>Send</span>
              </button>
            </div>
            {inputError && <p className="mt-1.5 text-xs text-red-600 dark:text-red-400">{inputError}</p>}
          </form>
        </section>

        <aside className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-xl shadow-[0_1px_2px_rgba(15,23,42,0.04)] p-5 space-y-4">
          <div>
            <h3 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
              Suggested Questions
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              Click any prompt to query your multi-warehouse sample inventory.
            </p>
          </div>

          <div className="space-y-2">
            {SUGGESTED_QUESTIONS.map((question) => (
              <button
                key={question}
                type="button"
                onClick={() => sendPrompt(question)}
                className="group w-full flex items-center justify-between gap-2 text-left px-3.5 py-2.5 text-sm text-slate-700 dark:text-slate-200 bg-slate-50/80 dark:bg-slate-800/70 hover:bg-blue-50/80 dark:hover:bg-blue-950/50 hover:text-blue-700 dark:hover:text-blue-300 border border-slate-200/80 dark:border-slate-700 hover:border-blue-200 dark:hover:border-blue-800 rounded-xl transition-all duration-150"
              >
                <span>{question}</span>
                <ArrowRight className="w-3.5 h-3.5 text-slate-400 shrink-0 transition-transform duration-150 group-hover:translate-x-0.5 group-hover:text-blue-600" />
              </button>
            ))}
          </div>

          <div className="pt-4 border-t border-slate-200/80 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400 space-y-1.5">
            <p className="font-medium text-slate-700 dark:text-slate-300">
              Multi-Warehouse Scope
            </p>
            <p className="leading-relaxed">
              Switch the Global Warehouse Selector in the top header to narrow AI Assistant replies
              to a single warehouse or compare all active locations.
            </p>
          </div>
        </aside>
      </div>
    </div>
  );
}
