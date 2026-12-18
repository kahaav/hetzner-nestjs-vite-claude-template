import { plainToInstance, Type } from 'class-transformer';
import { IsInt, Matches, Max, Min, validateSync } from 'class-validator';

/** The environment variables the API reads. Checked once, at startup. */
export class Env {
  @Matches(/^postgres(ql)?:\/\//)
  DATABASE_URL: string;

  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(65535)
  PORT: number = 3000;
}

export const validateEnv = (values: Record<string, unknown>): Env => {
  const env = plainToInstance(Env, values, { exposeDefaultValues: true });
  const errors = validateSync(env, { whitelist: true });
  if (errors.length) {
    throw new Error(
      errors.flatMap((e) => Object.values(e.constraints ?? {})).join('; '),
    );
  }
  return env;
};
