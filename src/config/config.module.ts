import { Module } from '@nestjs/common';
import { ConfigModule as NestConfigModule } from '@nestjs/config';
import appConfig from './app.config';
import databaseConfig from './database.config';
import supabaseConfig from './supabase.config';
import awsConfig from './aws.config';
import uploadsConfig from './uploads.config';

@Module({
  imports: [
    NestConfigModule.forRoot({
      load: [
        appConfig,
        databaseConfig,
        supabaseConfig,
        awsConfig,
        uploadsConfig,
      ],
      isGlobal: true,
      envFilePath: ['.env.local', '.env'],
    }),
  ],
})
export class ConfigModule {}
