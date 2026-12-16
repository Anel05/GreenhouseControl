import {
  useEffect,
  useRef,
  useState,
  type FormEvent,
  type KeyboardEvent,
} from "react";
import {
  Bot,
  LoaderCircle,
  RotateCcw,
  Send,
  Sparkles,
  Trash2,
  TriangleAlert,
  User,
} from "lucide-react";

import MarkdownText from "../components/MarkdownText";

// Тот же адрес backend, что и на остальных страницах проекта.
const AI_CHAT_URL = "http://localhost:3000/api/ai/chat";

// Совпадает с ограничением Zod-схемы в backend/src/routes/aiRoutes.js.
const MAX_MESSAGE_LENGTH = 4000;

const SUGGESTIONS = [
  "Проанализируй состояние моих теплиц",
  "Какие датчики показывают отклонения?",
  "Как улучшить влажность почвы?",
  "Какая температура оптимальна для выращивания томатов?",
  "Что означает повышенный уровень CO₂?",
];

type ChatStatus = "idle" | "loading" | "success" | "error";

type ChatMessage =
  | { id: string; role: "user"; text: string; time: string }
  | { id: string; role: "assistant"; text: string; time: string }
  | {
      id: string;
      role: "error";
      text: string;
      time: string;
      retryText: string;
    };

function createId() {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

function currentTime() {
  return new Date().toLocaleTimeString("ru-RU", {
    hour: "2-digit",
    minute: "2-digit",
  });
}

// Понятное сообщение для пользователя вместо технических деталей backend.
function errorMessageForStatus(status: number, serverMessage?: string) {
  switch (status) {
    case 400:
      return serverMessage || "Проверьте текст сообщения и попробуйте снова.";
    case 401:
      return "Сессия истекла. Войдите в систему заново.";
    case 403:
      return "У вашей учётной записи нет доступа к AI-помощнику.";
    case 429:
      return "Слишком много запросов. Подождите немного и попробуйте снова.";
    case 502:
    case 503:
      return "AI-помощник временно недоступен. Попробуйте позже.";
    default:
      return "Не удалось получить ответ AI-помощника. Попробуйте ещё раз.";
  }
}

async function requestAnswer(
  message: string,
  signal: AbortSignal
): Promise<string> {
  let response: Response;

  try {
    response = await fetch(AI_CHAT_URL, {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ message }),
      signal,
    });
  } catch (reason) {
    if (signal.aborted) throw reason;
    throw new Error(
      "Нет соединения с сервером. Проверьте, что backend запущен.",
      { cause: reason }
    );
  }

  // Ответ может быть не JSON (например, от rate limiter), поэтому разбираем осторожно.
  const data: unknown = await response.json().catch(() => null);
  const body =
    typeof data === "object" && data !== null
      ? (data as Record<string, unknown>)
      : {};

  if (!response.ok) {
    const serverMessage =
      typeof body.message === "string" ? body.message : undefined;
    throw new Error(errorMessageForStatus(response.status, serverMessage));
  }

  const answer = typeof body.answer === "string" ? body.answer.trim() : "";

  if (!answer) {
    throw new Error(
      "AI-помощник вернул пустой ответ. Попробуйте переформулировать вопрос."
    );
  }

  return answer;
}

