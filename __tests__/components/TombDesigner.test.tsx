/**
 * @jest-environment jsdom
 */
import React from "react";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { setTombDesign } from "@/app/actions/graves";
import TombDesigner from "@/components/graves/TombDesigner";
import type { TombStyle } from "@/lib/graves/tomb";

jest.mock("@/app/actions/graves", () => ({ setTombDesign: jest.fn().mockResolvedValue({ ok: true }) }));
jest.mock("next/navigation", () => ({ useRouter: () => ({ refresh: jest.fn() }) }));
jest.mock("@/components/graves/TombPreview", () => ({ __esModule: true, default: () => null }));

const wife = { id: "wife", stoneName: "Trần Thị Cụ", faith: null, photo: null, name: "Trần Thị Cụ", birthYear: 1900, deathYear: 1980, prepared: false, spouse: true };

function open(style: TombStyle, chosen = true) {
  render(
    <TombDesigner
      graveId="grave"
      tomb={{ id: "grave", name: "Nguyễn Cụ Kỵ", style, lines: [], faith: null, portrait: null, prepared: false, partner: null } as never}
      chosen={chosen}
      automatic="slab" options={{ width: null, length: null, height: null, color: null, bench: false, roof: null }} areaColor={null}
      partnerId={null}
      ownFaith={null}
      faithChosen={false}
      photo={null}
      portraitShown
      partners={[wife]}
      canEdit
      fallback={null}
    />,
  );
  fireEvent.click(screen.getByRole("button", { name: "Chọn mẫu mộ" }));
}
const save = () => fireEvent.click(screen.getByRole("button", { name: "Lưu mẫu này" }));

beforeEach(() => jest.mocked(setTombDesign).mockClear());

it("keeps the place beside empty when it was saved that way", async () => {
  open("double_shared");
  save();
  await waitFor(() => expect(setTombDesign).toHaveBeenCalledWith("grave", expect.objectContaining({ style: "double_shared", partnerId: null })));
});

it("offers the spouse when a tomb for two is newly picked", async () => {
  open("slab");
  fireEvent.click(screen.getByRole("radio", { name: "Mộ đôi, một bia chung" }));
  save();
  await waitFor(() => expect(setTombDesign).toHaveBeenCalledWith("grave", expect.objectContaining({ partnerId: "wife" })));
});
