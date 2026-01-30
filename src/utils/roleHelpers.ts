import IConfig from "../base/interfaces/IConfig";

const NCO_AND_ABOVE_ROLE_NAMES = [
  "Battalion CO",
  "Battalion 2IC",
  "Battalion 3IC",
  "Company CO",
  "Company 2IC",
  "Company 3IC",
  "NCO",
] as const;

const LOG_PERMISSION_ROLE_NAMES = NCO_AND_ABOVE_ROLE_NAMES;
export function resolveRoleIds(
  config: IConfig,
  roleNames: readonly string[]
): string[] {
  const set = new Set<string>();
  const mapping = config?.roleRoles ?? {};
  for (const name of roleNames) {
    const ids = mapping[name];
    if (!ids) continue;
    const arr = Array.isArray(ids) ? ids : [ids];
    for (const id of arr) {
      if (id) set.add(id);
    }
  }
  return [...set];
}

export function getLogPermissionRoleIds(config: IConfig): string[] {
  return resolveRoleIds(config, LOG_PERMISSION_ROLE_NAMES);
}

export function getNcoAndAboveRoleIds(config: IConfig): string[] {
  return resolveRoleIds(config, NCO_AND_ABOVE_ROLE_NAMES);
}
