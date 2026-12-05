export interface CommandBundleValidation { ok: boolean; error: string; }
export function validateCommandBundle(data: unknown, sections: Array<{name:string}>): CommandBundleValidation;
