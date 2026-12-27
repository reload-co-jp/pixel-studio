import { style } from "@vanilla-extract/css"
import { theme } from "../styles/theme.css"

export const viewport = style({ overflow: "auto", maxHeight: "60vh", padding: 3 })

export const grid = style({ position: "relative", cursor: "pointer" })

export const image = style({
  display: "block",
  width: "100%",
  height: "100%",
  imageRendering: "pixelated",
})

export const lines = style({
  position: "absolute",
  inset: 0,
  pointerEvents: "none",
  backgroundImage:
    "linear-gradient(to right, rgb(0 0 0 / 0.5) 1px, transparent 1px), linear-gradient(to bottom, rgb(0 0 0 / 0.5) 1px, transparent 1px)",
})

const cell = style({ position: "absolute", pointerEvents: "none" })

export const selected = style([
  cell,
  { outline: `3px solid ${theme.color.accent}`, boxShadow: "0 0 0 4px #000" },
])
export const problem = style([
  cell,
  { border: "3px solid #d0342c", boxShadow: "inset 0 0 0 1px #fff" },
])
export const pending = style([
  cell,
  {
    display: "grid",
    placeItems: "center",
    background: "rgb(0 0 0 / 0.65)",
    color: theme.color.text,
    fontSize: 12,
  },
])
