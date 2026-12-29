import { IssueType, Priority, StatusCategory } from '@prisma/client';
import { Transform } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsBoolean,
  IsEnum,
  IsIn,
  IsNumber,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  Max,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';
import { DATE_ONLY_MESSAGE, DATE_ONLY_RE } from '../../common/dates';
import { csvList, PageQuery } from '../../common/pagination';

const trim = () => Transform(({ value }) => (typeof value === 'string' ? value.trim() : value));
const list = () => Transform(({ value }) => csvList(value));
const bool = () => Transform(({ value }) => value === 'true' || value === true);

export class CreateIssueDto {
  @IsUUID() projectId: string;
  @IsEnum(IssueType) type: IssueType;
  @trim() @IsString() @MinLength(1) @MaxLength(250) summary: string;
  @IsOptional() @IsString() @MaxLength(20000) description?: string;
  @IsOptional() @IsUUID() statusId?: string;
  @IsOptional() @IsEnum(Priority) priority?: Priority;
  @IsOptional() @IsUUID() assigneeId?: string;
  @IsOptional() @IsUUID() parentId?: string;
  @IsOptional() @Matches(DATE_ONLY_RE, { message: `startDate ${DATE_ONLY_MESSAGE}` }) startDate?: string;
  @IsOptional() @Matches(DATE_ONLY_RE, { message: `dueDate ${DATE_ONLY_MESSAGE}` }) dueDate?: string;
  @IsOptional() @IsNumber({ maxDecimalPlaces: 2 }) @Min(0) @Max(10000) estimateHours?: number;
  @IsOptional() @IsArray() @ArrayMaxSize(10) @IsString({ each: true }) @MaxLength(30, { each: true }) labels?: string[];
}

/** `null` clears a nullable field. `projectId` can never change (task keys are tied to the project). */
export class UpdateIssueDto {
  @IsOptional() @IsEnum(IssueType) type?: IssueType;
  @IsOptional() @trim() @IsString() @MinLength(1) @MaxLength(250) summary?: string;
  @IsOptional() @IsString() @MaxLength(20000) description?: string | null;
  @IsOptional() @IsUUID() statusId?: string;
  @IsOptional() @IsEnum(Priority) priority?: Priority;
  @IsOptional() @IsUUID() assigneeId?: string | null;
  @IsOptional() @IsUUID() parentId?: string | null;
  @IsOptional() @Matches(DATE_ONLY_RE, { message: `startDate ${DATE_ONLY_MESSAGE}` }) startDate?: string | null;
  @IsOptional() @Matches(DATE_ONLY_RE, { message: `dueDate ${DATE_ONLY_MESSAGE}` }) dueDate?: string | null;
  @IsOptional() @IsNumber({ maxDecimalPlaces: 2 }) @Min(0) @Max(10000) estimateHours?: number | null;
  @IsOptional() @IsArray() @ArrayMaxSize(10) @IsString({ each: true }) @MaxLength(30, { each: true }) labels?: string[];
}

export class BulkUpdateDto {
  @IsArray() @ArrayMinSize(1) @ArrayMaxSize(100) @IsUUID('all', { each: true }) ids: string[];
  @IsOptional() @IsUUID() statusId?: string;
  @IsOptional() @IsUUID() assigneeId?: string | null;
  @IsOptional() @IsEnum(Priority) priority?: Priority;
}

export class CommentDto {
  @trim() @IsString() @MinLength(1) @MaxLength(5000) body: string;
}

export class ReassignmentRequestDto {
  @IsOptional() @trim() @IsString() @MaxLength(500) reason?: string;
  @IsOptional() @IsUUID() suggestedAssigneeId?: string;
}

export const ISSUE_SORT_FIELDS = ['createdAt', 'updatedAt', 'dueDate', 'priority', 'number', 'summary'] as const;

/**
 * Filters combine with AND across fields; several values in one field (comma separated) mean OR.
 * Example: ?projectId=JLR&statusCategory=IN_PROGRESS&assigneeId=me
 */
export class IssueQuery extends PageQuery {
  @IsOptional() @list() @IsArray() @IsString({ each: true }) projectId?: string[]; // uuid or key
  @IsOptional() @list() @IsArray() @IsUUID('all', { each: true }) statusId?: string[];
  @IsOptional() @list() @IsArray() @IsEnum(StatusCategory, { each: true }) statusCategory?: StatusCategory[];
  @IsOptional() @list() @IsArray() @IsString({ each: true }) assigneeId?: string[]; // uuid | me | unassigned
  @IsOptional() @list() @IsArray() @IsString({ each: true }) reporterId?: string[]; // uuid | me
  @IsOptional() @list() @IsArray() @IsEnum(Priority, { each: true }) priority?: Priority[];
  @IsOptional() @list() @IsArray() @IsEnum(IssueType, { each: true }) type?: IssueType[];
  @IsOptional() @list() @IsArray() @IsString({ each: true }) label?: string[];
  @IsOptional() @IsString() @MaxLength(200) q?: string;
  @IsOptional() @IsUUID() parentId?: string;
  @IsOptional() @Matches(DATE_ONLY_RE) dueFrom?: string;
  @IsOptional() @Matches(DATE_ONLY_RE) dueTo?: string;
  @IsOptional() @Matches(DATE_ONLY_RE) createdFrom?: string;
  @IsOptional() @Matches(DATE_ONLY_RE) createdTo?: string;
  @IsOptional() @bool() @IsBoolean() overdue?: boolean;
  @IsOptional() @bool() @IsBoolean() includeArchived?: boolean;
  @IsOptional() @IsIn(ISSUE_SORT_FIELDS as unknown as string[]) sort?: (typeof ISSUE_SORT_FIELDS)[number];
  @IsOptional() @IsIn(['asc', 'desc']) order?: 'asc' | 'desc';
}
