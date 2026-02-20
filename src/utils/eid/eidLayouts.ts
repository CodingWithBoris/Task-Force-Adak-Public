/**
 * @file src/utils/eid/eidLayouts.ts
 * @description Provides reusable eid layouts utilities that centralize shared helper behavior used throughout TF-A features.
 */
import path from "path";
import { RealEidKind } from "./eidTypes";

export type Layout = {
  basePath: string;
  title: { x: number; y: number; size: number };
  name: { x: number; y: number; size: number };
  avatar: { x: number; y: number; size: number };
  black: { x: number; y: number; size: number };
  rightColumn: {
    x: number;
    rows: {
      affiliation: number;
      uniformed: number;
      service: number;
      agency: number;
      company: number;
      expiresLabel: number;
      expires: number;
    };
    labelSize: number;
    valueSize: number;
  };
  paygrade: { label: [number, number]; value: [number, number]; size: number };
  rank: { label: [number, number]; value: [number, number]; size: number };
  docId: { x: number; y: number; size: number; align?: CanvasTextAlign };
  rankIcon: { x: number; y: number; height: number };
  civilianFields?: { x: number; y: number; lineHeight: number; size: number };
};

const BASE_LAYOUT: Layout = {
  basePath: path.join(process.cwd(), "assets", "eid", "card", "military.png"),
  title: { x: 0.01, y: 0.035, size: 24 },
  name: { x: 0.05, y: 0.38, size: 18 },
  avatar: { x: 0.02, y: 0.045, size: 0.48 },
  black: {x: 0.02, y:0.045 ,size: 0.5},
  rightColumn: {
    x: 0.52,
    rows: {
      affiliation: 0.11,
      uniformed: 0.135,
      service: 0.16,
      agency: 0.185,
      company: 0.215,
      expiresLabel: 0.245,
      expires: 0.275,
    },
    labelSize: 20,
    valueSize: 15,
  },
  paygrade: { label: [0.58, 0.30], value: [0.58, 0.34], size: 16 },
  rank: { label: [0.8, 0.30], value: [0.8, 0.34], size: 16 },
  docId: { x: 0.12, y: 0.98, size: 30, align: "left" },
  rankIcon: { x: 0.8, y: 0.42, height: 32 },
};

const MILITARY_LAYOUT: Layout = {
  ...BASE_LAYOUT,
  rightColumn: { ...BASE_LAYOUT.rightColumn, rows: { ...BASE_LAYOUT.rightColumn.rows } },
};

const CIVILIAN_LAYOUT: Layout = {
  ...BASE_LAYOUT,
  basePath: path.join(process.cwd(), "assets", "eid", "card", "civilian.png"),
  title: { x: 0.02, y: 0.05, size: 22 },
  name: { x: 0.06, y: 0.36, size: 18 },
  avatar: { x: 0.7525, y: 0.064, size: 0.35 },
  rightColumn: {
    ...BASE_LAYOUT.rightColumn,
    x: 0.5,
    rows: {
      affiliation: 0.14,
      uniformed: 0.17,
      service: 0.2,
      agency: 0.23,
      company: 0.26,
      expiresLabel: 0.3,
      expires: 0.33,
    },
    labelSize: 14,
    valueSize: 15,
  },
  paygrade: { label: [0.56, 0.62], value: [0.56, 0.66], size: 15 },
  rank: { label: [0.78, 0.62], value: [0.78, 0.66], size: 15 },
  docId: { x: 0.96, y: 0.94, size: 12, align: "right" },
  rankIcon: { x: 0.78, y: 0.68, height: 30 },
  civilianFields: { x: 0.0238, y: 0.22, lineHeight: 0.0425, size: 60 },
};

const HUNTER_LAYOUT: Layout = {
  ...BASE_LAYOUT,
  basePath: path.join(process.cwd(), "assets", "eid", "placeholders", "hunter.png"),
  title: { x: 0.015, y: 0.04, size: 23 },
  name: { x: 0.055, y: 0.35, size: 18 },
  avatar: { x: 0.025, y: 0.055, size: 0.46 },
  rightColumn: {
    ...BASE_LAYOUT.rightColumn,
    x: 0.53,
    rows: {
      affiliation: 0.13,
      uniformed: 0.16,
      service: 0.19,
      agency: 0.22,
      company: 0.25,
      expiresLabel: 0.29,
      expires: 0.32,
    },
    labelSize: 14,
    valueSize: 16,
  },
  paygrade: { label: [0.57, 0.59], value: [0.57, 0.64], size: 16 },
  rank: { label: [0.8, 0.59], value: [0.8, 0.64], size: 16 },
  docId: { x: 0.055, y: 0.9, size: 12, align: "left" },
  rankIcon: { x: 0.8, y: 0.67, height: 32 },
};

const OPFOR_LAYOUT: Layout = {
  ...BASE_LAYOUT,
  basePath: path.join(process.cwd(), "assets", "eid", "placeholders", "opfor.png"),
  title: { x: 0.025, y: 0.05, size: 24 },
  name: { x: 0.06, y: 0.39, size: 18 },
  avatar: { x: 0.025, y: 0.065, size: 0.45 },
  rightColumn: {
    ...BASE_LAYOUT.rightColumn,
    x: 0.51,
    rows: {
      affiliation: 0.12,
      uniformed: 0.15,
      service: 0.18,
      agency: 0.21,
      company: 0.24,
      expiresLabel: 0.28,
      expires: 0.31,
    },
    labelSize: 14,
    valueSize: 16,
  },
  paygrade: { label: [0.6, 0.6], value: [0.6, 0.65], size: 17 },
  rank: { label: [0.82, 0.6], value: [0.82, 0.65], size: 17 },
  docId: { x: 0.06, y: 0.91, size: 12, align: "left" },
  rankIcon: { x: 0.82, y: 0.69, height: 34 },
};

export const LAYOUTS: Record<RealEidKind, Layout> = {
  military: MILITARY_LAYOUT,
  civi: CIVILIAN_LAYOUT,
  hunter: HUNTER_LAYOUT,
  opfor: OPFOR_LAYOUT,
};
