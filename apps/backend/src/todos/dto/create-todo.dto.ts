import { ApiProperty } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsBoolean, IsDate, IsInt, IsOptional, IsString, Max, MaxLength, Min, MinLength } from 'class-validator';

export class CreateTodoDto {
  @ApiProperty({ example: 'Buy groceries' })
  @IsString()
  @MinLength(1)
  @MaxLength(255)
  title!: string;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  description?: string;

  @ApiProperty({ required: false, type: String, format: 'date-time' })
  @IsOptional()
  @Type(() => Date)
  @IsDate()
  dueDate?: Date;

  @ApiProperty({ required: false, default: false })
  @IsOptional()
  @IsBoolean()
  isCompleted?: boolean;

  @ApiProperty({ required: false, description: 'Path of pre-uploaded image (from /uploads endpoint)' })
  @IsOptional()
  @IsString()
  imagePath?: string;

  @ApiProperty({ required: false, description: 'Parent todo in the visual map' })
  @IsOptional()
  @IsString()
  parentId?: string | null;

  @ApiProperty({ required: false, default: 80 })
  @IsOptional()
  @IsInt()
  @Min(-5000)
  @Max(5000)
  positionX?: number;

  @ApiProperty({ required: false, default: 80 })
  @IsOptional()
  @IsInt()
  @Min(-5000)
  @Max(5000)
  positionY?: number;
}
