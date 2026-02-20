/**
 * @file src/base/interfaces/ICommandOptions.ts
 * @description Declares the i command options interface contract used to enforce consistent typing and module boundaries across TF-A code.
 */
import Category from "../enums/Category";

export default interface ICommandOptions {
    name: string;
    description: string;
    category: Category;
    options: object;
    default_member_permissions: bigint;
    dm_permission: boolean;
    cooldown: number;
}