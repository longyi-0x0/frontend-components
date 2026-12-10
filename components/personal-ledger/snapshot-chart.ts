import "./snapshot-chart.css";

export type LedgerSnapshotPoint = {
  id: string;
  observedAt: number;
  netAssetsCents: number | null;
  kind?: "snapshot" | "flow" | "estimate";
  delta?: number;
};

type ChartOptions = {
  title?: string;
  format?: (value: number) => string;
  trend?: boolean;
};

type DrawablePoint = LedgerSnapshotPoint & { netAssetsCents: number };

function hasValue(point: LedgerSnapshotPoint): point is DrawablePoint {
  return point.netAssetsCents !== null;
}

function lastPointAt(points: readonly LedgerSnapshotPoint[], time: number): number {
  let low = 0;
  let high = points.length;
  while (low < high) {
    const middle = Math.floor((low + high) / 2);
    if (points[middle].observedAt <= time) low = middle + 1;
    else high = middle;
  }
  return low - 1;
}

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

function balanceAxis(points: readonly DrawablePoint[]) {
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
  now = Date.now(), options: ChartOptions = {}): void {
  const document = parent.ownerDocument;
  const chart = document.createElement("section");
  chart.className = "personal-ledger-snapshot-chart";
  chart.setAttribute("aria-label", options.title ?? "净资产走势");
  parent.append(chart);

  const header = document.createElement("div");
  header.className = "personal-ledger-snapshot-chart-header";
  const title = document.createElement("h3");
  title.textContent = options.title ?? "净资产走势";
  const controls = document.createElement("div");
  controls.className = "personal-ledger-snapshot-chart-ranges";
  controls.setAttribute("role", "group");
  controls.setAttribute("aria-label", "时间范围");
  header.append(title, controls);
  const body = document.createElement("div");
  chart.append(header, body);

  const ordered = [...snapshots].sort((a, b) => a.observedAt - b.observedAt);
  const estimates = ordered.filter(point => point.kind === "estimate");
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
    const visibleEstimates = estimates.filter(point => point.observedAt >= from);
    const boundary = lastPointAt(estimates, from);
    if (options.trend && estimates[boundary]?.observedAt !== from) visibleEstimates.unshift({
      id: "range-start", observedAt: from, kind: "estimate", netAssetsCents: valueAt(from),
    });
    const markers = ordered.filter(point => point.observedAt >= from && point.kind !== "estimate");
    const points = [...visibleEstimates, ...markers].filter(hasValue);
    if (!points.length) {
      const empty = document.createElement("p");
      empty.className = "personal-ledger-snapshot-chart-empty";
      empty.textContent = options.trend ? "这段时间缺少余额基准。" : "这段时间没有盘点快照。";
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
      const tickValue = lowerBound + (4 - tick) * step;
      label.textContent = options.format ? options.format(tickValue) : axisAmount.format(tickValue / 100);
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
    const paths: string[] = [];
    let path = "";
    const xAt = (time: number) => (time - from) / (through - from) * 100;
    const yAt = (value: number) => (1 - (value - lowerBound) / (4 * step)) * 100;
    for (const point of options.trend ? visibleEstimates : points) {
      if (!hasValue(point)) {
        if (path) paths.push(path);
        path = "";
      } else {
        path += (path ? " L " : "M ") + xAt(point.observedAt) + " " + yAt(point.netAssetsCents);
      }
    }
    if (path) paths.push(path);
    if (paths.length) {
      const svgNamespace = "http://www.w3.org/2000/svg";
      const trace = document.createElementNS(svgNamespace, "svg");
      trace.classList.add("personal-ledger-snapshot-chart-trace");
      trace.setAttribute("aria-hidden", "true");
      trace.setAttribute("viewBox", "0 0 100 100");
      trace.setAttribute("preserveAspectRatio", "none");
      const line = document.createElementNS(svgNamespace, "path");
      line.setAttribute("d", paths.join(" "));
      line.setAttribute("vector-effect", "non-scaling-stroke");
      trace.append(line);
      plot.append(trace);
    }

    let selected: HTMLButtonElement | undefined;
    const format = options.format ?? ((value: number) => snapshotAmount.format(value / 100));
    if (options.trend && visibleEstimates.length) {
      const slider = document.createElement("input");
      slider.type = "range";
      slider.min = String(from);
      slider.max = String(through);
      slider.value = String(through);
      slider.setAttribute("aria-label", "查询时间");
      const update = () => {
        selected?.setAttribute("aria-pressed", "false");
        const time = Number(slider.value);
        const value = valueAt(time);
        detail.textContent = snapshotDate.format(time) + " · " + (value === null ? "缺少余额基准" : format(value));
      };
      slider.addEventListener("input", update);
      body.append(slider);
      update();
    }
    for (const { point, x, y } of positions) {
      if (point.kind === "estimate") continue;
      const marker = document.createElement("button");
      marker.type = "button";
      marker.className = "personal-ledger-snapshot-chart-point";
      marker.style.left = x + "%";
      marker.style.top = y + "%";
      if (point.kind === "flow") marker.classList.add("personal-ledger-flow-point");
      const label = snapshotDate.format(point.observedAt) + " · " + format(point.netAssetsCents) +
        (point.kind === "snapshot" ? " · 实测" : point.kind === "flow" ? " · 流水 " + format(point.delta ?? 0) : "");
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
      if (!options.trend && point === points.at(-1)) select();
    }
  }

  function valueAt(time: number): number | null {
    const index = lastPointAt(estimates, time);
    const opening = estimates[index];
    const closing = estimates[index + 1];
    if (opening?.netAssetsCents == null) return null;
    if (opening.observedAt === time || closing?.netAssetsCents == null) return opening.netAssetsCents;
    return opening.netAssetsCents + (closing.netAssetsCents - opening.netAssetsCents) *
      (time - opening.observedAt) / (closing.observedAt - opening.observedAt);
  }

  render(1);
}
