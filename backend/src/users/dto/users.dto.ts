import { Role } from '@prisma/client';
import { Transform } from 'class-transformer';
import { IsBoolean, IsEmail, IsIn, IsOptional, IsString, IsUUID, MaxLength, MinLength } from 'class-validator';
import { normalizeEmail } from '../../auth/dto/auth.dto';
import { PageQuery } from '../../common/pagination';
import { Policy } from '../../common/policy';

const trim = () => Transform(({ value }) => (typeof value === 'string' ? value.trim() : value));

export class InviteUserDto {
  @normalizeEmail() @IsEmail() @MaxLength(254) email: string;
  @trim() @IsString() @MinLength(1) @MaxLength(100) name: string;
  @IsIn(Policy.orgRoles) role: Role;
  @IsOptional() @trim() @IsString() @MaxLength(100) designation?: string;
  @IsOptional() @IsUUID() departmentId?: string;
}

export class UpdateUserDto {
  @IsOptional() @trim() @IsString() @MinLength(1) @MaxLength(100) name?: string;
  @IsOptional() @IsIn(Policy.orgRoles) role?: Role;
  @IsOptional() @trim() @IsString() @MaxLength(100) designation?: string;
  @IsOptional() @IsUUID() departmentId?: string | null;
  @IsOptional() @IsBoolean() isActive?: boolean;
}

export class ListUsersQuery extends PageQuery {
  @IsOptional() @IsString() @MaxLength(100) q?: string;
  @IsOptional() @IsIn(Policy.orgRoles) role?: Role;
  @IsOptional() @IsIn(['ACTIVE', 'INVITED', 'INACTIVE']) status?: 'ACTIVE' | 'INVITED' | 'INACTIVE';
  @IsOptional() @IsUUID() departmentId?: string;
  @IsOptional() @IsUUID() teamId?: string;
}
