import { registerAs } from '@nestjs/config';
import { JwtModuleOptions } from '@nestjs/jwt';

export const jwtConfig = registerAs('jwt', (): any => {
  return {
    secret: process.env.JWT_SECRET || '',
    signOptions: {
      expiresIn: process.env.JWT_EXPIRATION || '7d',
    },
  };
});
