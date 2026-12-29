import { Transform } from 'class-transformer';
import { IsEnum, IsNotEmpty, IsString, MaxLength, ValidateIf } from 'class-validator';
import { MapRegion } from '../../common/dto/map-region.js';

export class CreateMapDto {
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsString()
  @IsNotEmpty()
  @MaxLength(120)
  name!: string;

  @ValidateIf((_object, value: unknown) => value !== undefined)
  @IsEnum(MapRegion)
  region?: MapRegion;
}
