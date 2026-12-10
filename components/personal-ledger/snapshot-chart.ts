import "./snapshot-chart.css";

export type LedgerSnapshotPoint = {
  id: string;
  observedAt: number;
  netAssetsCents: number;
};

const ranges = [
  { months: 1, label: "1M", description: "近 1 个月" },
  { months: 3, label: "3M", description: "近 3 个月" },
  { months: 6, label: "6M", description: "近 6 个月" },
  { months: 12, label: "1Y", description: "近 1 年" },
] as const;

const axisDate = new Intl.DateTimeFormat("zh-CN", { month: "2-digit", day: "2-digit" });
const snapshotDate = new Intl.DateTimeFormat("zh-CN", { dateStyle: "medium", timeStyle: "medium", hour12: false });
const axisAmount = new Intl.NumberFormat("en-US", { style: "currency", currency: "CNY", currencyDisplay: "narrowSymbol",
  notation: "compact", maximumFractionDigits: 2 });
const snapshotAmount = new Intl.NumberFormat("zh-CN", { style: "currency", currency: "CNY" });

function monthsBefore(time: number, months: number): number {
  const date = new Date(time);
  const day = date.getDate();
  date.setDate(1);
  date.setMonth(date.getMonth() - months);
  const lastDay = new Date(date.getFullYear(), date.getMonth() + 1, 0).getDate();
  date.setDate(Math.min(day, lastDay));
  return date.getTime();
}

function balanceAxis(points: readonly LedgerSnapshotPoint[]) {
  let low = points[0].netAssetsCents;
  let high = low;
  for (const { netAssetsCents } of points) {
    low = Math.min(low, netAssetsCents);
    high = Math.max(high, netAssetsCents);
  }
  const targetStep = Math.max(1, (high - low) / 3, Math.max(Math.abs(high), Math.abs(low)) / 100);
  const power = 10 ** Math.floor(Math.log10(targetStep));
  const step = power * ([1, 2, 5, 10].find(factor => factor * power >= targetStep) ?? 10);
  const lowerBound = Math.round((low + high) / 2 / step) * step - 2 * step;
  return { lowerBound, step };
}

export function mountLedgerSnapshotChart(parent: HTMLElement, snapshots: readonly LedgerSnapshotPoint[],
  now = Date.now()): void {
  const document = parent.ownerDocument;
  const chart = document.createElement("section");
  chart.className = "personal-ledger-snapshot-chart";
  chart.setAttribute("aria-label", "净资产走势");
  parent.append(chart);

  const header = document.createElement("div");
  header.className = "personal-ledger-snapshot-chart-header";
  const title = document.createElement("h3");
  title.textContent = "净资产走势";
  const controls = document.createElement("div");
  controls.className = "personal-ledger-snapshot-chart-ranges";
  controls.setAttribute("role", "group");
  controls.setAttribute("aria-label", "时间范围");
  header.append(title, controls);
  const body = document.createElement("div");
  chart.append(header, body);

  const ordered = [...snapshots].sort((a, b) => a.observedAt - b.observedAt);
  const through = Math.max(now, ordered.at(-1)?.observedAt ?? now);
  const buttons = ranges.map(({ months, label, description }) => {
    const button = document.createElement("button");
    button.type = "button";
    button.textContent = label;
    button.setAttribute("aria-label", description);
    button.onclick = () => render(months);
    controls.append(button);
    return button;
  });

  function render(months: number) {
    buttons.forEach((button, index) => button.setAttribute("aria-pressed", String(ranges[index].months === months)));
    body.replaceChildren();
    const from = monthsBefore(through, months);
    const points = ordered.filter(point => point.observedAt >= from);
    if (!points.length) {
      const empty = document.createElement("p");
      empty.className = "personal-ledger-snapshot-chart-empty";
      empty.textContent = "这段时间没有盘点快照。";
      body.append(empty);
      return;
    }

    const detail = document.createElement("output");
    detail.className = "personal-ledger-snapshot-chart-detail";
    const layout = document.createElement("div");
    layout.className = "personal-ledger-snapshot-chart-layout";
    const values = document.createElement("div");
    values.className = "personal-ledger-snapshot-chart-values";
    const plot = document.createElement("div");
    plot.className = "personal-ledger-snapshot-chart-plot";
    const dates = document.createElement("div");
    dates.className = "personal-ledger-snapshot-chart-dates";
    values.setAttribute("aria-hidden", "true");
    dates.setAttribute("aria-hidden", "true");
    layout.append(values, plot, dates);
    body.append(detail, layout);

    const { lowerBound, step } = balanceAxis(points);
    for (let tick = 0; tick <= 4; tick += 1) {
      const position = 25 * tick + "%";
      const label = document.createElement("span");
      label.style.top = position;
      label.textContent = axisAmount.format((lowerBound + (4 - tick) * step) / 100);
      values.append(label);
      const line = document.createElement("span");
      line.className = "personal-ledger-snapshot-chart-gridline";
      line.setAttribute("aria-hidden", "true");
      line.style.top = position;
      plot.append(line);
      const day = document.createElement("span");
      day.style.left = position;
      day.textContent = axisDate.format(from + (through - from) * tick / 4);
      dates.append(day);
    }

    const positions = points.map(point => ({
      point,
      x: (point.observedAt - from) / (through - from) * 100,
      y: (1 - (point.netAssetsCents - lowerBound) / (4 * step)) * 100,
    }));
    if (positions.length > 1) {
      const svgNamespace = "http://www.w3.org/2000/svg";
      const trace = document.createElementNS(svgNamespace, "svg");
      trace.classList.add("personal-ledger-snapshot-chart-trace");
      trace.setAttribute("aria-hidden", "true");
      trace.setAttribute("viewBox", "0 0 100 100");
      trace.setAttribute("preserveAspectRatio", "none");
      const line = document.createElementNS(svgNamespace, "polyline");
      line.setAttribute("points", positions.map(({ x, y }) => x + "," + y).join(" "));
      line.setAttribute("vector-effect", "non-scaling-stroke");
      trace.append(line);
      plot.append(trace);
    }

    let selected: HTMLButtonElement | undefined;
    for (const { point, x, y } of positions) {
      const marker = document.createElement("button");
      marker.type = "button";
      marker.className = "personal-ledger-snapshot-chart-point";
      marker.style.left = x + "%";
      marker.style.top = y + "%";
      const label = snapshotDate.format(point.observedAt) + " · " + snapshotAmount.format(point.netAssetsCents / 100);
      marker.setAttribute("aria-label", label);
      marker.setAttribute("aria-pressed", "false");
      const select = () => {
        selected?.setAttribute("aria-pressed", "false");
        marker.setAttribute("aria-pressed", "true");
        selected = marker;
        detail.textContent = label;
      };
      marker.onclick = select;
      plot.append(marker);
      if (point === points.at(-1)) select();
    }
  }

  render(1);
}
