import { Priority, ProjectCategory, ProjectStatus, ProjectVisibility } from '@prisma/client';
import { Transform } from 'class-transformer';
import { ArrayMaxSize, ArrayMinSize, IsArray, IsBoolean, IsEnum, IsOptional, IsString, IsUUID, Matches, MaxLength, MinLength } from 'class-validator';
import { DATE_ONLY_MESSAGE, DATE_ONLY_RE } from '../../common/dates';
import { PageQuery } from '../../common/pagination';

const trim = () => Transform(({ value }) => (typeof value === 'string' ? value.trim() : value));
const upper = () => Transform(({ value }) => (typeof value === 'string' ? value.trim().toUpperCase() : value));
export const PROJECT_KEY_RE = /^[A-Z][A-Z0-9]{1,9}$/;

export class CreateProjectDto {
  @trim() @IsString() @MinLength(2) @MaxLength(100) name: string;
  @IsOptional() @upper() @Matches(PROJECT_KEY_RE, { message: 'key must be 2-10 characters: A-Z and digits, starting with a letter' }) key?: string;
  @IsOptional() @IsString() @MaxLength(5000) description?: string;
  @IsUUID() managerId: string;
  @IsEnum(ProjectCategory) category: ProjectCategory;
  @IsEnum(Priority) priority: Priority;
  @IsEnum(ProjectStatus) status: ProjectStatus;
  @Matches(DATE_ONLY_RE, { message: `startDate ${DATE_ONLY_MESSAGE}` }) startDate: string;
  @IsOptional() @Matches(DATE_ONLY_RE, { message: `endDate ${DATE_ONLY_MESSAGE}` }) endDate?: string;
  @IsEnum(ProjectVisibility) visibility: ProjectVisibility;
  @IsArray() @ArrayMinSize(1) @ArrayMaxSize(500) @IsUUID('all', { each: true }) memberIds: string[];
}

/** The project key is immutable: task keys such as JLR-101 are derived from it. */
export class UpdateProjectDto {
  @IsOptional() @trim() @IsString() @MinLength(2) @MaxLength(100) name?: string;
  @IsOptional() @IsString() @MaxLength(5000) description?: string;
  @IsOptional() @IsUUID() managerId?: string;
  @IsOptional() @IsEnum(ProjectCategory) category?: ProjectCategory;
  @IsOptional() @IsEnum(Priority) priority?: Priority;
  @IsOptional() @IsEnum(ProjectStatus) status?: ProjectStatus;
  @IsOptional() @Matches(DATE_ONLY_RE, { message: `startDate ${DATE_ONLY_MESSAGE}` }) startDate?: string;
  @IsOptional() @Matches(DATE_ONLY_RE, { message: `endDate ${DATE_ONLY_MESSAGE}` }) endDate?: string | null;
  @IsOptional() @IsEnum(ProjectVisibility) visibility?: ProjectVisibility;
}

export class SetMembersDto {
  @IsArray() @ArrayMaxSize(500) @IsUUID('all', { each: true }) memberIds: string[];
}

export class ListProjectsQuery extends PageQuery {
  @IsOptional() @IsString() @MaxLength(100) q?: string;
  @IsOptional() @IsEnum(ProjectStatus) status?: ProjectStatus;
  @IsOptional() @Transform(({ value }) => value === 'true' || value === true) @IsBoolean() archived?: boolean;
}
