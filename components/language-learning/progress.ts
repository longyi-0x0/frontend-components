export type DeckProgress = {
  practiced: number;
  stable: number;
  total: number;
  dailyCompleted: number;
  dailyTotal: number;
  needsPractice: number;
};

export function deckProgressLabels(progress: DeckProgress): string[] {
  return [
    `已练 ${progress.practiced} / ${progress.total} 题`,
    `稳定记忆 ${progress.stable} / ${progress.total} 题`,
    progress.dailyTotal ? `今日复习 ${progress.dailyCompleted} / ${progress.dailyTotal} 题` : "今日无到期词",
  ];
}

export function createDeckProgressRing(doc: Document) {
  const element = doc.createElement("span");
  element.className = "language-learning-progress-ring";
  element.setAttribute("role", "img");
  const rings = ["coverage", "memory", "today"].map(kind => {
    const ring = doc.createElement("span");
    ring.className = `language-learning-ring-track is-${kind}`;
    element.append(ring);
    return ring;
  });
  return {
    element,
    render(progress: DeckProgress) {
      const label = deckProgressLabels(progress).join("；");
      if (element.title === label) return;
      const fractions = [
        progress.total ? progress.practiced / progress.total : 0,
        progress.total ? progress.stable / progress.total : 0,
        progress.dailyTotal ? progress.dailyCompleted / progress.dailyTotal : 0,
      ];
      for (const [index, ring] of rings.entries()) {
        ring.style.setProperty("--language-learning-progress", `${fractions[index]}turn`);
      }
      element.setAttribute("aria-label", label);
      element.title = label;
    },
  };
}
