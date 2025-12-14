import { parseSize, cardsMatch } from "./utils.js";

test("parseSize parses NxM format and trims spaces", () => {
  expect(parseSize("3x4")).toEqual({ rows: 3, cols: 4 });
  expect(parseSize("  6 x 2 ")).toEqual({ rows: 6, cols: 2 });
});

test("cardsMatch returns true only when both type and colour match", () => {
  expect(cardsMatch({ type: "circle", colour: "red" }, { type: "circle", colour: "red" })).toBe(true);
  expect(cardsMatch({ type: "circle", colour: "red" }, { type: "circle", colour: "blue" })).toBe(false);
  expect(cardsMatch({ type: "circle", colour: "red" }, { type: "square", colour: "red" })).toBe(false);
});
