import { useEffect, useMemo, useState, type FormEvent } from "react";
import {
  ArrowRight,
  CircleCheck,
  CircleX,
  ClipboardCheck,
  GraduationCap,
  ListChecks,
  Pencil,
  Plus,
  RotateCcw,
  Search,
  Trash2,
  Trophy,
  X,
} from "lucide-react";

const API = "http://localhost:3000/api/quiz";
const MAX_OPTIONS = 6;

type Role = "ADMIN" | "USER";
type Tab = "play" | "manage" | "results";
type Stage = "start" | "loading" | "playing" | "sending" | "finished";

type Question = { id: number; topic: string; question: string; options: string[] };
type ManagedQuestion = Question & { correctIndex: number; explanation: string; isActive: boolean };
type Result = Question & { questionId: number; selectedIndex: number; correctIndex: number; isCorrect: boolean; explanation: string };
type Attempt = { id: number; score: number; total: number; created_at: string; name?: string; email?: string };
type Draft = { topic: string; question: string; options: string[]; correctIndex: number; explanation: string; isActive: boolean };

const emptyDraft: Draft = { topic: "", question: "", options: ["", "", "", ""], correctIndex: 0, explanation: "", isActive: true };

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  let response: Response;
  try {
    response = await fetch(API + path, {
      credentials: "include",
      ...init,
      headers: init?.body ? { "Content-Type": "application/json" } : undefined,
    });
  } catch (reason) {
    throw new Error("Нет соединения с сервером.", { cause: reason });
  }
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.message || "Не удалось выполнить запрос.");
  return data as T;
}

function errorText(reason: unknown) {
  return reason instanceof Error ? reason.message : "Ошибка соединения с сервером.";
}

function percent(score: number, total: number) {
  return Math.round((score / total) * 100);
}

function formatDate(value: string) {
  return new Date(value).toLocaleString("ru-RU", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });
}

function verdict(value: number) {
  if (value >= 90) return "Отлично! Вы хорошо разбираетесь в микроклимате теплиц.";
  if (value >= 70) return "Хороший результат. Посмотрите пояснения к ошибкам.";
  if (value >= 50) return "Неплохо, но стоит повторить материал.";
  return "Попробуйте ещё раз – пояснения ниже помогут разобраться.";
}

export default function Quiz({ role }: { role: Role }) {
  const isAdmin = role === "ADMIN";
  const [tab, setTab] = useState<Tab>("play");

  return (
    <div className="dashboard-page quiz-page">
      <div className="page-heading">
        <div>
          <span className="eyebrow">ПРОВЕРКА ЗНАНИЙ</span>
          <h1>Викторина</h1>
          <p>Тестовые задания о микроклимате теплиц, показателях датчиков и уходе за культурами.</p>
        </div>
      </div>

      {isAdmin && (
        <div className="quiz-tabs" role="tablist">
          <button type="button" role="tab" aria-selected={tab === "play"} className={tab === "play" ? "active" : ""} onClick={() => setTab("play")}><GraduationCap size={17} />Пройти викторину</button>
          <button type="button" role="tab" aria-selected={tab === "manage"} className={tab === "manage" ? "active" : ""} onClick={() => setTab("manage")}><ListChecks size={17} />Вопросы</button>
          <button type="button" role="tab" aria-selected={tab === "results"} className={tab === "results" ? "active" : ""} onClick={() => setTab("results")}><Trophy size={17} />Результаты пользователей</button>
        </div>
      )}

      {tab === "play" && <QuizPlayer />}
      {isAdmin && tab === "manage" && <QuestionManager />}
      {isAdmin && tab === "results" && <AllResults />}
    </div>
  );
}

