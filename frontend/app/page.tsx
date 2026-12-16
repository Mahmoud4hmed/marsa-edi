"use client";

import { useEffect, useRef, useState } from "react";
import {
  translate,
  fields,
  type User,
  type Shipment,
  type Message,
  type State,
  type Values,
} from "./labels";
import { Account, Chart, Icon, Inputs, Panel, Table, Tracking } from "./widgets";
import { Harbor, type HarborHandle } from "./harbor/Harbor";

type Body = Record<string, string | number | boolean>;
async function api(path: string, body?: Body) {
  const csrf =
    document.cookie
      .split("; ")
      .find((c) => c.startsWith("port_csrf="))
      ?.split("=")[1] || "";
  const response = await fetch(
    "/api/" + path,
    body
      ? {
          method: "POST",
          headers: { "Content-Type": "application/json", "X-CSRFToken": csrf },
          body: JSON.stringify(body),
        }
      : { cache: "no-store" },
  );
  const value = await response.json();
  if (!response.ok) throw value;
  return value;
}
function newRef() {
  return "SH-" + crypto.randomUUID().slice(0, 8).toUpperCase();
}
function copyFields(s: Shipment | Values): Values {
  return Object.fromEntries(fields.map((k) => [k, s[k]]));
}
const pages: Record<string, string[]> = {
  manager: ["analytics", "home", "booking", "log", "users"],
  forwarder: ["booking", "home", "log", "analytics"],
  carrier: ["home", "log"],
  customs: ["home", "log"],
};
const actions: Record<string, [string, string, string[]]> = {
  sent: ["confirm", "confirm", ["carrier", "manager"]],
  confirmed: ["instructions", "sendInstructions", ["forwarder", "manager"]],
  instructions: ["issue", "issue", ["carrier"]],
  issued: ["bill", "sendBill", ["forwarder", "manager"]],
  billSent: ["submit", "submit", ["carrier"]],
  submitted: ["review", "review", ["customs", "manager"]],
  reviewed: ["clear", "clear", ["customs", "manager"]],
};

