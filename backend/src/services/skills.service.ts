import type {
  CreateOwnSkillData,
  SkillDto,
  SkillListQuery,
  SkillOptionDto,
  UpdateSkillData,
} from '@matz/shared';
import type { QueryFilter, Types } from 'mongoose';
import { mapDuplicateKey } from '../database/errors.js';
import { LIST_COLLATION, mapPage, paginate, toSort, type Page } from '../database/pagination.js';
import { containsText } from '../database/query.js';
import type { AuthContext } from '../utils/auth-context.js';
import { Errors } from '../utils/errors.js';
import { SkillModel, type Skill } from '../models/skill.model.js';

/** A skill with its owner's name filled in. */
type SkillWithOwner = Omit<Skill, 'ownerId'> & {
  ownerId: { _id: Types.ObjectId; name: string } | null;
};

function toSkillDto(skill: SkillWithOwner): SkillDto {
  return {
    id: skill._id.toString(),
    name: skill.name,
    category: skill.category,
    status: skill.status,
    owner: skill.ownerId ? { id: skill.ownerId._id.toString(), name: skill.ownerId.name } : null,
    createdAt: skill.createdAt.toISOString(),
    updatedAt: skill.updatedAt.toISOString(),
  };
}

/**
 * Skills are personal (DEC-032): an employee adds their own and sees only those. The Admin sees
 * everyone's here and may deactivate them; a skill is never deleted, and Inactive hides it from
 * new entries (D14).
 */
export class SkillsService {
  /** ADM11: every skill with its owner. */
  async list(query: SkillListQuery): Promise<Page<SkillDto>> {
    const filter: QueryFilter<Skill> = {};
    if (query.status) filter.status = query.status;
    if (query.category) filter.category = query.category;
    if (query.q) filter.name = containsText(query.q);

    const page = await paginate(query, {
      count: () => SkillModel.countDocuments(filter),
      fetch: (skip, limit) =>
        SkillModel.find(filter)
          .populate<Pick<SkillWithOwner, 'ownerId'>>('ownerId', 'name')
          .sort(toSort(query.sort, 'name'))
          .collation(LIST_COLLATION)
          .skip(skip)
          .limit(limit)
          .lean(),
    });
    return mapPage(page, toSkillDto);
  }

  /** DEC-032: a skill the caller adds is theirs alone. */
  async createOwn(auth: AuthContext, input: CreateOwnSkillData): Promise<SkillOptionDto> {
    const skill = await mapDuplicateKey(
      SkillModel.create({ ...input, ownerId: auth.employeeId }),
      'name',
    );
    return { id: skill.id, name: skill.name, category: skill.category };
  }

  async update(id: string, changes: UpdateSkillData): Promise<SkillDto> {
    const skill = await SkillModel.findById(id);
    if (!skill) throw Errors.notFound();
    skill.set(changes);
    await mapDuplicateKey(skill.save(), 'name');
    const saved = await SkillModel.findById(id)
      .populate<Pick<SkillWithOwner, 'ownerId'>>('ownerId', 'name')
      .lean();
    if (!saved) throw Errors.notFound();
    return toSkillDto(saved);
  }
}
