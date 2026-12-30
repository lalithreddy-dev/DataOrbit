import { useState } from "react";
import { Moon, Sun, UploadCloud, ArrowRight } from "lucide-react";
export type Settings = {
  sheet: number;
  mapping: Record<string, string>;
  rules: string[];
  currency: string;
  dayfirst: boolean;
  filters: Record<string, string>;
};
export const defaults: Settings = {
  sheet: 0,
  mapping: {},
  rules: [],
  currency: "USD",
  dayfirst: false,
  filters: {},
};
export const labels: Record<string, string> = {
  order: "Order ID",
  date: "Order date",
  product: "Product",
  category: "Category",
  customer: "Customer ID",
  region: "Region",
  quantity: "Units sold",
  price: "Unit price",
  revenue: "Revenue",
  cost: "Total cost",
  unitCost: "Unit cost",
  profit: "Profit",
  discount: "Discount rate",
  inventory: "Inventory",
  margin: "Profit margin",
  growth: "Revenue growth",
  orders: "Orders",
  customers: "Customers",
  aov: "Average order value",
  yoy: "Year over year",
  best: "Top product",
  worst: "Lowest revenue",
};
export type Info = {
  token: string;
  name: string;
  rows: number;
  size: number;
  columns: string[];
  sheets: string[];
  sample: string[][];
  mapping: Settings["mapping"];
};
export function download(file: Blob, name: string) {
  const link = document.createElement("a");
  link.href = URL.createObjectURL(file);
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 5000);
}
export async function api(
  action: string,
  token: string,
  params: object = {},
  file?: File,
) {
  const res = await fetch("/api/" + action, {
    method: "POST",
    headers: {
      "X-Dataset": token,
      "X-Name": encodeURIComponent(file?.name || ""),
    },
    body: file || JSON.stringify(params),
  });
  if (!res.ok)
    throw Error(
      (await res.json().catch(() => ({}))).detail ||
        "Server unavailable. Please try again.",
    );
  if (res.headers.has("Content-Disposition")) {
    download(
      await res.blob(),
      res.headers.get("Content-Disposition")!.split("=")[1],
    );
    return;
  }
  return res.json();
}
export function Brand() {
  return (
    <a className="brand" href="#home" aria-label="DataOrbit home">
      <svg className="brandmark" viewBox="0 0 62 48" fill="none" aria-hidden="true">
        <path d="M5 33C11 43 38 39 55 23C59 19 60 15 59 12C58 22 41 35 23 37C12 38 6 36 5 33Z" fill="#1588F0" />
        <path d="M6 31C12 15 36 5 52 12" stroke="#4ABEFF" strokeWidth="2.5" strokeLinecap="round" />
        <rect x="14" y="25" width="7" height="9" rx="1.3" fill="#37B4FF" />
        <rect x="24" y="18" width="8" height="16" rx="1.3" fill="#1594FA" />
        <rect x="35" y="9" width="8" height="25" rx="1.3" fill="#0879E9" />
        <rect x="46" y="3" width="8" height="26" rx="1.3" fill="#2EABFC" />
        <circle cx="55" cy="12" r="3" fill="#69D5FF" />
      </svg>
      <span />
      <b>
        Data<span>Orbit</span>
      </b>
    </a>
  );
}
export function Theme() {
  const [dark, set] = useState(
    document.documentElement.classList.contains("dark"),
  );
  return (
    <button
      className="icon"
      aria-label="Switch color theme"
      onClick={() => {
        document.documentElement.classList.toggle("dark", !dark);
        localStorage.theme = dark ? "light" : "dark";
        set(!dark);
      }}
    >
      {dark ? <Sun /> : <Moon />}
    </button>
  );
}
export function Table({ headers, rows }: { headers: string[]; rows: any[][] }) {
  return (
    <div className="scroll">
      <table>
        <thead>
          <tr>
            {headers.map((c, i) => (
              <th key={i}>{c}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={i}>
              {r.map((v, j) => (
                <td key={j}>{v ?? "—"}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
export function Upload({
  open,
  children,
}: {
  open: (file: File) => void;
  children: React.ReactNode;
}) {
  const [over, set] = useState(false);
  return (
    <section className="narrow upload-page">
      <div className="row">
        <h1>Upload your data</h1>
        <a href="#products" className="btn">
          Enter products and photos <ArrowRight />
        </a>
      </div>
      <p>
        Start with a spreadsheet of sales or order lines. Keep the column names
        in the first row.
      </p>
      <label
        className={"drop " + (over ? "over" : "")}
        onDragOver={(e) => {
          e.preventDefault();
          set(true);
        }}
        onDragLeave={() => set(false)}
        onDrop={(e) => {
          e.preventDefault();
          set(false);
          if (e.dataTransfer.files.length) open(e.dataTransfer.files[0]);
        }}
      >
        <UploadCloud size={48} />
        <h2>Drop your spreadsheet here</h2>
        <span>CSV, XLSX or XLS · Up to 8 MB and 50,000 rows</span>
        <span className="btn primary">
          Browse files <ArrowRight />
        </span>
        <input
          type="file"
          className="sr-only"
          accept=".csv,.xls,.xlsx"
          onChange={(e) => {
            if (e.target.files?.length) open(e.target.files[0]);
            e.target.value = "";
          }}
        />
      </label>
      {children}
      <p>
        Private to this tab’s access key. Data stays in server memory until
        deletion, restart or one hour of inactivity. A new upload replaces the
        active file.
      </p>
    </section>
  );
}
