import type {
  CreateProjectData,
  ProjectDto,
  ProjectListQuery,
  UpdateProjectData,
} from '@matz/shared';
import type { QueryFilter } from 'mongoose';
import { mapDuplicateKey } from '../../core/db/errors.js';
import { LIST_COLLATION, mapPage, paginate, toSort, type Page } from '../../core/db/pagination.js';
import { containsText } from '../../core/db/query.js';
import { Errors } from '../../core/errors.js';
import type { PopulatedTeam } from '../employees/employee.presenter.js';
import type { TeamsService } from '../teams/teams.service.js';
import { ProjectModel, type Project } from './project.model.js';

type ProjectWithTeam = Omit<Project, 'teamId'> & { teamId: PopulatedTeam };

function toProjectDto(project: ProjectWithTeam): ProjectDto {
  return {
    id: project._id.toString(),
    name: project.name,
    status: project.status,
    team: { id: project.teamId._id.toString(), name: project.teamId.name },
    createdAt: project.createdAt.toISOString(),
    updatedAt: project.updatedAt.toISOString(),
  };
}

/** Manage Projects (ADM10). Projects are never deleted; status controls availability (D14). */
export class ProjectsService {
  constructor(private readonly teams: TeamsService) {}

  async list(query: ProjectListQuery): Promise<Page<ProjectDto>> {
    const filter: QueryFilter<Project> = {};
    if (query.status) filter.status = query.status;
    if (query.teamId) filter.teamId = query.teamId;
    if (query.q) filter.name = containsText(query.q);

    const page = await paginate(query, {
      count: () => ProjectModel.countDocuments(filter),
      fetch: (skip, limit) =>
        ProjectModel.find(filter)
          .populate<{ teamId: PopulatedTeam }>('teamId', 'name')
          .sort(toSort(query.sort, 'name'))
          .collation(LIST_COLLATION)
          .skip(skip)
          .limit(limit)
          .lean(),
    });
    return mapPage(page, toProjectDto);
  }

  async create(input: CreateProjectData): Promise<ProjectDto> {
    await this.teams.assertActive(input.teamId);
    const project = await mapDuplicateKey(ProjectModel.create(input), 'name');
    return this.get(project.id);
  }

  async update(id: string, changes: UpdateProjectData): Promise<ProjectDto> {
    const project = await ProjectModel.findById(id);
    if (!project) throw Errors.notFound();
    if (changes.teamId && changes.teamId !== project.teamId.toString()) {
      await this.teams.assertActive(changes.teamId);
    }
    project.set(changes);
    await mapDuplicateKey(project.save(), 'name');
    return this.get(id);
  }

  async get(id: string): Promise<ProjectDto> {
    const project = await ProjectModel.findById(id)
      .populate<{ teamId: PopulatedTeam }>('teamId', 'name')
      .lean();
    if (!project) throw Errors.notFound();
    return toProjectDto(project);
  }
}