function QuizPlayer() {
  const [stage, setStage] = useState<Stage>("start");
  const [count, setCount] = useState(10);
  const [questions, setQuestions] = useState<Question[]>([]);
  const [answers, setAnswers] = useState<Record<number, number>>({});
  const [index, setIndex] = useState(0);
  const [results, setResults] = useState<Result[]>([]);
  const [history, setHistory] = useState<Attempt[]>([]);
  const [error, setError] = useState("");

  function loadHistory() {
    return request<{ attempts: Attempt[] }>("/attempts/me")
      .then((data) => setHistory(data.attempts))
      .catch(() => undefined);
  }

  useEffect(() => {
    void loadHistory();
  }, []);

  async function start() {
    setError("");
    setStage("loading");
    try {
      const data = await request<{ questions: Question[] }>(`/questions?limit=${count}`);
      if (data.questions.length === 0) {
        setError("Вопросов пока нет. Администратор может добавить их во вкладке «Вопросы».");
        setStage("start");
        return;
      }
      setQuestions(data.questions);
      setAnswers({});
      setIndex(0);
      setStage("playing");
    } catch (reason) {
      setError(errorText(reason));
      setStage("start");
    }
  }

  async function finish() {
    setStage("sending");
    setError("");
    try {
      const payload = { answers: questions.map((item) => ({ questionId: item.id, optionIndex: answers[item.id] })) };
      const data = await request<{ results: Result[] }>("/attempts", { method: "POST", body: JSON.stringify(payload) });
      setResults(data.results);
      setStage("finished");
      void loadHistory();
    } catch (reason) {
      setError(errorText(reason));
      setStage("playing");
    }
  }

  const best = history.reduce((max, item) => Math.max(max, percent(item.score, item.total)), 0);

  if (stage === "start" || stage === "loading") {
    return (
      <div className="quiz-layout">
        <section className="panel quiz-start">
          <div className="quiz-start-icon"><GraduationCap size={30} /></div>
          <h2>Проверьте свои знания</h2>
          <p>Вопросы выбираются случайно из базы. Ответы проверяет сервер, результат сохраняется в истории.</p>
          <label className="quiz-count">
            Количество вопросов
            <select value={count} onChange={(event) => setCount(Number(event.target.value))}>
              <option value={5}>5</option>
              <option value={10}>10</option>
            </select>
          </label>
          {error && <p className="form-error">{error}</p>}
          <button type="button" className="primary-button" onClick={() => void start()} disabled={stage === "loading"}>
            {stage === "loading" ? "Загрузка…" : "Начать викторину"}<ArrowRight size={17} />
          </button>
        </section>
        <History attempts={history} best={best} />
      </div>
    );
  }

  if (stage === "finished") {
    const score = results.filter((item) => item.isCorrect).length;
    const value = percent(score, results.length);
    return (
      <div className="quiz-finished">
        <section className="panel quiz-score">
          <div className="quiz-score-value"><Trophy size={26} />{score} из {results.length}<span>{value}%</span></div>
          <p>{verdict(value)}</p>
          <button type="button" className="primary-button" onClick={() => setStage("start")}><RotateCcw size={16} />Пройти ещё раз</button>
        </section>
        <section className="panel">
          <div className="panel-heading"><div><h2>Разбор ответов</h2><p>Правильный вариант отмечен зелёным.</p></div></div>
          <ol className="quiz-review">
            {results.map((item) => (
              <li key={item.questionId} className={item.isCorrect ? "correct" : "wrong"}>
                <div className="quiz-review-title">{item.isCorrect ? <CircleCheck size={19} /> : <CircleX size={19} />}<strong>{item.question}</strong></div>
                <p>Ваш ответ: {item.options[item.selectedIndex]}</p>
                {!item.isCorrect && <p className="quiz-right">Правильно: {item.options[item.correctIndex]}</p>}
                {item.explanation && <small>{item.explanation}</small>}
              </li>
            ))}
          </ol>
        </section>
      </div>
    );
  }

  const current = questions[index];
  const chosen = answers[current.id];
  const isLast = index === questions.length - 1;
  const answered = Object.keys(answers).length;

  return (
    <section className="panel quiz-question" aria-busy={stage === "sending"}>
      <div className="quiz-progress-row">
        <span>Вопрос {index + 1} из {questions.length}</span>
        <span className="status-pill">{current.topic}</span>
      </div>
      <div className="quiz-progress" aria-hidden="true"><span style={{ width: `${(answered / questions.length) * 100}%` }} /></div>
      <h2>{current.question}</h2>
      <div className="quiz-options" role="radiogroup" aria-label="Варианты ответа">
        {current.options.map((option, optionIndex) => (
          <button
            key={option}
            type="button"
            role="radio"
            aria-checked={chosen === optionIndex}
            className={`quiz-option ${chosen === optionIndex ? "selected" : ""}`}
            onClick={() => setAnswers((previous) => ({ ...previous, [current.id]: optionIndex }))}
            disabled={stage === "sending"}
          >
            <span className="quiz-option-letter">{String.fromCharCode(1040 + optionIndex)}</span>
            {option}
          </button>
        ))}
      </div>
      {error && <p className="form-error">{error}</p>}
      <div className="quiz-nav">
        <button type="button" className="secondary-button" onClick={() => setIndex((value) => value - 1)} disabled={index === 0 || stage === "sending"}>Назад</button>
        {isLast ? (
          <button type="button" className="primary-button" onClick={() => void finish()} disabled={answered < questions.length || stage === "sending"}>
            <ClipboardCheck size={17} />{stage === "sending" ? "Проверка…" : "Завершить"}
          </button>
        ) : (
          <button type="button" className="primary-button" onClick={() => setIndex((value) => value + 1)} disabled={chosen === undefined}>Далее<ArrowRight size={17} /></button>
        )}
      </div>
      {isLast && answered < questions.length && <p className="muted-note">Чтобы завершить, ответьте на все вопросы.</p>}
    </section>
  );
}

