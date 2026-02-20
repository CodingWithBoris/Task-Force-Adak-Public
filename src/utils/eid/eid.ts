/**
 * @file src/utils/eid/eid.ts
 * @description Provides reusable eid utilities that centralize shared helper behavior used throughout TF-A features.
 */
export * from "./eidTypes";
export * from "./eidDates";
export * from "./eidDocId";
export * from "./eidProfiles";
export * from "./eidRanks";
export { createEidAttachment, findCompany, findRank, renderEidPreview, stripPrefix } from "./eidCore";
