import { useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { fields, type Metrics, type Translate, type Values, type User } from "./labels";

const paths: Record<string, string> = {
  menu: "M3 5H21M3 12H21M3 19H21",
  home: "M3 10 12 3 21 10V21H15V14H9V21H3Z",
  booking: "M6 3H18V21H6ZM9 8H15M9 12H15M9 16H12",
  log: "M3 5H21V19H3ZM3 6L12 13 21 6",
  analytics: "M3 3V21H21M8 16V12M13 16V6M18 16V9",
  users:
    "M3 20C3 13 15 13 15 20M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8M16 4Q22 7 16 11M17 15Q21 16 21 20",
  logout: "M10 3H4V21H10M9 12H21M16 7L21 12 16 17",
  code: "M7 7 2 12 7 17M17 7 22 12 17 17M14 4 10 20",
  ship: "M3 13 12 10 21 13 18 19 12 17 6 19ZM6 11V6H18V11M10 6V3H14V6M3 22L12 20 21 22",
  plus: "M5 12H19M12 5V19",
  close: "M5 5 19 19M5 19 19 5",
  send: "M3 3 22 12 3 21 6 12ZM6 12H21",
  globe: "M2 12a10 10 0 1 0 20 0 10 10 0 1 0-20 0M2 12H22M12 2Q4 12 12 22Q20 12 12 2",
  time: "M2 12a10 10 0 1 0 20 0 10 10 0 1 0-20 0M12 6V12L16 14",
  check: "M3 12 9 18 21 5",
  eye: "M2 12Q12 -3 22 12Q12 27 2 12ZM9 12a3 3 0 1 0 6 0 3 3 0 1 0-6 0",
};
export function Icon({ name }: { name: string }) {
  return (
    <svg
      width="20"
      height="20"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
    >
      <path d={paths[name]} />
    </svg>
  );
}
export function Panel({
  title,
  view,
  children,
  close,
  t,
}: {
  title: string;
  view?: string;
  children: ReactNode;
  close: () => void;
  t: Translate;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  useLayoutEffect(() => {
    const el = dialog.current!;
    el.showModal();
    return () => el.close();
  }, []);
  // The same native dialog hosts details, decoded messages and corrections.
  useLayoutEffect(() => {
    const el = dialog.current!;
    el.scrollTop = 0;
    el.querySelector("button")?.focus({ preventScroll: true });
  }, [view]);
  return (
    <dialog ref={dialog} aria-label={title} onCancel={close}>
      <header>
        <h2>{title}</h2>
        <button aria-label={t("close")} onClick={close}>
          <Icon name="close" />
        </button>
      </header>
      {children}
    </dialog>
  );
}

export function Tracking({
  current,
  busy,
  submit,
  t,
}: {
  current: string;
  busy: boolean;
  submit: (value: string) => void;
  t: Translate;
}) {
  const stages = ["loaded", "departed", "arrived"];
  const [selected, setSelected] = useState(current);
  const index = stages.indexOf(current);
  const disabled = busy || stages.indexOf(selected) <= index;
  return (
    <form
      className="inline"
      onSubmit={(e) => {
        e.preventDefault();
        if (!disabled) submit(selected);
      }}
    >
      <select
        name="tracking"
        aria-label={t("containerStatus")}
        disabled={busy}
        value={selected}
        onChange={(e) => setSelected(e.target.value)}
      >
        {!current && (
          <option value="" disabled>
            {t("select")}
          </option>
        )}
        {stages.map((stage, i) => (
          <option value={stage} key={stage} disabled={i < index}>
            {t(stage)}
          </option>
        ))}
      </select>
      <button disabled={disabled}>{t("track")}</button>
    </form>
  );
}

function normalizeWeight(value: string) {
  return value
    .replace(/[٠-٩]/g, (digit) => String(digit.charCodeAt(0) - 0x660))
    .replaceAll("٫", ".");
}

export function Inputs({
  data,
  change,
  errors,
  t,
}: {
  data: Values;
  change: (k: string, v: string) => void;
  errors: Values;
  t: Translate;
}) {
  const options: Record<string, string[]> = {
    equipment: ["22G1", "42G1", "45G1", "22R1", "42R1"],
    ports: [
      "EGALY",
      "EGPSD",
      "EGDAM",
      "EGSOK",
      "NLRTM",
      "DEHAM",
      "AEJEA",
      "SAJED",
      "ITGOA",
      "ESBCN",
    ],
  };
  return (
    <>
      {fields.map((k) => {
        const party = k === "exporter" || k === "importer";
        const list =
          k === "equipment" ? k : ["loading", "discharge"].includes(k) ? "ports" : undefined;
        return (
          <label key={k}>
            {t(k)}
            <input
              name={k}
              dir={party ? "auto" : "ltr"}
              list={list}
              inputMode={k === "weight" ? "decimal" : "text"}
              placeholder={
                k === "container"
                  ? "CSQU3054383"
                  : k === "weight"
                    ? "0 – 30,480"
                    : list
                      ? options[list][k === "discharge" ? 4 : 0]
                      : ""
              }
              aria-invalid={!!errors[k]}
              value={data[k] || ""}
              onChange={(e) =>
                change(k, k === "weight" ? normalizeWeight(e.target.value) : e.target.value)
              }
            />
            {errors[k] && <small>{t(errors[k])}</small>}
          </label>
        );
      })}
      {Object.entries(options).map(([name, items]) => (
        <datalist key={name} id={name}>
          {items.map((x) => (
            <option value={x} key={x} />
          ))}
        </datalist>
      ))}
    </>
  );
}

export function Table({
  head,
  rows,
  t,
}: {
  head: string[];
  rows: { key: number | string; cells: ReactNode[] }[];
  t: Translate;
}) {
  return (
    <div className="tableWrap">
      <table role="table">
        <thead role="rowgroup">
          <tr role="row">
            {head.map((h) => (
              <th scope="col" role="columnheader" key={h}>
                {t(h)}
              </th>
            ))}
          </tr>
        </thead>
        <tbody role="rowgroup">
          {rows.map(({ key, cells }) => (
            <tr role="row" key={key}>
              {head.map((h, i) => (
                <td role="cell" key={h} data-field={h}>
                  <span aria-hidden="true" className="cellLabel">
                    {t(h)}
                  </span>
                  <div className="cellValue">{cells[i] || "—"}</div>
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function Chart({ data, t }: { data: Metrics; t: Translate }) {
  const [key, setKey] = useState<"lead" | "customs" | "accuracy">("lead");
  const max = key === "accuracy" ? 100 : Math.max(...data.points.map((p) => p[key] || 0), 1);
  const unit = key === "accuracy" ? "%" : t("hours");
  const fmt = (n: number | null) =>
    n === null ? "—" : n > 0 && n < 0.01 ? "<0.01" : Number(n.toFixed(2));
  const points = data.points.slice().reverse();
  return (
    <>
      <div className="metrics">
        {(["lead", "customs", "accuracy"] as const).map((k, i) => (
          <button
            className={"card metric " + (key === k ? "selected" : "")}
            key={k}
            onClick={() => setKey(k)}
            aria-pressed={key === k}
          >
            <span>
              <Icon name={["time", "ship", "check"][i]} />
              {t(k === "customs" ? "clearTime" : k)}
            </span>
            <strong>
              {fmt(data[k])} <em>{k === "accuracy" ? "%" : t("hours")}</em>
            </strong>
            <small>
              {i === 2 ? (
                <>
                  {t("docs")}{" "}
                  <bdi dir="ltr">
                    {data.accurate} / {data.documents}
                  </bdi>
                </>
              ) : (
                t(i ? "clearNote" : "leadNote")
              )}
            </small>
          </button>
        ))}
      </div>
      <section className="card">
        <header>
          <h2>
            {t(key === "accuracy" ? "perDoc" : "duration")} ({unit})
          </h2>
          <span>
            {t("completed")} · {points.length}
          </span>
        </header>
        {points.length ? (
          <div
            className="plot"
            dir="ltr"
            aria-label={t(key === "accuracy" ? "perDoc" : "duration")}
            role="region"
            tabIndex={0}
          >
            {points.map((p) => (
              <div className="column" key={p.ref} title={p.ref + " · " + fmt(p[key]) + " " + unit}>
                <b>{fmt(p[key])}</b>
                <div style={{ "--ratio": (p[key] || 0) / max } as CSSProperties} />
                <code>{p.ref}</code>
              </div>
            ))}
          </div>
        ) : (
          <p>{t("empty")}</p>
        )}
      </section>
    </>
  );
}

export function Account({
  user,
  t,
  submit,
  busy,
}: {
  user?: User;
  t: Translate;
  submit: (v: Record<string, string | boolean>) => void;
  busy: boolean;
}) {
  return (
    <form
      className="stack"
      onSubmit={(e) => {
        e.preventDefault();
        const f = new FormData(e.currentTarget);
        const role = String(f.get("role"));
        submit(
          user
            ? { role, active: f.has("active") }
            : {
                role,
                email: String(f.get("email")),
                name: String(f.get("name")),
                password: String(f.get("password")),
              },
        );
      }}
    >
      {user ? (
        <b dir="ltr">{user.email}</b>
      ) : (
        <>
          <label>
            {t("name")}
            <input dir="auto" required name="name" />
          </label>
          <label>
            {t("email")}
            <input required dir="ltr" type="email" name="email" />
          </label>
          <label>
            {t("password")}
            <input required dir="ltr" autoComplete="new-password" name="password" type="password" />
          </label>
        </>
      )}
      <label>
        {t("role")}
        <select name="role" defaultValue={user?.role}>
          {["forwarder", "carrier", "customs", "manager"].map((k) => (
            <option key={k} value={k}>
              {t(k)}
            </option>
          ))}
        </select>
      </label>
      {user && (
        <label className="inline">
          <input type="checkbox" name="active" defaultChecked={user.active} />
          {t("active")}
        </label>
      )}
      <button className="primary" disabled={busy}>
        {t("save")}
      </button>
    </form>
  );
}
