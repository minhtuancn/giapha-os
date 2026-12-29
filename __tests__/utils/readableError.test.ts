import { readableError } from "@/utils/readableError";

it.each([
  ["words of the server for the reader", new Error("Cha mẹ phải lớn tuổi hơn con"), "Cha mẹ phải lớn tuổi hơn con"],
  ["Chinese", { message: "邮箱无效" }, "邮箱无效"],
  ["an answer of an API route", { message: "Internal server error" }, "Thử lại"],
  ["what a production build shows for a failed action", new Error("An error occurred in the Server Components render."), "Thử lại"],
  ["typographic marks alone", "It didn’t work — sorry", "Thử lại"],
  ["nothing", undefined, "Thử lại"],
])("%s", (_what, error, shown) => {
  expect(readableError(error, "Thử lại")).toBe(shown);
});
