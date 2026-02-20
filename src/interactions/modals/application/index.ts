/**
 * @file src/interactions/modals/application/index.ts
 * @description Defines interaction handling for application module, mapping Discord component/modal/select behavior to TF-A business actions.
 */
export {
  APPLICATION_BUTTON_IDS,
  APPLICATION_MODAL_IDS,
  APPLICATION_ASSIGN_PREFIX,
  APPLICATION_ASSIGN_SELECT_PREFIX,
} from "./constants";
export {
  handleApplicationButton,
  handleApplicationModalSubmit,
  handleApplicationAssignmentButton,
  handleApplicationAssignmentSelect,
} from "./handlers";
