import { IsString, Matches } from 'class-validator';

export class MapSlugParamsDto {
  @IsString()
  @Matches(/^[A-Za-z0-9_-]{12}$/)
  slug!: string;
}

export class MarkerParamsDto extends MapSlugParamsDto {
  @IsString()
  @Matches(/^[A-Za-z0-9_-]{1,64}$/)
  markerId!: string;
}
