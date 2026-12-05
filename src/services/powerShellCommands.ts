import { getPowerShellCommandForAction as buildPowerShellCommand } from '../../shared/powerShellActions.mjs';

export function getPowerShellCommandForAction(action: string, payload?: any): string {
  return buildPowerShellCommand(action, payload);
}