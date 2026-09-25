import {
  CURRENT_EMPLOYEE_STATUSES,
  ERROR_CODES,
  type CreateTeamData,
  type EntityRef,
  type TeamDto,
  type TeamMemberDto,
  type TeamListQuery,
  type UpdateTeamData,
} from '@matz/shared';
import type { ClientSession, QueryFilter, Types } from 'mongoose';
import { mapDuplicateKey } from '../../core/db/errors.js';
import { LOCK_KEYS, lockKey } from '../../core/db/locks.js';
import { LIST_COLLATION, paginate, toSort, type Page } from '../../core/db/pagination.js';
import { containsText } from '../../core/db/query.js';
import { withTransaction } from '../../core/db/transaction.js';
import { Errors } from '../../core/errors.js';
import { EmployeeModel } from '../employees/employee.model.js';
import { TeamModel, type Team } from './team.model.js';

export const ACTIVE_TEAM_REQUIRED = 'Choose an active team';

function toTeamDto(team: Team, memberCount: number): TeamDto {
  return {
    id: team._id.toString(),
    name: team.name,
    status: team.status,
    memberCount,
    createdAt: team.createdAt.toISOString(),
    updatedAt: team.updatedAt.toISOString(),
  };
}

/** Manage Teams (ADM09) and the team rules other modules rely on (D21). */
export class TeamsService {
  async list(query: TeamListQuery): Promise<Page<TeamDto>> {
    const filter: QueryFilter<Team> = {};
    if (query.status) filter.status = query.status;
    if (query.q) filter.name = containsText(query.q);

    const page = await paginate(query, {
      count: () => TeamModel.countDocuments(filter),
      fetch: (skip, limit) =>
        TeamModel.find(filter)
          .sort(toSort(query.sort, 'name'))
          .collation(LIST_COLLATION)
          .skip(skip)
          .limit(limit)
          .lean(),
    });
    const counts = await this.memberCounts(page.items.map((team) => team._id));
    return {
      items: page.items.map((team) => toTeamDto(team, counts.get(team._id.toString()) ?? 0)),
      meta: page.meta,
    };
  }

  /** Active teams for form dropdowns, read live so new teams appear at once (Section 6). */
  async options(): Promise<EntityRef[]> {
    const teams = await TeamModel.find({ status: 'active' })
      .select('name')
      .sort({ name: 1 })
      .collation(LIST_COLLATION)
      .lean();
    return teams.map((team) => ({ id: team._id.toString(), name: team.name }));
  }

  /** TL03: everyone currently in the team, whatever their status, read-only. */
  async members(teamId: string): Promise<TeamMemberDto[]> {
    const members = await EmployeeModel.find({ teamId })
      .select('name role status')
      .sort({ name: 1, _id: 1 })
      .collation(LIST_COLLATION)
      .lean();
    return members.map((member) => ({
      id: member._id.toString(),
      name: member.name,
      role: member.role,
      status: member.status,
    }));
  }

  async create(input: CreateTeamData): Promise<TeamDto> {
    const team = await mapDuplicateKey(TeamModel.create({ name: input.name }), 'name');
    return toTeamDto(team.toObject(), 0);
  }

  async update(id: string, changes: UpdateTeamData): Promise<TeamDto> {
    await withTransaction(async (session) => {
      const team = await TeamModel.findById(id).session(session);
      if (!team) throw Errors.notFound();

      if (changes.status === 'inactive' && team.status !== 'inactive') {
        // D21: a team with active members cannot be deactivated until they are moved.
        await lockKey(LOCK_KEYS.team(id), session);
        const activeMembers = await EmployeeModel.countDocuments({
          teamId: team._id,
          status: { $in: CURRENT_EMPLOYEE_STATUSES },
        }).session(session);
        if (activeMembers > 0) {
          throw Errors.rule(
            ERROR_CODES.TEAM_HAS_ACTIVE_MEMBERS,
            "Move this team's active members first.",
          );
        }
      }

      team.set(changes);
      await mapDuplicateKey(team.save({ session }), 'name');
    });
    return this.get(id);
  }

  async get(id: string): Promise<TeamDto> {
    const team = await TeamModel.findById(id).lean();
    if (!team) throw Errors.notFound();
    const counts = await this.memberCounts([team._id]);
    return toTeamDto(team, counts.get(id) ?? 0);
  }

  /**
   * Refuses a team that does not exist or is inactive, as a field error on teamId.
   * With `lock`, it also serialises with a concurrent deactivation of that team (D21).
   */
  async assertActive(
    teamId: string,
    options: { session?: ClientSession; lock?: boolean } = {},
  ): Promise<void> {
    if (options.lock && options.session) await lockKey(LOCK_KEYS.team(teamId), options.session);
    const team = await TeamModel.findById(teamId)
      .select('status')
      .session(options.session ?? null)
      .lean();
    if (team?.status !== 'active') throw Errors.invalidField('teamId', ACTIVE_TEAM_REQUIRED);
  }

  /** Members who are not deactivated, counted per team in one query. */
  private async memberCounts(teamIds: Types.ObjectId[]): Promise<Map<string, number>> {
    if (teamIds.length === 0) return new Map();
    const rows = await EmployeeModel.aggregate<{ _id: Types.ObjectId; count: number }>([
      { $match: { teamId: { $in: teamIds }, status: { $in: [...CURRENT_EMPLOYEE_STATUSES] } } },
      { $group: { _id: '$teamId', count: { $sum: 1 } } },
    ]);
    return new Map(rows.map((row) => [row._id.toString(), row.count]));
  }
}