function History({ attempts, best }: { attempts: Attempt[]; best: number }) {
  return (
    <section className="panel quiz-history">
      <div className="panel-heading"><div><h2>Мои результаты</h2><p>Последние 10 попыток</p></div><Trophy size={20} /></div>
      {attempts.length === 0 ? (
        <p className="empty-state">Вы ещё не проходили викторину.</p>
      ) : (
        <>
          <p className="quiz-best">Лучший результат: <strong>{best}%</strong></p>
          <ul>
            {attempts.map((item) => (
              <li key={item.id}><span>{formatDate(item.created_at)}</span><strong>{item.score} / {item.total}</strong><span className="status-pill">{percent(item.score, item.total)}%</span></li>
            ))}
          </ul>
        </>
      )}
    </section>
  );
}

function QuestionManager() {
  const [questions, setQuestions] = useState<ManagedQuestion[]>([]);
  const [search, setSearch] = useState("");
  const [topicFilter, setTopicFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");
  const [draft, setDraft] = useState<Draft | null>(null);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  function load() {
    return request<{ questions: ManagedQuestion[] }>("/questions/manage")
      .then((data) => setQuestions(data.questions))
      .catch((reason: unknown) => setError(errorText(reason)));
  }

  useEffect(() => {
    void load();
  }, []);

  const topics = useMemo(() => [...new Set(questions.map((item) => item.topic))].sort(), [questions]);
  const filtered = questions.filter((item) => {
    const text = `${item.question} ${item.topic} ${item.options.join(" ")}`.toLocaleLowerCase("ru-RU");
    if (search.trim() && !text.includes(search.trim().toLocaleLowerCase("ru-RU"))) return false;
    if (topicFilter !== "all" && item.topic !== topicFilter) return false;
    if (statusFilter === "active" && !item.isActive) return false;
    if (statusFilter === "hidden" && item.isActive) return false;
    return true;
  });

  function openNew() {
    setEditingId(null);
    setDraft({ ...emptyDraft, options: [...emptyDraft.options] });
    setError("");
    setMessage("");
  }

  function openEdit(item: ManagedQuestion) {
    setEditingId(item.id);
    setDraft({ topic: item.topic, question: item.question, options: [...item.options], correctIndex: item.correctIndex, explanation: item.explanation, isActive: item.isActive });
    setError("");
    setMessage("");
  }

  function updateOption(optionIndex: number, value: string) {
    setDraft((current) => current && { ...current, options: current.options.map((option, i) => (i === optionIndex ? value : option)) });
  }

  function removeOption(optionIndex: number) {
    setDraft((current) => {
      if (!current || current.options.length <= 2) return current;
      const options = current.options.filter((_, i) => i !== optionIndex);
      let correctIndex = current.correctIndex;
      if (optionIndex === correctIndex) correctIndex = 0;
      else if (optionIndex < correctIndex) correctIndex -= 1;
      return { ...current, options, correctIndex };
    });
  }

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!draft) return;
    setSaving(true);
    setError("");
    try {
      const body = JSON.stringify({ ...draft, options: draft.options.map((option) => option.trim()) });
      if (editingId) await request(`/questions/${editingId}`, { method: "PUT", body });
      else await request("/questions", { method: "POST", body });
      setMessage(editingId ? "Вопрос обновлён." : "Вопрос добавлен.");
      setDraft(null);
      setEditingId(null);
      await load();
    } catch (reason) {
      setError(errorText(reason));
    } finally {
      setSaving(false);
    }
  }

  async function remove(item: ManagedQuestion) {
    if (!window.confirm(`Удалить вопрос «${item.question}»? Сохранённые результаты останутся в истории.`)) return;
    try {
      await request(`/questions/${item.id}`, { method: "DELETE" });
      setQuestions((previous) => previous.filter((question) => question.id !== item.id));
      setMessage("Вопрос удалён.");
    } catch (reason) {
      setError(errorText(reason));
    }
  }

  return (
    <div className="quiz-manager">
      <div className="quiz-toolbar">
        <div className="search-field"><Search size={19} /><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Поиск по тексту вопроса или ответа..." aria-label="Поиск вопросов" /></div>
        <select value={topicFilter} onChange={(event) => setTopicFilter(event.target.value)} aria-label="Фильтр по теме">
          <option value="all">Все темы</option>
          {topics.map((topic) => <option key={topic} value={topic}>{topic}</option>)}
        </select>
        <select value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)} aria-label="Фильтр по состоянию">
          <option value="all">Все вопросы</option>
          <option value="active">Активные</option>
          <option value="hidden">Скрытые</option>
        </select>
        <button type="button" className="primary-button" onClick={openNew}><Plus size={18} />Добавить вопрос</button>
      </div>

      {message && <p className="quiz-message">{message}</p>}
      {error && <p className="form-error">{error}</p>}

      {draft && (
        <form className="panel greenhouse-form quiz-form" onSubmit={(event) => void save(event)}>
          <div className="editor-title"><h2>{editingId ? "Редактирование вопроса" : "Новый вопрос"}</h2><button type="button" className="icon-button editor-close" onClick={() => setDraft(null)} aria-label="Закрыть форму"><X size={18} /></button></div>
          <label>Тема<input value={draft.topic} onChange={(event) => setDraft({ ...draft, topic: event.target.value })} list="quiz-topics" placeholder="Например, Влажность" required minLength={2} maxLength={60} /></label>
          <datalist id="quiz-topics">{topics.map((topic) => <option key={topic} value={topic} />)}</datalist>
          <label>Вопрос<textarea value={draft.question} onChange={(event) => setDraft({ ...draft, question: event.target.value })} required minLength={5} maxLength={300} rows={2} /></label>
          <fieldset className="quiz-form-options">
            <legend>Варианты ответа (отметьте правильный)</legend>
            {draft.options.map((option, optionIndex) => (
              <div className="quiz-form-option" key={optionIndex}>
                <input type="radio" name="correct" checked={draft.correctIndex === optionIndex} onChange={() => setDraft({ ...draft, correctIndex: optionIndex })} aria-label={`Вариант ${optionIndex + 1} правильный`} />
                <input value={option} onChange={(event) => updateOption(optionIndex, event.target.value)} placeholder={`Вариант ${optionIndex + 1}`} required maxLength={150} />
                <button type="button" className="icon-button" onClick={() => removeOption(optionIndex)} disabled={draft.options.length <= 2} aria-label={`Удалить вариант ${optionIndex + 1}`}><X size={16} /></button>
              </div>
            ))}
            {draft.options.length < MAX_OPTIONS && <button type="button" className="secondary-button" onClick={() => setDraft({ ...draft, options: [...draft.options, ""] })}><Plus size={15} />Добавить вариант</button>}
          </fieldset>
          <label>Пояснение к ответу<textarea value={draft.explanation} onChange={(event) => setDraft({ ...draft, explanation: event.target.value })} maxLength={500} rows={2} /></label>
          <label className="quiz-checkbox"><input type="checkbox" checked={draft.isActive} onChange={(event) => setDraft({ ...draft, isActive: event.target.checked })} />Показывать в викторине</label>
          <div className="editor-actions">
            <button className="submit-button" type="submit" disabled={saving}>{saving ? "Сохранение..." : editingId ? "Сохранить изменения" : "Создать вопрос"}</button>
            <button className="secondary-button" type="button" onClick={() => setDraft(null)}>Отмена</button>
          </div>
        </form>
      )}

      <p className="muted-note">Найдено вопросов: {filtered.length} из {questions.length}</p>
      <div className="quiz-question-list">
        {filtered.map((item) => (
          <article className="panel quiz-admin-card" key={item.id}>
            <div className="quiz-admin-top"><span className="status-pill">{item.topic}</span>{!item.isActive && <span className="quiz-hidden">Скрыт</span>}</div>
            <h3>{item.question}</h3>
            <ul>{item.options.map((option, optionIndex) => <li key={option} className={optionIndex === item.correctIndex ? "right" : ""}>{optionIndex === item.correctIndex && <CircleCheck size={15} />}{option}</li>)}</ul>
            <div className="greenhouse-card-actions">
              <button type="button" className="secondary-button" onClick={() => openEdit(item)}><Pencil size={15} />Редактировать</button>
              <button type="button" className="delete-button" onClick={() => void remove(item)}><Trash2 size={16} />Удалить</button>
            </div>
          </article>
        ))}
      </div>
      {filtered.length === 0 && <p className="empty-state">Вопросы не найдены.</p>}
    </div>
  );
}

function AllResults() {
  const [attempts, setAttempts] = useState<Attempt[]>([]);
  const [error, setError] = useState("");

  useEffect(() => {
    request<{ attempts: Attempt[] }>("/attempts")
      .then((data) => setAttempts(data.attempts))
      .catch((reason: unknown) => setError(errorText(reason)));
  }, []);

  return (
    <section className="panel table-panel">
      {error && <p className="form-error">{error}</p>}
      <div className="table-scroll">
        <table>
          <thead><tr><th>Пользователь</th><th>Email</th><th>Результат</th><th>Процент</th><th>Дата</th></tr></thead>
          <tbody>
            {attempts.map((item) => (
              <tr key={item.id}><td>{item.name}</td><td>{item.email}</td><td><strong>{item.score} / {item.total}</strong></td><td><span className="status-pill">{percent(item.score, item.total)}%</span></td><td>{formatDate(item.created_at)}</td></tr>
            ))}
          </tbody>
        </table>
        {attempts.length === 0 && <p className="empty-state">Попыток пока нет.</p>}
      </div>
    </section>
  );
}
