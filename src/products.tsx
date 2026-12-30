import { useRef, useState } from "react";
import {
  ImagePlus,
  Package,
  Trash2,
  ArrowRight,
  Plus,
  Check,
  LayoutGrid,
  Rows3,
  Pencil,
  X,
} from "lucide-react";
import { Table } from "./common";
import { fmt } from "./charts";

type Values = Record<string, string>;
type Entry = { id: string; photo: string; v: Values };
const fields = [
  ["product", "Product name", "text"],
  ["category", "Product category", "text"],
  ["order", "Order ID", "text"],
  ["date", "Order date", "date"],
  ["customer", "Customer ID", "text"],
  ["region", "Region", "text"],
  ["quantity", "Quantity", "number"],
  ["price", "Selling price per unit", "number"],
  ["unitCost", "Unit cost", "number"],
  ["discount", "Discount (%)", "number"],
  ["inventory", "Inventory on hand", "number"],
  ["cost", "Total cost", "number"],
  ["revenue", "Revenue", "number"],
  ["profit", "Profit", "number"],
];
const headers = [
  "Product Name",
  "Category",
  "Order ID",
  "Order Date",
  "Customer ID",
  "Region",
  "Quantity",
  "Selling Price",
  "Unit Cost",
  "Discount",
  "Inventory",
  "Total Cost",
  "Revenue",
  "Profit",
];
const blank = (): Values => ({ quantity: "1", discount: "0" });
const storage = "productEntries";
export function clearProducts() {
  sessionStorage.removeItem(storage);
}
function computed(v: Values) {
  const q = v.quantity;
  const revenue =
    v.revenue ||
    (v.price && q
      ? String(+q * +v.price * (1 - Number(v.discount || 0) / 100))
      : "");
  const cost = v.cost || (v.unitCost && q ? String(+v.unitCost * +q) : "");
  const profit = v.profit || (revenue && cost ? String(+revenue - +cost) : "");
  return { ...v, revenue, cost, profit } as Values;
}
function asFile(rows: Entry[]) {
  const values = rows.map(({ v }) =>
    fields.map(([k]) =>
      k === "discount" ? String(Number(v.discount || 0) / 100) : v[k] || "",
    ),
  );
  // Exclude optional fields that no one filled in from the quality audit.
  const selected = headers
    .map((_, i) => i)
    .filter((i) => values.some((row) => row[i] !== ""));
  const csv = [headers, ...values]
    .map((row) => selected.map((i) => row[i]))
    .map((r) => r.map((x) => '"' + x.replaceAll('"', '""') + '"').join(","))
    .join("\r\n");
  return new File([csv], "Product entries.csv", { type: "text/csv" });
}
// Store a display-sized photo in this tab. Images never enter the analytics API.
async function thumbnail(file: File) {
  if (
    !["image/jpeg", "image/png", "image/webp"].includes(file.type) ||
    file.size > 5 * 1024 ** 2
  )
    throw Error("Choose a JPEG, PNG or WebP image up to 5 MB.");
  const bitmap = await createImageBitmap(file);
  try {
    const scale = Math.min(1, 600 / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(bitmap.width * scale));
    canvas.height = Math.max(1, Math.round(bitmap.height * scale));
    const ctx = canvas.getContext("2d")!;
    ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    return canvas.toDataURL("image/webp", 0.82);
  } finally {
    bitmap.close();
  }
}
function Photo({ src, name }: { src: string; name: string }) {
  return src ? (
    <img src={src} alt={name} loading="lazy" />
  ) : (
    <Package aria-hidden />
  );
}
export function Products({
  analyze,
}: {
  analyze: (file: File, currency: string) => void;
}) {
  const [catalog, setCatalog] = useState<{
    entries: Entry[];
    currency: string;
  }>(
    () =>
      JSON.parse(sessionStorage.getItem(storage) || "null") || {
        entries: [],
        currency: "USD",
      },
  );
  const { entries, currency } = catalog;
  const [v, edit] = useState<Values>(blank),
    [photo, setPhoto] = useState(""),
    [active, select] = useState(""),
    [grid, layout] = useState(true),
    [error, fail] = useState(""),
    [pending, loading] = useState(false);
  const list = useRef<HTMLElement>(null),
    form = useRef<HTMLFormElement>(null),
    dialog = useRef<HTMLDialogElement>(null);
  const [zoom, open] = useState<Entry>();
  function persist(next: Entry[], unit = currency) {
    try {
      const data = { entries: next, currency: unit };
      sessionStorage.setItem(storage, JSON.stringify(data));
      setCatalog(data);
      fail("");
      return true;
    } catch {
      fail(
        "This tab is out of storage. Remove a product photo or use a smaller file.",
      );
      return false;
    }
  }
  function start(row?: Entry) {
    edit(row?.v || blank());
    setPhoto(row?.photo || "");
    select(row?.id || "");
    fail("");
  }
  function remove(row: Entry) {
    if (
      confirm(
        "Remove " + row.v.product + " and its photo from this product list?",
      ) &&
      persist(entries.filter((e) => e.id !== row.id)) &&
      row.id === active
    )
      start();
  }
  function reveal(row: Entry) {
    open(row);
    dialog.current?.showModal();
  }
  function editRow(row: Entry) {
    start(row);
    form.current?.scrollIntoView({ block: "start" });
    form.current
      ?.querySelector<HTMLInputElement>("input[name=product]")
      ?.focus({ preventScroll: true });
  }
  function actions(row: Entry) {
    return (
      <div className="flex gap-1">
        <button
          type="button"
          className="icon"
          disabled={pending}
          aria-label={"Edit " + row.v.product}
          onClick={() => editRow(row)}
        >
          <Pencil />
        </button>
        <button
          type="button"
          className="icon down"
          disabled={pending}
          aria-label={"Delete " + row.v.product}
          onClick={() => remove(row)}
        >
          <Trash2 />
        </button>
      </div>
    );
  }
  function display(key: string, value: string) {
    return !value
      ? "—"
      : ["price", "unitCost", "cost", "profit", "revenue"].includes(key)
        ? fmt(+value, "revenue", currency)
        : key === "discount"
          ? value + "%"
          : value;
  }
  const calculated = computed(v);
  return (
    <div className="products stack">
      <div className="row heading">
        <div>
          <h1>Product entries</h1>
          <span>Add a product or sales line with an optional photo.</span>
        </div>
        <label>
          Currency
          <select
            aria-label="Product currency"
            value={currency}
            onChange={(e) => persist(entries, e.target.value)}
          >
            {[
              "USD",
              "INR",
              "EUR",
              "GBP",
              "CAD",
              "AUD",
              "JPY",
              "AED",
              "ZAR",
            ].map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>
        </label>
      </div>
      <form
        className="panel"
        ref={form}
        onSubmit={(e) => {
          e.preventDefault();
          if (!v.product?.trim()) {
            fail("Enter a product name.");
            return;
          }
          const row = {
            id: active || crypto.randomUUID(),
            v: { ...v, product: v.product.trim() },
            photo,
          };
          if (
            persist(
              active
                ? entries.map((x) => (x.id === active ? row : x))
                : [row, ...entries],
            )
          ) {
            start();
            requestAnimationFrame(() =>
              list.current?.scrollIntoView({ block: "start" }),
            );
          }
        }}
      >
        <div className="row">
          <h2>{active ? "Edit product" : "Add a product"}</h2>
          <span>Only the product name is required.</span>
        </div>
        <div className="entry-layout">
          <div className="image-picker">
            <label className="photo-upload">
              {photo ? (
                <img src={photo} alt="Product preview" />
              ) : (
                <ImagePlus />
              )}
              <b>
                {pending
                  ? "Preparing image…"
                  : photo
                    ? "Change photo"
                    : "Upload photo"}
              </b>
              <span>JPG, PNG or WebP · 5 MB</span>
              <input
                disabled={pending}
                type="file"
                className="sr-only"
                aria-label="Product photo"
                accept="image/jpeg,image/png,image/webp"
                onChange={async (e) => {
                  const file = e.target.files?.[0];
                  e.target.value = "";
                  if (!file) return;
                  loading(true);
                  fail("");
                  try {
                    setPhoto(await thumbnail(file));
                  } catch (err) {
                    fail(
                      err instanceof Error && err.message.startsWith("Choose")
                        ? err.message
                        : "Could not read this photo. Try another image.",
                    );
                  } finally {
                    loading(false);
                  }
                }}
              />
            </label>
            {photo && (
              <button
                type="button"
                className="remove-photo"
                disabled={pending}
                onClick={() => setPhoto("")}
              >
                Remove photo
              </button>
            )}
          </div>
          <div className="fields">
            {fields.map(([k, name, type]) => (
              <label key={k}>
                {name}
                {k === "product" ? " *" : ""}
                <input
                  type={type}
                  name={k}
                  required={k === "product"}
                  value={v[k] || ""}
                  maxLength={120}
                  step={type === "number" ? "any" : undefined}
                  min={
                    k === "discount" || k === "inventory"
                      ? 0
                      : type === "date"
                        ? "1900-01-01"
                        : undefined
                  }
                  max={
                    k === "discount"
                      ? 100
                      : type === "date"
                        ? "2200-12-31"
                        : undefined
                  }
                  placeholder={
                    ["revenue", "profit", "cost"].includes(k)
                      ? calculated[k]
                        ? Number(calculated[k]).toFixed(2)
                        : "Auto if available"
                      : k === "product"
                        ? "e.g. Running shoes"
                        : ""
                  }
                  onChange={(e) => edit({ ...v, [k]: e.target.value })}
                />
              </label>
            ))}
          </div>
        </div>
        <div className="entry-footer row">
          <p>
            Leave totals blank to calculate them from price, units, discount and
            cost. Entered totals take priority. Use negative quantities for
            returns.
          </p>
          <div className="flex gap-2">
            <button
              type="button"
              className="btn"
              disabled={pending}
              onClick={() => start()}
            >
              {active ? "Cancel" : "Reset"}
            </button>
            <button className="btn primary" disabled={pending}>
              {active ? <Check /> : <Plus />}
              {active ? "Save changes" : "Add product"}
            </button>
          </div>
        </div>
        {error && (
          <p role="alert" className="down">
            {error}
          </p>
        )}
      </form>
      <section ref={list} className="panel products-list">
        <div className="row">
          <h2>My products · {entries.length}</h2>
          <div className="view-switch">
            <button
              aria-label="Product gallery"
              aria-pressed={grid}
              onClick={() => layout(true)}
            >
              <LayoutGrid />
            </button>
            <button
              aria-label="Product table"
              aria-pressed={!grid}
              onClick={() => layout(false)}
            >
              <Rows3 />
            </button>
          </div>
          {!!entries.length && (
            <button
              className="btn primary"
              onClick={() => analyze(asFile(entries), currency)}
            >
              Analyze products <ArrowRight />
            </button>
          )}
        </div>
        {!entries.length ? (
          <p>
            Your saved products will appear here. Switch between gallery and
            table to review all fields.
          </p>
        ) : grid ? (
          <div className="product-gallery">
            {entries.map((row) => (
              <article key={row.id}>
                <button className="photo-card" onClick={() => reveal(row)}>
                  <div>
                    <Photo src={row.photo} name={row.v.product} />
                  </div>
                  <span>{row.v.category || "Uncategorized"}</span>
                  <h3>{row.v.product}</h3>
                  <p>
                    {display("price", row.v.price)} per unit · Qty{" "}
                    {row.v.quantity || "—"}
                  </p>
                </button>
                <div className="row">
                  <button onClick={() => reveal(row)}>View details</button>
                  {actions(row)}
                </div>
              </article>
            ))}
          </div>
        ) : (
          <Table
            headers={["Photo", "Actions", ...fields.map((f) => f[1])]}
            rows={entries.map((row) => [
              <button
                className="thumb"
                onClick={() => reveal(row)}
                aria-label={"View " + row.v.product}
              >
                <Photo src={row.photo} name={row.v.product} />
              </button>,
              actions(row),
              ...fields.map(([k]) => display(k, computed(row.v)[k])),
            ])}
          />
        )}
        <div className="row list-note">
          <p>
            Entries and photos stay in this tab across refreshes. Analyze
            products sends a copy of saved fields to the dashboard without
            photos. Analyze again after edits.
          </p>
          {!!entries.length && (
            <button
              className="down"
              onClick={() => {
                if (
                  confirm(
                    "Clear all product entries and photos from this tab? The active analysis is separate.",
                  )
                ) {
                  clearProducts();
                  setCatalog({ currency, entries: [] });
                  start();
                  open(undefined);
                }
              }}
            >
              Clear list
            </button>
          )}
        </div>
      </section>
      <dialog ref={dialog} className="product-dialog">
        <div className="row">
          <h2>{zoom?.v.product}</h2>
          <button
            className="icon"
            aria-label="Close product"
            onClick={() => dialog.current?.close()}
          >
            <X />
          </button>
        </div>
        {zoom && (
          <>
            {zoom.photo && <img src={zoom.photo} alt={zoom.v.product} />}
            <dl>
              {fields.map(([k, label]) => (
                <div key={k}>
                  <dt>{label}</dt>
                  <dd>{display(k, computed(zoom.v)[k])}</dd>
                </div>
              ))}
            </dl>
          </>
        )}
      </dialog>
    </div>
  );
}
