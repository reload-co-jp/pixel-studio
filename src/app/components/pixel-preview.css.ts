import { style } from "@vanilla-extract/css"
import { theme } from "../styles/theme.css"

export const root = style({
  display: "grid",
  gridTemplateRows: "auto minmax(0, 1fr)",
  minHeight: 0,
  minWidth: 0,
})

export const toolbar = style({
  display: "flex",
  flexWrap: "wrap",
  alignItems: "center",
  gap: theme.space.s,
  padding: theme.space.s,
  borderBottom: `1px solid ${theme.color.border}`,
})

export const zoomValue = style({ minWidth: 56, textAlign: "center" })

export const viewport = style({
  position: "relative",
  minHeight: 0,
  overflow: "auto",
  display: "flex",
  padding: theme.space.m,
})

export const canvas = style({ position: "relative", flex: "none", margin: "auto" })

export const image = style({
  display: "block",
  width: "100%",
  height: "100%",
  imageRendering: "pixelated",
})

export const grid = style({
  position: "absolute",
  inset: 0,
  pointerEvents: "none",
  backgroundImage:
    "linear-gradient(to right, rgb(0 0 0 / 0.35) 1px, transparent 1px), linear-gradient(to bottom, rgb(0 0 0 / 0.35) 1px, transparent 1px)",
})
