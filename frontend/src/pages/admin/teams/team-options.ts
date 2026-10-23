import type { EntityRef, Option } from '@matz/shared';

/**
 * Active teams as dropdown options. A record that still points at an inactive team keeps that
 * team as a visible choice, so editing other fields does not silently clear it.
 */
export function teamChoices(
  activeTeams: readonly EntityRef[] | undefined,
  current: EntityRef | null,
): Option[] {
  const options = (activeTeams ?? []).map((team) => ({ value: team.id, label: team.name }));
  if (current && !options.some((option) => option.value === current.id)) {
    options.push({ value: current.id, label: `${current.name} (inactive)` });
  }
  return options;
}
