import { safeArticleUrl } from "./safeArticleUrl";

test("keeps ordinary absolute article URLs", () => {
  expect(safeArticleUrl("https://news.example.test/articles/1")).toBe("https://news.example.test/articles/1");
  expect(safeArticleUrl("http://news.example.test/")).toBe("http://news.example.test/");
});

test("refuses values outside the article navigation policy", () => {
  for (const value of [null, {}, "/relative", "//news.example.test", "file:///article", "https:///article",
    "https://news.example.test with spaces/", "https://name@news.example.test/"]) {
    expect(safeArticleUrl(value)).toBeNull();
  }
});
