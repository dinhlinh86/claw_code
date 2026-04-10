export class ClawCodeError extends Error {
  readonly code: string;

  constructor(code: string, message: string) {
    super(message);
    this.name = new.target.name;
    this.code = code;
  }
}

export class ValidationError extends ClawCodeError {
  constructor(message: string) {
    super("validation_error", message);
  }
}

export class ConfigError extends ClawCodeError {
  constructor(message: string) {
    super("config_error", message);
  }
}

export class WorkspaceBoundaryError extends ClawCodeError {
  constructor(message: string) {
    super("workspace_boundary_error", message);
  }
}

export class BridgeCompatibilityError extends ClawCodeError {
  constructor(message: string) {
    super("bridge_compatibility_error", message);
  }
}

export class BashDisabledError extends ClawCodeError {
  constructor(message: string) {
    super("bash_disabled", message);
  }
}
