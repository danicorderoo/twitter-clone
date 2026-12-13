import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsNotEmpty, IsOptional, IsString } from 'class-validator';

const trim = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim() : value;

/** Query params validados para `GET /api/users/search`. */
export class SearchUsersQuery {
  @ApiProperty({
    description: 'Texto de búsqueda (mínimo 1 carácter no espacio)',
  })
  @Transform(trim)
  @IsString()
  @IsNotEmpty({ message: 'q no puede estar vacío ni contener solo espacios' })
  q!: string;

  @ApiPropertyOptional({ description: 'Cursor de paginación opaco' })
  @IsOptional()
  @IsString()
  cursor?: string;
}