export default function Home() {
  const [ar, setAr] = useState(true),
    [show, setShow] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const menuToggle = useRef<HTMLButtonElement>(null);
  const [state, setState] = useState<State | null>(null),
    [loading, setLoading] = useState(true);
  const [view, setView] = useState(""),
    [busy, setBusy] = useState(false);
  const [error, setError] = useState(""),
    [notice, setNotice] = useState(""),
    [errors, setErrors] = useState<Values>({});
  const [form, setForm] = useState<Values>({}),
    [editing, setEditing] = useState<Shipment | null>(null);
  const [selected, select] = useState(""),
    [messageId, setMessage] = useState(0);
  const [replacement, setReplacement] = useState<Values | null>(null);
  const [users, setUsers] = useState<User[]>([]),
    [account, setAccount] = useState<User | null | undefined>(undefined);
  const serial = useRef(0);
  const harbor = useRef<HarborHandle>(null);
  const t = translate(ar);
  const date = (v: string) =>
    v
      ? new Date(v).toLocaleString(ar ? "ar-EG" : "en-GB", {
          day: "2-digit",
          month: "short",
          year: "numeric",
          hour: "2-digit",
          minute: "2-digit",
          second: "2-digit",
        })
      : "—";
  function resetFeedback() {
    setError("");
    setErrors({});
    setNotice("");
  }
  function close() {
    select("");
    setMessage(0);
    setReplacement(null);
    setAccount(undefined);
    resetFeedback();
  }
  function fresh() {
    setEditing(null);
    setForm({ ref: newRef() });
    resetFeedback();
  }
  function navigate(next: string) {
    if (menuOpen) menuToggle.current?.focus();
    setMenuOpen(false);
    close();
    setView(next);
    fresh();
    window.scrollTo(0, 0);
  }
  useEffect(() => {
    if (!error) return;
    const scope = document.querySelector("dialog[open]") ?? document;
    const target = scope.querySelector<HTMLElement>('[aria-invalid="true"], [role="alert"]');
    target?.scrollIntoView({ block: "nearest" });
  }, [error, errors]);
  function failure(e: { error?: string; fields?: Values }) {
    setError(e.error || "error");
    setErrors(e.fields || {});
    if (e.error === "login") {
      setState(null);
      setUsers([]);
      setView("");
      setForm({});
      setEditing(null);
      select("");
      setMessage(0);
      setReplacement(null);
      setAccount(undefined);
    }
  }
  useEffect(() => {
    const rtl = localStorage.getItem("language") !== "en";
    setAr(rtl);
    setForm({ ref: newRef() });
    let alive = true;
    api("session")
      .then((data) => {
        if (alive && data.user) setState(data);
      })
      .catch(() => {
        if (alive) setError("error");
      })
      .finally(() => {
        if (alive) setLoading(false);
      });
    return () => {
      alive = false;
    };
  }, []);
  useEffect(() => {
    document.documentElement.dir = ar ? "rtl" : "ltr";
    document.documentElement.lang = ar ? "ar" : "en";
  }, [ar]);
  const uid = state?.user.id,
    role = state?.user.role;
  useEffect(() => {
    if (!uid || busy) return;
    let stopped = false;
    async function poll() {
      const ticket = ++serial.current;
      try {
        const data: State = await api("state");
        if (!stopped && ticket === serial.current) {
          if (data.user.id !== uid || data.user.role !== role) {
            window.location.reload();
            return;
          }
          setState(data);
          setError((old) => (old === "error" ? "" : old));
        }
      } catch (e) {
        if (!stopped && ticket === serial.current) failure(e as { error: string });
      }
    }
    const timer = setInterval(poll, 900);
    return () => {
      stopped = true;
      clearInterval(timer);
    };
  }, [uid, role, busy]);
  useEffect(() => {
    if (view !== "users" || role !== "manager") return;
    api("users")
      .then((d) => setUsers(d.users))
      .catch(failure);
  }, [view, role]);
  async function run(path: string, body: Body) {
    if (busy) return;
    serial.current++;
    setBusy(true);
    resetFeedback();
    try {
      const result = await api(path, body);
      if (path === "logout") {
        setState(null);
        setUsers([]);
        navigate("");
        setShow(false);
        return;
      }
      if (path === "login") {
        harbor.current?.depart();
        navigate("");
        setShow(false);
      } else if (path.startsWith("users")) {
        setUsers((await api("users")).users);
        setAccount(undefined);
        setNotice("saved");
      } else {
        if (["generate", "draft", "send"].includes(path)) {
          setEditing(result);
          if (path === "generate")
            requestAnimationFrame(() => {
              const preview = document.querySelector(".preview");
              if (preview && preview.getBoundingClientRect().top > innerHeight * 0.5)
                preview.scrollIntoView({ block: "start" });
            });
          setForm({
            ...copyFields(result),
            ref: result.ref,
            carrier: String(result.carrier || ""),
          });
        }
        if (path === "correct") {
          setReplacement(null);
          setMessage(result.messages.at(-1).id);
        }
        setNotice(path === "track" ? "done" : path === "correct" ? "corrected" : result.status);
      }
      setState(await api("state"));
    } catch (e) {
      if (path === "login") harbor.current?.warn();
      failure(e as { error: string });
    } finally {
      setBusy(false);
    }
  }
  const language = (
    <button
      className="language"
      onClick={() => {
        localStorage.setItem("language", ar ? "en" : "ar");
        setAr(!ar);
      }}
    >
      <Icon name="globe" />
      {t("language")}
    </button>
  );
  const brand = (
    <div className="brand">
      <i />
      <b>{t("brand")}</b>
      <span>EDI</span>
    </div>
  );
  const feedback = error ? (
    <div role="alert" className="alert">
      {t(error)}{" "}
      {Object.keys(errors)
        .map((k) => t(k))
        .join(" · ")}
    </div>
  ) : notice ? (
    <div role="status" className="success">
      <Icon name="check" />
      {t(notice)}
    </div>
  ) : null;
  if (loading) return <main className="center">{t("loadingState")}</main>;
  if (!state || !role)
    return (
      <main className="login">
        <section className="sign">
          <header>
            {brand}
            {language}
          </header>
          <form
            className="stack"
            onSubmit={(e) => {
              e.preventDefault();
              const f = new FormData(e.currentTarget);
              run("login", {
                email: String(f.get("email")),
                password: String(f.get("password")),
              });
            }}
          >
            <div>
              <h1>{t("title")}</h1>
              <p>{t("welcome")}</p>
            </div>
            {feedback}
            <label>
              {t("email")}
              <input
                dir="ltr"
                autoComplete="username"
                type="email"
                name="email"
                placeholder="name@example.com"
                required
              />
            </label>
            <label>
              {t("password")}
              <span className="password">
                <input
                  dir="ltr"
                  autoComplete="current-password"
                  type={show ? "text" : "password"}
                  name="password"
                  required
                />
                <button
                  type="button"
                  aria-label={t(show ? "hide" : "show")}
                  aria-pressed={show}
                  onClick={() => setShow(!show)}
                >
                  <Icon name="eye" />
                </button>
              </span>
            </label>
            <button className="primary" disabled={busy}>
              {busy ? t("loadingState") : t("title")}
            </button>
          </form>
          <footer>
            UN/EDIFACT <span>·</span> D.99B
          </footer>
        </section>
        <Harbor ref={harbor} />
      </main>
    );

  const page = view || pages[role][0],
    s = state.shipments.find((x) => x.ref === selected);
  const message = s?.messages.find((m) => m.id === messageId);
  const modal = !!s || account !== undefined;
  const badge = (status: string) => <span className={"badge " + status}>{t(status)}</span>;
  const open = (item: Shipment, id = 0) => {
    resetFeedback();
    select(item.ref);
    setMessage(id);
  };
  const edit = (item: Shipment) => {
    navigate("booking");
    setEditing(item);
    document.querySelector(".booking")?.scrollIntoView({ block: "start" });
    setForm({
      ...copyFields(item),
      ref: item.ref,
      carrier: String(item.carrier || ""),
    });
  };
  const title =
    page === "home"
      ? role === "carrier"
        ? "carrierPage"
        : role === "customs"
          ? "customsPage"
          : "tracking"
      : page === "analytics"
        ? "kpi"
        : page === "log"
          ? "messages"
          : page;
  const change = (k: string, v: string) => {
    resetFeedback();
    setForm({ ...form, [k]: v, dirty: "1" });
  };
  const locked = !!editing && !["draft", "ready"].includes(editing.status);
  const preview = form.dirty ? "" : editing?.preview || editing?.messages[0]?.raw;
  const act = (item: Shipment, path: string, data: Body = {}) =>
    run(path, { ref: item.ref, version: item.version, ...data });
  const save = (path: string) =>
    run(path, {
      ...form,
      version: editing?.version || 0,
      carrier: form.carrier ?? (state.carriers.length === 1 ? state.carriers[0].id : ""),
    });
  function pairs(values: Values) {
    return (
      <dl>
        {Object.entries(values)
          .filter(([, v]) => v)
          .map(([key, v]) => (
            <div key={key}>
              <dt>{t(key)}</dt>
              <dd>
                {key.endsWith("_at") ? (
                  <time dateTime={v}>{date(v)}</time>
                ) : ["ref", "container", "control", "bill", "confirmation", "previous"].includes(
                    key,
                  ) ? (
                  <code>{v}</code>
                ) : (
                  <bdi>{key === "purpose" ? t(v) : v}</bdi>
                )}
              </dd>
            </div>
          ))}
      </dl>
    );
  }
  function messages(list: Shipment[]) {
    const rows = list
      .flatMap((item) => item.messages.map((m) => ({ item, m })))
      .sort((a, b) => b.m.id - a.m.id);
    return !rows.length ? (
      <p>{t("empty")}</p>
    ) : (
      <Table
        t={t}
        head={["ref", "kind", "purpose", "sent_at", "status", "sender", "recipient"]}
        rows={rows.map(({ item, m }) => ({
          key: m.id,
          cells: [
            <button key="ref" className="link" onClick={() => open(item, m.id)}>
              {item.ref}
            </button>,
            <button key="kind" className="link" onClick={() => open(item, m.id)}>
              {m.kind}
            </button>,
            t(m.decoded.purpose) + (m.replaces ? " · " + t("corrected") : ""),
            date(m.sent_at),
            badge(m.status),
            <bdi key="sender">{m.sender}</bdi>,
            <bdi key="recipient">{m.recipient}</bdi>,
          ],
        }))}
      />
    );
  }
  function details(item: Shipment, m?: Message) {
    const action = actions[item.status];
    if (m)
      return (
        <>
          <button
            className="link"
            onClick={() => {
              resetFeedback();
              setMessage(0);
              setReplacement(null);
            }}
          >
            {t("back")} · <bdi dir="ltr">{item.ref}</bdi>
          </button>
          {replacement ? (
            <>
              <p>{t("correctNote")}</p>
              <div className="gridForm">
                <Inputs
                  data={replacement}
                  change={(k, v) => setReplacement({ ...replacement, [k]: v })}
                  errors={errors}
                  t={t}
                />
              </div>
              <button
                disabled={busy}
                className="primary"
                onClick={() => act(item, "correct", { ...replacement, message: m.id })}
              >
                {t("correct")}
              </button>
            </>
          ) : (
            <>
              <h3>{t("decoded")}</h3>
              {pairs({
                ...m.decoded,
                sender: m.sender,
                recipient: m.recipient,
                sent_at: m.sent_at,
              })}
              <details>
                <summary>{t("raw")}</summary>
                <pre dir="ltr" tabIndex={0}>
                  {m.raw}
                </pre>
              </details>
              {m.sender_id === uid &&
                m.kind !== "IFTSTA" &&
                !item.messages.some((next) => next.replaces === m.id) && (
                  <button onClick={() => setReplacement(copyFields(m.decoded))}>
                    {t("correct")}
                  </button>
                )}
            </>
          )}
        </>
      );
    const data = item.manifest || {
      ref: item.ref,
      ...copyFields(item),
      confirmation: item.confirmation,
      bill: item.bill,
      issued_at: item.issued_at,
    };
    return (
      <>
        <div className="row">
          {badge(item.status)}
          {action && action[2].includes(role!) && (
            <button className="primary" disabled={busy} onClick={() => act(item, action[0])}>
              {t(action[1])}
            </button>
          )}
          {role === "carrier" && ["sent", "confirmed"].includes(item.status) && (
            <span>{t("warning")}</span>
          )}
          {["carrier", "manager"].includes(role!) &&
            item.confirmation &&
            item.tracking !== "cleared" && (
              <Tracking
                key={item.ref + item.tracking}
                current={item.tracking}
                busy={busy}
                submit={(tracking) => act(item, "track", { tracking })}
                t={t}
              />
            )}
        </div>
        <h3>{t(item.manifest ? "manifest" : "details")}</h3>
        {pairs({
          ...data,
          submitted_at: item.submitted_at,
          cleared_at: item.cleared_at,
        })}
        <h3>{t("messages")}</h3>
        {messages([item])}
        <h3>{t("history")}</h3>
        <Table
          head={["stage", "actor", "time"]}
          t={t}
          rows={item.events.map((e, i) => ({
            key: i,
            cells: [t(e.stage), <bdi key="actor">{e.actor}</bdi>, date(e.timestamp)],
          }))}
        />
      </>
    );
  }
  const booking = page === "booking";
  return (
    <div className="shell">
      <aside
        onKeyDown={(event) => {
          if (event.key === "Escape" && menuOpen) {
            setMenuOpen(false);
            menuToggle.current?.focus();
          }
        }}
      >
        {brand}
        <div className="mobileTools" data-open={menuOpen}>
          {language}
          <button
            ref={menuToggle}
            aria-label={t("menu")}
            aria-controls="navigation profile"
            aria-expanded={menuOpen}
            onClick={() => setMenuOpen(!menuOpen)}
          >
            <Icon name={menuOpen ? "close" : "menu"} />
          </button>
        </div>
        <nav id="navigation">
          {pages[role].map((k) => (
            <button
              key={k}
              aria-current={page === k ? "page" : undefined}
              onClick={() => navigate(k)}
            >
              <Icon name={k} />
              {t(k)}
            </button>
          ))}
        </nav>
        <div className="profile" id="profile">
          <b>{state.user.name}</b>
          <span>{t(role)}</span>
          <button onClick={() => run("logout", {})}>
            <Icon name="logout" />
            {t("logout")}
          </button>
        </div>
      </aside>
      <main className="workspace">
        <header>
          <div>
            <span>
              {t("platform")} / {t(role)}
            </span>
            <h1>{t(title)}</h1>
          </div>
          {language}
        </header>
        {!modal && feedback}
        {booking && (
          <div className="booking">
            <section className="card">
              <header>
                <h2>
                  <Icon name="ship" />
                  {t("details")}
                </h2>
                <button className="link" onClick={fresh}>
                  <Icon name="plus" />
                  {t("new")}
                </button>
              </header>
              <fieldset disabled={busy || locked} className="gridForm">
                <label>
                  {t("ref")}
                  <input name="ref" dir="ltr" readOnly value={form.ref || ""} />
                </label>
                <label>
                  {t("carrier")}
                  <select
                    name="carrier"
                    value={
                      form.carrier ?? (state.carriers.length === 1 ? state.carriers[0].id : "")
                    }
                    onChange={(e) => change("carrier", e.target.value)}
                    aria-invalid={!!errors.carrier}
                  >
                    <option value="">{t("select")}</option>
                    {state.carriers.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                  {errors.carrier && <small>{t(errors.carrier)}</small>}
                </label>
                <Inputs data={form} t={t} change={change} errors={errors} />
              </fieldset>
              <div className="actions">
                <button disabled={busy || locked} onClick={() => save("draft")}>
                  {t("saveDraft")}
                </button>
                <button
                  className="primary"
                  disabled={busy || locked}
                  onClick={() => save("generate")}
                >
                  <Icon name="code" />
                  {t("generate")}
                </button>
              </div>
            </section>
            <section className="card preview">
              <header>
                <h2>{t("preview")}</h2>
                <code>IFTMBF</code>
              </header>
              {preview ? (
                <pre dir="ltr" tabIndex={0}>
                  {preview}
                </pre>
              ) : (
                <div className="blank">
                  <Icon name="code" />
                  <p>{t("previewEmpty")}</p>
                </div>
              )}
              <div className="actions">
                {editing && !form.dirty ? (
                  badge(editing.status)
                ) : (
                  <span>{t(form.dirty ? "draftInfo" : "draft")}</span>
                )}
                <button
                  className="primary"
                  disabled={busy || locked || !preview}
                  onClick={() => editing && act(editing, "send")}
                >
                  <Icon name="send" />
                  {t("send")}
                </button>
              </div>
            </section>
          </div>
        )}
        {(booking || page === "home") && (
          <section className="card">
            <header>
              <h2>{t("current")}</h2>
              <span>{state.shipments.length}</span>
            </header>
            {!state.shipments.length ? (
              <p>{t("empty")}</p>
            ) : (
              <Table
                t={t}
                head={
                  booking
                    ? ["ref", "exporter", "importer", "status"]
                    : [
                        "ref",
                        "container",
                        "loading",
                        "discharge",
                        "status",
                        "containerStatus",
                        "inspection",
                        "cleared_at",
                      ]
                }
                rows={state.shipments.map((item) => ({
                  key: item.ref,
                  cells: [
                    <button
                      key="ref"
                      className="link"
                      onClick={() =>
                        item.owner === uid && ["draft", "ready"].includes(item.status)
                          ? edit(item)
                          : open(item)
                      }
                    >
                      {item.ref}
                    </button>,
                    ...(booking
                      ? [
                          <bdi key="exporter">{item.exporter || "—"}</bdi>,
                          <bdi key="importer">{item.importer || "—"}</bdi>,
                          badge(item.status),
                        ]
                      : [
                          item.container,
                          item.loading,
                          item.discharge,
                          badge(item.status),
                          t(item.container_status),
                          item.submitted_at
                            ? t(item.status === "submitted" ? "pending" : "reviewed")
                            : "—",
                          date(item.cleared_at),
                        ]),
                  ],
                }))}
              />
            )}
          </section>
        )}
        {page === "log" && <section className="card">{messages(state.shipments)}</section>}
        {page === "analytics" && <Chart data={state.kpi} t={t} />}
        {page === "users" && (
          <section className="card accounts">
            <header>
              <h2>{t("users")}</h2>
              <button
                className="primary"
                onClick={() => {
                  resetFeedback();
                  setAccount(null);
                }}
              >
                <Icon name="plus" />
                {t("create")}
              </button>
            </header>
            <Table
              head={["name", "email", "role", "last_login", "status", "update"]}
              t={t}
              rows={users.map((u) => ({
                key: u.id,
                cells: [
                  <bdi key="name">{u.name}</bdi>,
                  <bdi key="email" dir="ltr">
                    {u.email}
                  </bdi>,
                  t(u.role),
                  date(u.last_login),
                  t(u.active ? "active" : "inactive"),
                  u.id !== uid && (
                    <button
                      key="edit"
                      className="link"
                      onClick={() => {
                        resetFeedback();
                        setAccount(u);
                      }}
                    >
                      {t("update")}
                    </button>
                  ),
                ],
              }))}
            />
          </section>
        )}
      </main>
      {s && (
        <Panel
          view={replacement ? "correct" : String(messageId)}
          title={message?.kind || s.ref}
          close={close}
          t={t}
        >
          {feedback}
          {details(s, message)}
        </Panel>
      )}
      {account !== undefined && (
        <Panel title={t(account ? "update" : "newUser")} close={close} t={t}>
          {feedback}
          <Account
            t={t}
            user={account || undefined}
            busy={busy}
            submit={(data) => run(account ? "users/" + account.id : "users", data)}
          />
        </Panel>
      )}
    </div>
  );
}