export default function AiAssistant() {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [draft, setDraft] = useState("");
  const [status, setStatus] = useState<ChatStatus>("idle");

  // Ref защищает от двойной отправки ещё до того, как React перерисует кнопку.
  const inFlightRef = useRef(false);
  const controllerRef = useRef<AbortController | null>(null);
  const messagesRef = useRef<HTMLDivElement>(null);

  const isLoading = status === "loading";
  const trimmedDraft = draft.trim();
  const isTooLong = draft.length > MAX_MESSAGE_LENGTH;
  const canSend = !isLoading && trimmedDraft.length > 0 && !isTooLong;
  const lastMessage = messages[messages.length - 1];

  // Отменяем незавершённый запрос при уходе со страницы.
  useEffect(() => {
    return () => controllerRef.current?.abort();
  }, []);

  // Прокрутка к последнему сообщению.
  useEffect(() => {
    const list = messagesRef.current;
    if (list) list.scrollTo({ top: list.scrollHeight, behavior: "smooth" });
  }, [messages, status]);

  async function sendMessage(text: string, retryOfErrorId?: string) {
    const message = text.trim();

    if (!message || message.length > MAX_MESSAGE_LENGTH) return;
    if (inFlightRef.current) return;

    inFlightRef.current = true;
    const controller = new AbortController();
    controllerRef.current = controller;

    setStatus("loading");

    if (retryOfErrorId) {
      // Повтор: вопрос уже есть в истории, убираем только карточку ошибки.
      setMessages((previous) =>
        previous.filter((item) => item.id !== retryOfErrorId)
      );
    } else {
      setMessages((previous) => [
        ...previous,
        { id: createId(), role: "user", text: message, time: currentTime() },
      ]);
      setDraft("");
    }

    try {
      const answer = await requestAnswer(message, controller.signal);
      if (controller.signal.aborted) return;

      setMessages((previous) => [
        ...previous,
        { id: createId(), role: "assistant", text: answer, time: currentTime() },
      ]);
      setStatus("success");
    } catch (reason) {
      if (controller.signal.aborted) return;

      setMessages((previous) => [
        ...previous,
        {
          id: createId(),
          role: "error",
          text:
            reason instanceof Error
              ? reason.message
              : "Не удалось получить ответ AI-помощника.",
          time: currentTime(),
          retryText: message,
        },
      ]);
      setStatus("error");
    } finally {
      if (controllerRef.current === controller) {
        controllerRef.current = null;
        inFlightRef.current = false;
      }
    }
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (canSend) void sendMessage(draft);
  }

  function handleKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    // Enter — отправить, Shift+Enter — новая строка.
    if (
      event.key === "Enter" &&
      !event.shiftKey &&
      !event.nativeEvent.isComposing
    ) {
      event.preventDefault();
      if (canSend) void sendMessage(draft);
    }
  }

  function clearChat() {
    if (isLoading) return;
    setMessages([]);
    setStatus("idle");
  }

  return (
    <div className="dashboard-page ai-page">
      <div className="page-heading">
        <div>
          <span className="eyebrow">ПОМОЩНИК ПО МИКРОКЛИМАТУ</span>
          <h1>AI Assistant</h1>
          <p>
            Анализирует показания датчиков, пороговые значения и последние
            предупреждения, подсказывает, как ухаживать за растениями.
          </p>
        </div>

        <button
          type="button"
          className="secondary-button ai-clear-button"
          onClick={clearChat}
          disabled={isLoading || messages.length === 0}
        >
          <Trash2 size={16} />
          Очистить чат
        </button>
      </div>

      <section className="panel ai-chat" aria-busy={isLoading}>
        <div className="ai-chat-notice">
          <Sparkles size={17} />
          <p>
            Ответы формирует внешний AI-сервис на основе последних данных
            PostgreSQL. Показания сейчас генерирует симулятор датчиков, реальные
            устройства не подключены. Общие советы по агрономии помощник
            отделяет от данных ваших теплиц.
          </p>
        </div>

        <div
          className="ai-messages"
          ref={messagesRef}
          role="log"
          aria-live="polite"
          aria-label="История переписки с AI-помощником"
        >
          {messages.length === 0 && !isLoading && (
            <div className="ai-empty">
              <div className="ai-empty-icon">
                <Bot size={28} />
              </div>
              <h2>Задайте вопрос о своих теплицах</h2>
              <p>
                Например, попросите проверить отклонения или объяснить, как
                поддерживать нужную влажность. Можно начать с подсказки:
              </p>

              <div className="ai-suggestions">
                {SUGGESTIONS.map((suggestion) => (
                  <button
                    key={suggestion}
                    type="button"
                    className="ai-suggestion"
                    onClick={() => void sendMessage(suggestion)}
                    disabled={isLoading}
                  >
                    {suggestion}
                  </button>
                ))}
              </div>
            </div>
          )}

          {messages.map((item) => {
            const isLastError =
              item.role === "error" && item.id === lastMessage?.id;

            return (
              <article className={`ai-message ${item.role}`} key={item.id}>
                <div className="ai-avatar" aria-hidden="true">
                  {item.role === "user" && <User size={17} />}
                  {item.role === "assistant" && <Bot size={17} />}
                  {item.role === "error" && <TriangleAlert size={17} />}
                </div>

                <div className="ai-bubble">
                  {item.role === "assistant" ? (
                    <MarkdownText text={item.text} />
                  ) : (
                    <p className="ai-bubble-text">{item.text}</p>
                  )}

                  <div className="ai-bubble-meta">
                    <span>
                      {item.role === "user"
                        ? "Вы"
                        : item.role === "assistant"
                          ? "AI-помощник"
                          : "Ошибка"}
                    </span>
                    <span>{item.time}</span>
                  </div>

                  {item.role === "error" && isLastError && (
                    <button
                      type="button"
                      className="ai-retry-button"
                      onClick={() => void sendMessage(item.retryText, item.id)}
                      disabled={isLoading}
                    >
                      <RotateCcw size={14} />
                      Повторить отправку
                    </button>
                  )}
                </div>
              </article>
            );
          })}

          {isLoading && (
            <article className="ai-message assistant">
              <div className="ai-avatar" aria-hidden="true">
                <Bot size={17} />
              </div>
              <div className="ai-bubble ai-typing">
                <span className="ai-typing-dot" />
                <span className="ai-typing-dot" />
                <span className="ai-typing-dot" />
                <span className="ai-typing-label">Анализирую данные…</span>
              </div>
            </article>
          )}
        </div>

        <form className="ai-composer" onSubmit={handleSubmit}>
          <label htmlFor="ai-message-input" className="visually-hidden">
            Вопрос AI-помощнику
          </label>
          <textarea
            id="ai-message-input"
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="Спросите о микроклимате, датчиках или уходе за растениями…"
            rows={2}
          />

          <div className="ai-composer-footer">
            <small className={isTooLong ? "over" : ""}>
              {draft.length}/{MAX_MESSAGE_LENGTH}
              <span className="ai-hint">
                {" "}
                · Enter — отправить, Shift+Enter — новая строка
              </span>
            </small>

            <button
              type="submit"
              className="primary-button ai-send-button"
              disabled={!canSend}
            >
              {isLoading ? (
                <LoaderCircle size={16} className="ai-spin" />
              ) : (
                <Send size={16} />
              )}
              <span>{isLoading ? "Отправка…" : "Отправить"}</span>
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}
