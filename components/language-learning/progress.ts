export type DeckProgress = { practiced: number; total: number };

export function deckProgressLabel(progress: DeckProgress): string {
  return `已练 ${progress.practiced} / ${progress.total} 题`;
}

export function createDeckProgressRing(doc: Document) {
  const element = doc.createElement("span");
  element.className = "language-learning-progress-ring";
  element.setAttribute("role", "img");
  return {
    element,
    render(progress: DeckProgress) {
      const label = deckProgressLabel(progress);
      if (element.title === label) return;
      const fraction = progress.total ? progress.practiced / progress.total : 0;
      element.style.setProperty("--language-learning-progress", `${fraction}turn`);
      element.setAttribute("aria-label", label);
      element.title = label;
    },
  };
}
