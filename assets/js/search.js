// Filters the full list on the search page. Without JavaScript the list is simply all there.
(() => {
  const box = document.querySelector(".find");
  const count = document.querySelector(".count");
  // Ignore case and accents, and the Arabic forms of Persian letters.
  const plain = (s) =>
    s
      .toLowerCase()
      .normalize("NFKD")
      .replace(/[\u0300-\u036f\u064b-\u065f\u200c]/g, "")
      .replace(/\u064a/g, "\u06cc")
      .replace(/\u0643/g, "\u06a9");
  const rows = [...document.querySelectorAll(".found li")].map((li) => [li, plain(`${li.textContent} ${li.dataset.more || ""}`)]);
  const sift = () => {
    const words = plain(box.value).split(/\s+/).filter(Boolean);
    let n = 0;
    for (const [li, text] of rows) {
      li.hidden = !words.every((w) => text.includes(w));
      if (!li.hidden) n++;
    }
    count.textContent = !words.length ? "" : n ? `${n} found` : "Nothing by that name here.";
    history.replaceState(null, "", words.length ? `?q=${encodeURIComponent(box.value)}` : location.pathname);
  };
  box.hidden = false;
  box.value = new URLSearchParams(location.search).get("q") || "";
  box.addEventListener("input", sift);
  box.addEventListener("keydown", (e) => {
    const first = e.key === "Enter" && box.value && rows.find(([li]) => !li.hidden);
    if (first) first[0].querySelector("a").click();
  });
  sift();
  box.focus({ preventScroll: true });
})();
