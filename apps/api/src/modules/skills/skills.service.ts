import type { CreateSkillData, SkillDto, SkillListQuery, UpdateSkillData } from '@matz/shared';
import type { QueryFilter } from 'mongoose';
import { mapDuplicateKey } from '../../core/db/errors.js';
import { LIST_COLLATION, mapPage, paginate, toSort, type Page } from '../../core/db/pagination.js';
import { containsText } from '../../core/db/query.js';
import { Errors } from '../../core/errors.js';
import { SkillModel, type Skill } from './skill.model.js';

function toSkillDto(skill: Skill): SkillDto {
  return {
    id: skill._id.toString(),
    name: skill.name,
    category: skill.category,
    status: skill.status,
    createdAt: skill.createdAt.toISOString(),
    updatedAt: skill.updatedAt.toISOString(),
  };
}

/** Manage Skills (ADM11). Skills are never deleted; Inactive hides them from new entries (D14). */
export class SkillsService {
  async list(query: SkillListQuery): Promise<Page<SkillDto>> {
    const filter: QueryFilter<Skill> = {};
    if (query.status) filter.status = query.status;
    if (query.category) filter.category = query.category;
    if (query.q) filter.name = containsText(query.q);

    const page = await paginate(query, {
      count: () => SkillModel.countDocuments(filter),
      fetch: (skip, limit) =>
        SkillModel.find(filter)
          .sort(toSort(query.sort, 'name'))
          .collation(LIST_COLLATION)
          .skip(skip)
          .limit(limit)
          .lean(),
    });
    return mapPage(page, toSkillDto);
  }

  async create(input: CreateSkillData): Promise<SkillDto> {
    const skill = await mapDuplicateKey(SkillModel.create(input), 'name');
    return toSkillDto(skill.toObject());
  }

  async update(id: string, changes: UpdateSkillData): Promise<SkillDto> {
    const skill = await SkillModel.findById(id);
    if (!skill) throw Errors.notFound();
    skill.set(changes);
    await mapDuplicateKey(skill.save(), 'name');
    return toSkillDto(skill.toObject());
  }
}
