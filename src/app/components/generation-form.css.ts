import { style } from "@vanilla-extract/css"
import { theme } from "../styles/theme.css"

export const form = style({
  display: "grid",
  alignContent: "start",
  gap: theme.space.m,
  padding: theme.space.m,
})

export const references = style({ display: "flex", flexWrap: "wrap", gap: theme.space.s })

export const reference = style({ display: "grid", justifyItems: "center", gap: theme.space.xs })

export const removeButton = style({
  padding: 0,
  border: "none",
  background: "none",
  color: theme.color.danger,
  fontSize: 13,
  cursor: "pointer",
})

export const image = style({ width: 64, height: 64, objectFit: "contain" })
