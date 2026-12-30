/** @jest-environment jsdom */
import { act, render, renderHook } from "@testing-library/react";
import { noteRenderer, SceneSpeed, useSceneQuality } from "@/components/three/quality";

let decline: (() => void) | undefined;
jest.mock("@react-three/drei", () => ({
  PerformanceMonitor: ({ onDecline }: { onDecline: () => void }) => {
    decline = onDecline;
    return null;
  },
}));

describe("scene quality", () => {
  it("draws fewer pixels, then drops shadows, and remembers it for the next scene", () => {
    const first = renderHook(() => useSceneQuality(2));
    expect(first.result.current).toMatchObject({ dpr: [1, 2], shadows: true });
    act(() => first.result.current.lower());
    expect(first.result.current).toMatchObject({ dpr: [1, 1], shadows: true });

    const second = renderHook(() => useSceneQuality(1.75));
    expect(second.result.current).toMatchObject({ dpr: [1, 1], shadows: true });
    act(() => second.result.current.lower());
    expect(second.result.current).toMatchObject({ dpr: [1, 1], shadows: false });
    act(() => second.result.current.lower());
    expect(second.result.current).toMatchObject({ dpr: [1, 1], shadows: false });
  });

  it("starts light where the processor draws", () => {
    jest.isolateModules(() => {
      // A device that was not measured yet: the module keeps its level, so everything is loaded anew.
      /* eslint-disable @typescript-eslint/no-require-imports */
      const fresh = require("@/components/three/quality") as { noteRenderer: typeof noteRenderer; useSceneQuality: typeof useSceneQuality };
      const { renderHook: draw } = require("@testing-library/react/pure") as { renderHook: typeof renderHook };
      /* eslint-enable @typescript-eslint/no-require-imports */
      fresh.noteRenderer("ANGLE (Qualcomm, Adreno (TM) 740, OpenGL ES 3.2)");
      expect(draw(() => fresh.useSceneQuality(2)).result.current.shadows).toBe(true);
      fresh.noteRenderer("ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (Subzero)), SwiftShader driver)");
      expect(draw(() => fresh.useSceneQuality(2)).result.current.shadows).toBe(false);
    });
  });

  it("measures only a scene that draws all the time", () => {
    const onSlow = jest.fn();
    const { rerender } = render(<SceneSpeed active={false} onSlow={onSlow} />);
    expect(decline).toBeUndefined();
    rerender(<SceneSpeed active onSlow={onSlow} />);
    decline?.();
    expect(onSlow).toHaveBeenCalledTimes(1);
  });
});
