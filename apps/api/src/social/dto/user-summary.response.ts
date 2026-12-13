import { ApiProperty } from '@nestjs/swagger';

/** Resumen público de una cuenta en una lista, desde el punto de vista de quien pide. */
export class UserSummaryResponse {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ example: 'ana_b' })
  username!: string;

  @ApiProperty({ example: 'Ana Bello' })
  displayName!: string;

  @ApiProperty({ example: '' })
  bio!: string;

  @ApiProperty({
    type: String,
    nullable: true,
    example: '/api/media/0b8f2a52-6f1e-4c3a-9b1d-2f6e8a1c4d5e.png',
    description: 'URL del avatar subido, o null si usa el de iniciales',
  })
  avatarUrl!: string | null;

  @ApiProperty({ description: 'Si quien pide sigue a esta cuenta' })
  followedByMe!: boolean;

  @ApiProperty({ description: 'Si esta cuenta es la de quien pide' })
  isMe!: boolean;
}

export class UserPageResponse {
  @ApiProperty({ type: [UserSummaryResponse] })
  items!: UserSummaryResponse[];

  @ApiProperty({
    type: String,
    nullable: true,
    description: 'Cursor opaco para la página siguiente; `null` si no hay más',
  })
  nextCursor!: string | null;
}
