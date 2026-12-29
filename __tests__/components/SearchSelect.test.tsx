/** @jest-environment jsdom */
import { fireEvent, render, screen, within } from "@testing-library/react";
import { useState } from "react";
import SearchSelect, { type Choice, searchChoices } from "@/components/SearchSelect";

const NAMES = ["Nguyễn Văn An", "Đoàn Thị Lan", "Trần Đức Anh", "Vũ Hoàn", "Phạm Loan", "Lê Đoan", "Bùi An", "Hồ Minh"];
const people: Choice[] = NAMES.map((label, index) => ({ value: String(index), label }));

function Field({ options = people, onChange = jest.fn(), submit = jest.fn() }: { options?: Choice[]; onChange?: (value: string) => void; submit?: () => void }) {
  const [value, setValue] = useState("");
  return (
    <form onSubmit={submit}>
      <label>
        Người
        <SearchSelect value={value} options={options} empty="Không ai" onChange={(next) => (setValue(next), onChange(next))} />
      </label>
    </form>
  );
}
const field = () => screen.getByRole("combobox", { name: /Người/ });
const names = () => within(screen.getByRole("listbox")).getAllByRole("option").map((option) => option.textContent);

it("finds names without accents, whole words first", () => {
  expect(searchChoices(people, "doan").map(({ label }) => label)).toEqual(["Đoàn Thị Lan", "Lê Đoan"]);
  expect(searchChoices(people, " AN ").map(({ label }) => label)).toEqual(["Nguyễn Văn An", "Trần Đức Anh", "Bùi An", "Đoàn Thị Lan", "Vũ Hoàn", "Phạm Loan", "Lê Đoan"]);
  expect(searchChoices(people, "an nguyen").map(({ value }) => value)).toEqual(["0"]);
  expect(searchChoices([{ value: "x", label: "Đồng Sen", hint: "Xã Hồng Phong" }], "hong phong")).toHaveLength(1);
});

it("opens, searches and takes what is pressed", () => {
  const onChange = jest.fn();
  render(<Field onChange={onChange} />);
  expect(field()).toHaveTextContent("Không ai");
  fireEvent.click(field());
  expect(names()).toHaveLength(9);
  fireEvent.change(within(screen.getByRole("dialog")).getByRole("combobox"), { target: { value: "duc" } });
  fireEvent.click(screen.getByRole("option", { name: "Trần Đức Anh" }));
  // Also inside a label, whose click must not open it again.
  expect(screen.queryByRole("dialog")).toBeNull();
  expect(onChange).toHaveBeenCalledWith("2");
  expect(field()).toHaveTextContent("Trần Đức Anh");
  expect(field()).toHaveFocus();
});

it("works with the keyboard, and Enter does not send the form", () => {
  const [onChange, submit, outside] = [jest.fn(), jest.fn(), jest.fn()];
  render(<div onKeyDown={outside}><Field onChange={onChange} submit={submit} /></div>);
  fireEvent.click(field());
  const search = within(screen.getByRole("dialog")).getByRole("combobox");
  fireEvent.keyDown(search, { key: "ArrowDown" });
  fireEvent.keyDown(search, { key: "ArrowDown" });
  fireEvent.keyDown(search, { key: "Enter" });
  expect(onChange).toHaveBeenCalledWith("1");
  fireEvent.click(field());
  fireEvent.keyDown(within(screen.getByRole("dialog")).getByRole("combobox"), { key: "Escape" });
  expect(screen.queryByRole("dialog")).toBeNull();
  expect(outside).not.toHaveBeenCalled();
  expect(submit).not.toHaveBeenCalled();
});

it("has no search field while the list is short, and says when nothing fits", () => {
  const { unmount } = render(<Field options={people.slice(0, 3)} />);
  fireEvent.click(field());
  expect(within(screen.getByRole("dialog")).queryByRole("combobox")).toBeNull();
  unmount();
  render(<Field />);
  fireEvent.click(field());
  fireEvent.change(within(screen.getByRole("dialog")).getByRole("combobox"), { target: { value: "xyz" } });
  expect(screen.queryAllByRole("option")).toHaveLength(0);
  expect(screen.getByRole("status")).not.toBeEmptyDOMElement();
});
