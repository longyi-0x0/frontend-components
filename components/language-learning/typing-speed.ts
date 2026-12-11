export type TypingSpeedState = {
  current: number;
  today: string;
  dailyBest: Readonly<Record<string, number>>;
};

const daysShown = 14;
const dayMs = 86_400_000;
const shortDate = (day: string) => day.slice(5).replace("-", "/");

export function createTypingSpeed(doc: Document) {
  const element = doc.createElement("section");
  element.className = "language-learning-speed";
  element.setAttribute("aria-label", "练习速度");
  element.hidden = true;

  const header = doc.createElement("div");
  header.className = "language-learning-speed-header";
  const title = doc.createElement("h2");
  title.textContent = "答题速度";
  const unit = doc.createElement("span");
  unit.textContent = "词/分钟";
  header.append(title, unit);
  const scores = doc.createElement("div");
  scores.className = "language-learning-speed-scores";
  const addScore = (label: string) => {
    const group = doc.createElement("div");
    const value = doc.createElement("strong");
    group.append(label, value);
    scores.append(group);
    return value;
  };
  const current = addScore("最近 60 秒");
  const best = addScore("今日最快");
  const caption = doc.createElement("p");
  caption.className = "language-learning-speed-caption";
  const canvas = doc.createElement("canvas");
  canvas.setAttribute("role", "img");
  element.append(header, scores, caption, canvas);

  const view = doc.defaultView;
  let history: TypingSpeedState | undefined;
  let days: string[] = [];
  let points: { day: string; index: number; speed: number }[] = [];

  const draw = () => {
    const width = canvas.clientWidth;
    const height = canvas.clientHeight;
    const ctx = canvas.getContext("2d");
    if (!ctx || width < 72 || height < 40 || !points.length) return;
    const ratio = view?.devicePixelRatio ?? 1;
    canvas.width = Math.round(width * ratio);
    canvas.height = Math.round(height * ratio);
    ctx.scale(ratio, ratio);

    const style = view?.getComputedStyle(element);
    const color = (name: string, fallback: string) => style?.getPropertyValue(name).trim() || fallback;
    const ink = color("--text-muted", "#596170");
    const grid = color("--background-modifier-border", "#dcdfe4");
    const accent = color("--learning-accent", "#6556cb");
    const ceiling = Math.ceil(Math.max(1, ...points.map(point => point.speed)) / 4) * 4;
    const top = 8;
    const bottom = height - 23;
    const left = Math.max(28, String(ceiling).length * 7 + 8);
    const right = width - 8;
    const x = (index: number) => left + (right - left) * index / (daysShown - 1);
    const y = (speed: number) => bottom - (bottom - top) * speed / ceiling;

    ctx.font = `11px ${style?.fontFamily || "sans-serif"}`;
    ctx.textAlign = "right";
    ctx.textBaseline = "middle";
    ctx.strokeStyle = grid;
    ctx.fillStyle = ink;
    for (const speed of [0, ceiling / 2, ceiling]) {
      ctx.beginPath();
      ctx.moveTo(left, y(speed));
      ctx.lineTo(right, y(speed));
      ctx.stroke();
      ctx.fillText(String(speed), left - 7, y(speed));
    }
    ctx.textAlign = "left";
    ctx.fillText(shortDate(days[0]), left, height - 8);
    const midpoint = Math.floor(daysShown / 2);
    ctx.textAlign = "center";
    ctx.fillText(shortDate(days[midpoint]), x(midpoint), height - 8);
    ctx.textAlign = "right";
    ctx.fillText(shortDate(days.at(-1)!), right, height - 8);

    ctx.strokeStyle = accent;
    ctx.fillStyle = accent;
    ctx.lineWidth = 2;
    ctx.lineCap = "round";
    for (const [index, point] of points.entries()) {
      const previous = points[index - 1];
      if (previous) {
        ctx.setLineDash(point.index - previous.index > 1 ? [4, 4] : []);
        ctx.beginPath();
        ctx.moveTo(x(previous.index), y(previous.speed));
        ctx.lineTo(x(point.index), y(point.speed));
        ctx.stroke();
      }
      ctx.beginPath();
      ctx.arc(x(point.index), y(point.speed), 3, 0, 2 * Math.PI);
      ctx.fill();
    }
  };
  const observer = view && new view.ResizeObserver(draw);
  observer?.observe(canvas);
  const setText = (node: HTMLElement, text: string) => {
    if (node.textContent !== text) node.textContent = text;
  };

  return {
    element,
    render(state?: TypingSpeedState) {
      element.hidden = !state;
      if (!state) return;
      setText(current, String(state.current));
      const record = state.dailyBest[state.today];
      setText(best, record === undefined ? "—" : String(record));
      if (history?.today === state.today && history.dailyBest === state.dailyBest) return;
      history = state;
      const end = Date.parse(state.today + "T00:00:00Z");
      days = Array.from({ length: daysShown }, (_, index) =>
        new Date(end - (daysShown - 1 - index) * dayMs).toISOString().slice(0, 10));
      points = days.flatMap((day, index) => state.dailyBest[day] === undefined
        ? [] : [{ day, index, speed: state.dailyBest[day] }]);
      canvas.hidden = !points.length;
      caption.textContent = points.length ? "近 14 天每日最快" : "答对后会在这里记录每日最快速度";
      canvas.setAttribute("aria-label", points.map(({ day, speed }) => `${day}：${speed} 词/分钟`).join("，"));
      draw();
    },
    destroy() { observer?.disconnect(); },
  };
}
