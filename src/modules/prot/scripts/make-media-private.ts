/**
 * RUNBOOK D.2 step 4 (Phase 33): make the existing files of NOT published PROT private (`private-media-migration.ts`).
 *
 *   npm run media:make-private               # DRY RUN: lists every planned move and every skip, changes nothing
 *   npm run media:make-private -- --apply    # moves the files (only after the dry run was read)
 *   docker compose -f docker-compose.prod.yml run --rm api media-make-private [--apply]     # on the server
 *
 * Same env as the app (.env.local, then .env; DATABASE_*, AWS_*). Refuses to run before migration 1795500000000 is
 * applied and verified. Prints record ids and object keys only.
 * Exit code: 0 = done (dry run, or applied without failures), 1 = applied with failed records (rerun is safe),
 * 2 = refused (preconditions) or failure.
 */
import * as dotenv from 'dotenv';
import { ConfigService } from '@nestjs/config';
import { DataSource } from 'typeorm';
import awsConfig from '../../../config/aws.config';
import { buildDataSourceOptions } from '../../../config/data-source-options';
import { StorageService } from '../../storage/storage.service';
import {
  PreconditionError,
  PrivateMediaMigration,
} from '../private-media-migration';

async function main(argv: string[]): Promise<number> {
  const unknown = argv.filter((arg) => arg !== '--apply');
  if (unknown.length > 0) {
    throw new Error(`Unknown argument: ${unknown.join(' ')}`);
  }
  const apply = argv.includes('--apply');
  const dataSource = new DataSource({
    ...buildDataSourceOptions((key) => process.env[key]),
    logging: false,
  });
  await dataSource.initialize();
  try {
    const storage = new StorageService(new ConfigService({ aws: awsConfig() }));
    const report = await new PrivateMediaMigration(dataSource, storage).run({
      apply,
    });
    return report.failedRecords.length > 0 ? 1 : 0;
  } finally {
    await dataSource.destroy();
  }
}

if (require.main === module) {
  dotenv.config({ path: ['.env.local', '.env'], quiet: true });
  main(process.argv.slice(2))
    .then((code) => process.exit(code))
    .catch((error: unknown) => {
      const refused = error instanceof PreconditionError;
      console.error(
        `[media:make-private] ${refused ? 'REFUSED' : 'FAILED'}: ${error instanceof Error ? error.message : String(error)}`,
      );
      process.exit(2);
    });
}
