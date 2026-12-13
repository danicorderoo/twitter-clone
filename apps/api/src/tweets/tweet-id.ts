import { NotFoundException, ParseUUIDPipe } from '@nestjs/common';

export function tweetNotFound(): NotFoundException {
  return new NotFoundException({
    code: 'TWEET_NOT_FOUND',
    message: 'El tweet no existe',
  });
}

/** Valida el `:id` de un tweet. Un id que no es uuid no puede existir: 404 igual que uno inexistente. */
export const tweetIdPipe = new ParseUUIDPipe({
  exceptionFactory: tweetNotFound,
});
