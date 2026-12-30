"use client";

import { useThree } from "@react-three/fiber";
import { type RefObject, useEffect } from "react";
import { pageFont } from "./canvasText";

export interface PictureText {
  title: string;
  /** Smaller, in the corner at the bottom. */
  note: string;
}
/** Draws the scene as it is seen now, larger than the screen. */
export type TakePicture = (text: PictureText) => Promise<Blob>;

/** The longer side of a picture, in pixels. */
const LONGEST = 3840;

interface ShutterProps {
  shutterRef: RefObject<TakePicture | null>;
  /** The colours of the sky from top to bottom: it lies behind the canvas, not in it. */
  sky: readonly string[];
  /** The colour of the letters. */
  ink: string;
}

/** Goes inside a Canvas and lets the page around it take pictures of the scene. */
export function Shutter({ shutterRef, sky, ink }: ShutterProps) {
  const get = useThree((state) => state.get);

  useEffect(() => {
    shutterRef.current = async ({ title, note }) => {
      const { gl, scene, camera, size } = get();
      const usual = gl.getPixelRatio();
      const side = Math.min(LONGEST, gl.capabilities.maxTextureSize);
      const canvas = document.createElement("canvas");
      const context = canvas.getContext("2d");
      if (!context) throw new Error("The browser cannot draw pictures");
      try {
        gl.setPixelRatio(Math.max(usual, side / Math.max(size.width, size.height)));
        gl.render(scene, camera);
        canvas.width = gl.domElement.width;
        canvas.height = gl.domElement.height;
        const gradient = context.createLinearGradient(0, 0, 0, canvas.height);
        sky.forEach((color, index) => gradient.addColorStop(index / (sky.length - 1), color));
        context.fillStyle = gradient;
        context.fillRect(0, 0, canvas.width, canvas.height);
        // Before the browser clears the scene, which it does once this function gives way.
        context.drawImage(gl.domElement, 0, 0);
      } finally {
        gl.setPixelRatio(usual);
        gl.render(scene, camera);
      }
      const unit = Math.min(canvas.width, canvas.height) / 100;
      const room = canvas.width - unit * 8;
      context.fillStyle = ink;
      context.textAlign = "center";
      context.font = `700 ${unit * 4.4}px ${pageFont("--font-playfair", "Georgia, serif")}`;
      context.fillText(title, canvas.width / 2, unit * 8, room);
      context.font = `500 ${unit * 1.9}px ${pageFont("--font-inter", "system-ui, sans-serif")}`;
      context.fillText(note, canvas.width / 2, canvas.height - unit * 3, room);
      return new Promise<Blob>((resolve, reject) => canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error("The picture is too large"))), "image/png"));
    };
    return () => {
      shutterRef.current = null;
    };
  }, [get, shutterRef, sky, ink]);

  return null;
}
