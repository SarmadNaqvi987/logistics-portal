import type { SxProps, Theme } from "@mui/material/styles"

const opaqueActionsSurface = {
  backgroundColor: "background.paper",
  backgroundImage: "none",
} as const

/** Pin the actions column to the right edge without letting scrolled cells show through. */
export const tableActionsHeaderSx: SxProps<Theme> = {
  position: "sticky",
  right: 0,
  zIndex: 3,
  ...opaqueActionsSurface,
  whiteSpace: "nowrap",
  minWidth: 88,
  px: 1.5,
  boxShadow: "-6px 0 8px -6px rgba(0, 0, 0, 0.16)",
}

export const tableActionsCellSx: SxProps<Theme> = {
  position: "sticky",
  right: 0,
  zIndex: 2,
  ...opaqueActionsSurface,
  whiteSpace: "nowrap",
  minWidth: 88,
  px: 1.5,
  boxShadow: "-6px 0 8px -6px rgba(0, 0, 0, 0.16)",
  ".MuiTableRow-hover:hover &": {
    backgroundColor: "background.paper",
    backgroundImage: "linear-gradient(rgba(0, 0, 0, 0.04), rgba(0, 0, 0, 0.04))",
  },
}

export const tableActionsWideHeaderSx: SxProps<Theme> = [
  tableActionsHeaderSx,
  { minWidth: 148 },
]

export const tableActionsWideCellSx: SxProps<Theme> = [
  tableActionsCellSx,
  { minWidth: 148 },
]

export const tableScrollContainerSx = {
  width: "100%",
  maxWidth: "100%",
  overflowX: "auto",
} as const
